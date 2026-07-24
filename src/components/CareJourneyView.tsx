import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, 
  Check, 
  Award,
  Sparkles
} from 'lucide-react';
import { MILESTONE_DEFINITIONS, evaluateMilestones } from '../utils/journeyEngine';
import { CareLogEntry, FamilyMember, Message, TriageSession, Verdict } from '../types';

interface CareJourneyViewProps {
  onBackToHome?: () => void;
  careLogs?: CareLogEntry[];
  familyMembers?: FamilyMember[];
  messages?: Message[];
  isEmbedded?: boolean;
}

export default function CareJourneyView({
  onBackToHome,
  careLogs = [],
  familyMembers = [],
  messages = [],
  isEmbedded = false
}: CareJourneyViewProps) {
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.removeItem('carecircle_milestones_johnes_family');
    } catch (e) {}
  }, []);

  // Compute live evaluation based on actual care logs, triage messages, and family members
  const triageSessions: TriageSession[] = messages
    .filter(m => m.triageVerdict || m.triageExplanation)
    .map(m => ({
      id: m.id,
      familyId: m.familyId,
      caregiverId: m.senderId,
      symptomCategoryId: 'general_symptom',
      symptomDisplayName: 'Symptom Check',
      answers: {},
      verdict: (m.triageVerdict as Verdict) || 'CALL_NURSE',
      triggeredRuleId: 'rule_1',
      treeVersion: '1.0',
      createdAt: m.createdAt,
      loggedToCareLog: true
    }));

  // Start all milestones clean from 0
  const familyCreated = new Date(); // Created now, so 0 days active

  const { progressList, newlyUnlocked } = evaluateMilestones({
    familyId: 'johnes_family',
    familyCreatedAt: familyCreated,
    careLogs: [], // start at 0
    triageSessions: [], // start at 0
    weeklySummaryCount: 0,
    familyMemberCount: 1, // 1 member (self)
    checklistStreakDays: 0,
    now: new Date()
  });

  useEffect(() => {
    if (newlyUnlocked.length > 0) {
      const first = newlyUnlocked[0];
      const def = MILESTONE_DEFINITIONS[first.milestone_type];
      if (def) {
        setToastMessage(`Milestone Unlocked: ${def.title}! 🎉`);
        const t = setTimeout(() => setToastMessage(null), 4000);
        return () => clearTimeout(t);
      }
    }
  }, [newlyUnlocked]);

  const milestonesData = progressList
    .filter(item => item.type !== 'first_family_member_invited')
    .map(item => {
    const def = MILESTONE_DEFINITIONS[item.type];
    return {
      type: item.type,
      def,
      current: item.currentValue,
      target: item.targetValue,
      achieved: item.isAchieved,
      progressPercent: item.progressPercent
    };
  });

  const totalAchieved = milestonesData.filter(m => m.achieved).length;

  return (
    <div className={`space-y-4 ${isEmbedded ? 'pb-1' : 'pb-28'} animate-fade-in text-left max-w-2xl mx-auto font-sans`}>
      
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 bg-primary text-white px-5 py-2.5 rounded-full shadow-lg z-50 flex items-center gap-2 text-xs font-semibold animate-bounce">
          <Sparkles className="w-4 h-4 text-secondary" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Navigation / Header */}
      {(!isEmbedded || onBackToHome) && (
        <div className="flex items-center justify-between pt-1">
          {onBackToHome && (
            <button
              type="button"
              onClick={onBackToHome}
              className="flex items-center gap-1.5 font-sans text-xs font-bold text-primary hover:underline cursor-pointer"
            >
              <ArrowLeft size={16} />
              <span>Back to Care Home</span>
            </button>
          )}

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary/20 border border-secondary/40 text-primary text-xs font-bold ml-auto">
            <Award size={14} className="text-alert-amber-dark" />
            <span>{totalAchieved} of {milestonesData.length} Milestones Achieved</span>
          </div>
        </div>
      )}

      {/* Main Requirement Header (Only when standalone) */}
      {!isEmbedded && (
        <div className="space-y-1 bg-white p-5 sm:p-6 rounded-3xl border border-light-sage/30 shadow-xs relative overflow-hidden">
          <h1 className="font-bold text-[24px] sm:text-[28px] text-primary tracking-tight leading-tight">
            Care Journey
          </h1>
          <p className="font-medium text-sm sm:text-[15px] text-primary-container leading-relaxed">
            Your caregiving milestones
          </p>
          <p className="font-sans text-xs text-primary-container pt-1">
            Track care progress and celebrate daily milestones as your family care routine builds strength.
          </p>
        </div>
      )}

      {/* Embedded Summary Pill Header */}
      {isEmbedded && !onBackToHome && (
        <div className="flex items-center justify-between px-1 pb-1">
          <p className="font-sans text-xs text-primary-container font-medium">
            Track care milestones & daily progress
          </p>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary/20 border border-secondary/40 text-primary text-[11px] font-bold">
            <Award size={13} className="text-alert-amber-dark" />
            <span>{totalAchieved} of {milestonesData.length}</span>
          </div>
        </div>
      )}

      {/* Active Timeline UI */}
      <div className="space-y-3 relative">
        {milestonesData.map((m, index) => (
          <div key={m.type} className="flex gap-3.5 items-start relative">
            
            {/* Vertical Connecting Line */}
            {index < milestonesData.length - 1 && (
              <div 
                className="absolute left-5 top-10 bottom-[-0.75rem] w-0.5 bg-light-sage/30 -z-0" 
              />
            )}

            {/* Timeline Icon Badge */}
            <div className="relative z-10 flex-shrink-0">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center border transition-colors ${
                m.achieved 
                  ? 'bg-secondary border-alert-amber-dark text-primary shadow-sm' 
                  : 'bg-surface-container-low border-light-sage/50 text-primary-container'
              }`}>
                {m.achieved ? (
                  <Check size={18} strokeWidth={3} className="text-primary" />
                ) : (
                  <span className="text-base">{m.def.icon}</span>
                )}
              </div>
            </div>

            {/* Milestone Card */}
            <div className={`flex-1 bg-white p-4.5 rounded-2xl border transition-all ${
              m.achieved 
                ? 'border-secondary/60 shadow-sm' 
                : 'border-light-sage/30 opacity-90 hover:opacity-100'
            }`}>
              <div className="flex items-center justify-between mb-1">
                <h3 className="font-semibold text-sm text-primary leading-snug">
                  {m.def.title}
                </h3>
                {m.achieved ? (
                  <span className="px-2.5 py-0.5 bg-secondary/20 text-alert-amber-dark rounded-full text-[11px] font-bold">
                    Unlocked
                  </span>
                ) : (
                  <span className="text-[11px] text-primary-container font-medium">
                    In Progress
                  </span>
                )}
              </div>

              <p className="font-sans text-xs text-primary-container mb-3">
                {m.def.description}
              </p>

              {/* Progress Bar & Counter */}
              <div className="space-y-1">
                <div className="h-2 bg-surface-container-low rounded-full overflow-hidden border border-light-sage/20">
                  <div 
                    className="h-full bg-secondary transition-all duration-500 rounded-full"
                    style={{ width: `${m.progressPercent}%` }}
                  />
                </div>
                <div className="flex items-center justify-between pt-0.5">
                  <span className="font-sans text-[11px] font-semibold text-primary-container">
                    {m.current} / {m.target} {m.def.unitLabel}
                  </span>
                  <span className="font-sans text-[10px] text-primary-container">
                    {m.progressPercent}%
                  </span>
                </div>
              </div>
            </div>

          </div>
        ))}
      </div>

    </div>
  );
}

export function MilestoneCelebrationModal() {
  return null;
}
