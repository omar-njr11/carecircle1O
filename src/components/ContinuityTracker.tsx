import React, { useState } from 'react';
import { Heart, Clock, MessageSquare, ShieldCheck, Repeat } from 'lucide-react';
import { calculateContinuityInfo, DurationInfo } from '../utils/continuityEngine';
import { CaregiverProfileStatusBadge } from './NurseConfidenceIndicator';

interface ContinuityTrackerProps {
  assignedAt?: string;
  nurseName?: string;
  nursePhoto?: string;
  agencyName?: string;
  variant?: 'caregiver_profile' | 'nurse_portal_header' | 'compact';
  averageResponseTime?: string;
  onMessageNurse?: () => void;
}

export default function ContinuityTracker({
  assignedAt = '2026-01-22T08:00:00Z',
  nurseName = 'Nurse Sarah Meyer',
  nursePhoto = 'https://lh3.googleusercontent.com/aida-public/AB6AXuBJNjRpfhxMuP0qnfT3byPe9EWqbuT5e1q0GWbxx2S2JyGjc0tXG8OdDCOIsjspd_Ez7r4ifPtQvxCmK4s7dYLM6R2SbLMDVPKDjR0L2rmCBk8munNOr2OrbLGYeT6-OnYkTjL6BEuA1TqQU5n35ghUVmproOAJr-vwrrOTqui9qTVROowmU17QtUewo32lvhf2r0veo5mJellVQClzSx8AZM4wL1BWX4P-u6SHfXDjKHIMsQscJHely23hFm7fLmajcGncfelzjA',
  agencyName = 'Berlin Care Partners',
  variant = 'caregiver_profile',
  averageResponseTime = '15 mins',
  onMessageNurse
}: ContinuityTrackerProps) {
  const [formatMode, setFormatMode] = useState<'duration' | 'since'>('duration');
  const [now, setNow] = useState<Date>(() => new Date());

  React.useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 5000); // Poll every 5s for real-time continuity updates
    return () => clearInterval(timer);
  }, []);

  const continuity: DurationInfo = calculateContinuityInfo(assignedAt, now, nurseName);

  // Variant B: Nurse portal family detail header - sleek, compact badge
  if (variant === 'nurse_portal_header') {
    const displayDuration = continuity.totalMonths >= 1 
      ? `${continuity.totalMonths} mos` 
      : continuity.formattedDuration.replace(' together', '');

    return (
      <div className="inline-flex items-center justify-between gap-2.5 px-3 py-1.5 rounded-xl bg-surface-container-low dark:bg-surface-container-high border border-outline-variant/25 text-xs text-primary dark:text-on-surface shadow-2xs w-full sm:w-auto">
        <div className="flex items-center gap-1.5 min-w-0">
          <Heart size={13} className="fill-secondary text-secondary shrink-0" />
          <span className="font-sans font-bold text-[11px] sm:text-xs truncate">
            Working together for {displayDuration}
          </span>
        </div>
        <span className="font-mono text-[10px] text-outline font-medium shrink-0 border-l border-outline-variant/30 pl-2">
          Since {continuity.formattedFamilySince}
        </span>
      </div>
    );
  }

  // Variant A: Caregiver app - Professional Profile Card
  return (
    <div className="bg-surface-container-low rounded-3xl p-6 border border-outline-variant/30 shadow-md space-y-6 text-left relative overflow-hidden">
      
      {/* Header section */}
      <div className="space-y-1">
        <h3 className="font-light text-[22px] text-primary-container tracking-tight">
          Your Nurse
        </h3>

        <h2 className="font-bold text-[32px] sm:text-[40px] text-primary leading-tight tracking-tight">
          {nurseName}
        </h2>
      </div>

      {/* Nurse Avatar with PERMANENT PRESENCE RING */}
      <div className="flex items-center justify-between pt-1">
        <div className="space-y-1.5">
          <div className="font-normal text-base text-primary flex items-center gap-1.5">
            <span>Licensed Nurse</span>
            <span className="text-outline">·</span>
            <span className="font-semibold">{agencyName}</span>
            <ShieldCheck size={18} className="text-monitor-moss shrink-0 inline ml-0.5" />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-high border border-outline-variant/40">
            <Clock size={12} className="text-primary-container" />
            <span className="font-sans text-xs font-semibold text-primary-container">
              Average response: {averageResponseTime}
            </span>
          </div>
        </div>

        {/* Presence Ring Container */}
        <div className="w-20 h-20 sm:w-24 sm:h-24 shrink-0 mr-1 p-[3px] border-[3px] border-secondary shadow-[0_0_12px_rgba(224,177,110,0.5)] rounded-full">
          <div className="w-full h-full rounded-full overflow-hidden">
            <img 
              src={nursePhoto} 
              alt={nurseName}
              className="w-full h-full object-cover" 
            />
          </div>
        </div>
      </div>

      {/* Nurse Confidence Status Badge */}
      <CaregiverProfileStatusBadge familyId="johnes_family" nurseName={nurseName} />

      {/* Continuity Block */}
      <div className="bg-surface-container-lowest p-5 rounded-2xl border border-outline-variant/20 shadow-2xs space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-normal text-base text-primary-container">
            Supporting your family
          </span>

          <button
            type="button"
            onClick={() => setFormatMode(formatMode === 'duration' ? 'since' : 'duration')}
            className="text-[10px] font-mono text-outline hover:text-primary flex items-center gap-1 p-1 rounded hover:bg-surface transition-colors cursor-pointer"
            title="Toggle format"
          >
            <Repeat size={11} />
            <span>Toggle</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="font-bold text-[24px] sm:text-[28px] text-primary leading-none">
            {formatMode === 'duration' ? continuity.formattedDuration : continuity.formattedSince}
          </span>
          <Heart size={22} className="fill-secondary text-secondary shrink-0" />
        </div>
      </div>

      {/* "Message [Name]" button */}
      <button
        type="button"
        onClick={onMessageNurse}
        className="w-full h-[56px] min-h-[56px] bg-primary hover:bg-primary/90 text-white font-sans text-base font-bold rounded-2xl flex items-center justify-center gap-2.5 shadow-md active:scale-[0.99] transition-all cursor-pointer"
      >
        <MessageSquare size={18} />
        <span>Message {nurseName.split(' ')[1] || nurseName}</span>
      </button>

    </div>
  );
}
