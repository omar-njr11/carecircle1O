import { useState } from 'react';
import { Trophy, ChevronDown, ChevronUp, Sparkles, CheckCircle2 } from 'lucide-react';
import { CareLogEntry, TriageSession } from '../types';
import { evaluateMilestones, MILESTONE_DEFINITIONS } from '../utils/journeyEngine';

interface NurseMilestonesSummaryProps {
  familyId?: string;
  familyCreatedAt?: string;
  careLogs?: CareLogEntry[];
  triageSessions?: TriageSession[];
  weeklySummaryCount?: number;
  familyMemberCount?: number;
  checklistStreakDays?: number;
}

export function NurseMilestonesSummary({
  familyId = 'johnes_family',
  familyCreatedAt = '2026-01-22T08:00:00Z',
  careLogs = [],
  triageSessions = [],
  weeklySummaryCount = 1,
  familyMemberCount = 2,
  checklistStreakDays = 7
}: NurseMilestonesSummaryProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  const evaluation = evaluateMilestones({
    familyId,
    familyCreatedAt,
    careLogs,
    triageSessions,
    weeklySummaryCount,
    familyMemberCount,
    checklistStreakDays
  });

  const achieved = evaluation.progressList.filter(p => p.isAchieved);
  const total = evaluation.progressList.length;

  return (
    <div className="bg-surface-container-lowest p-5 rounded-3xl border border-outline-variant/30 space-y-3 text-left shadow-2xs">
      
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-outline-variant/20 pb-3">
        <div className="flex items-center gap-2">
          <Trophy size={18} className="text-secondary" />
          <div>
            <h3 className="font-sans text-sm font-bold text-primary">
              Caregiver Engagement & Milestones
            </h3>
            <p className="font-sans text-xs text-on-surface-variant">
              {achieved.length} of {total} milestones unlocked by family
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="font-sans text-xs text-primary font-semibold hover:underline flex items-center gap-1 cursor-pointer"
        >
          <span>{isExpanded ? 'Collapse' : 'View Milestones'}</span>
          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {/* Badges Overview */}
      <div className="flex flex-wrap gap-2 pt-1">
        {achieved.map((m) => {
          const def = MILESTONE_DEFINITIONS[m.type];
          return (
            <div
              key={m.type}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary/15 border border-secondary/30 text-primary text-xs font-bold"
            >
              <span>{def.icon}</span>
              <span>{def.title}</span>
            </div>
          );
        })}

        {achieved.length === 0 && (
          <span className="font-sans text-xs text-outline italic">No milestones unlocked yet.</span>
        )}
      </div>

      {/* Expanded Detail List */}
      {isExpanded && (
        <div className="bg-surface-container-low p-4 rounded-2xl border border-outline-variant/20 space-y-2 mt-2 animate-fade-in">
          <h4 className="font-sans text-xs font-bold text-primary flex items-center gap-1 border-b border-outline-variant/15 pb-2">
            <Sparkles size={14} className="text-secondary" />
            <span>Unlocked Milestone History</span>
          </h4>

          <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
            {achieved.map((m) => {
              const def = MILESTONE_DEFINITIONS[m.type];
              return (
                <div key={m.type} className="p-2.5 bg-surface rounded-xl border border-outline-variant/15 text-xs flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-base">{def.icon}</span>
                    <div>
                      <p className="font-sans font-bold text-primary">{def.title}</p>
                      <p className="font-sans text-[11px] text-on-surface-variant line-clamp-1">{def.description}</p>
                    </div>
                  </div>
                  <CheckCircle2 size={16} className="text-monitor-moss shrink-0" />
                </div>
              );
            })}
          </div>
        </div>
      )}

    </div>
  );
}
