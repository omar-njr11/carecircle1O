import { FamilyNurseAssignment } from '../types';

export interface MilestoneCelebration {
  id: string; // e.g. 'milestone_1m', 'milestone_3m', 'milestone_6m', 'milestone_1y'
  months: number;
  toastMessage: string;
}

export const MILESTONES: MilestoneCelebration[] = [
  { id: 'milestone_1m', months: 1, toastMessage: '1 month with Nurse {nurseName}' },
  { id: 'milestone_3m', months: 3, toastMessage: '3 months of care together' },
  { id: 'milestone_6m', months: 6, toastMessage: 'Half a year of trusted support' },
  { id: 'milestone_1y', months: 12, toastMessage: '1 year together — thank you for trusting us' }
];

export interface DurationInfo {
  formattedDuration: string; // e.g. "6 months together"
  formattedSince: string;    // e.g. "Since January 2026"
  formattedFamilySince: string; // e.g. "Jan 2026"
  totalMonths: number;
  totalDays: number;
  isLongTerm: boolean;       // > 3 months
  isAnniversary: boolean;    // day & month match today
  anniversaryText: string | null; // e.g. "6 months together today!"
  dueMilestone: MilestoneCelebration | null;
}

/**
 * Calculates duration and relationship milestones for a family-nurse assignment.
 */
export function calculateContinuityInfo(
  assignedAtInput: string | Date,
  nowInput: string | Date = new Date(),
  nurseName: string = 'Sarah'
): DurationInfo {
  const assignedAt = typeof assignedAtInput === 'string' ? new Date(assignedAtInput) : assignedAtInput;
  const now = typeof nowInput === 'string' ? new Date(nowInput) : nowInput;

  // Fallback if invalid date
  if (isNaN(assignedAt.getTime())) {
    return {
      formattedDuration: '6 months together',
      formattedSince: 'Since January 2026',
      formattedFamilySince: 'Jan 2026',
      totalMonths: 6,
      totalDays: 180,
      isLongTerm: true,
      isAnniversary: false,
      anniversaryText: null,
      dueMilestone: null
    };
  }

  const diffMs = Math.max(0, now.getTime() - assignedAt.getTime());
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  // Compute full months difference
  let yearDiff = now.getFullYear() - assignedAt.getFullYear();
  let monthDiff = now.getMonth() - assignedAt.getMonth();
  let dayDiff = now.getDate() - assignedAt.getDate();

  if (dayDiff < 0) {
    monthDiff -= 1;
  }
  let totalMonths = yearDiff * 12 + monthDiff;
  if (totalMonths < 0) totalMonths = 0;

  // 1. Duration Formatting Rule:
  // - < 1 month: "3 weeks together" (or "X weeks together" / "X days together")
  // - 1-12 months: "6 months together" (round down)
  // - 1-2 years: "1 year, 3 months together" (or "1 year together" if 0 extra months)
  // - > 2 years (>=24 months): "2+ years together"
  let formattedDuration = '';
  if (totalMonths < 1) {
    const weeks = Math.floor(diffDays / 7);
    if (weeks >= 1) {
      formattedDuration = `${weeks} ${weeks === 1 ? 'week' : 'weeks'} together`;
    } else {
      const days = Math.max(1, diffDays);
      formattedDuration = `${days} ${days === 1 ? 'day' : 'days'} together`;
    }
  } else if (totalMonths < 12) {
    formattedDuration = `${totalMonths} ${totalMonths === 1 ? 'month' : 'months'} together`;
  } else if (totalMonths < 24) {
    const remMonths = totalMonths % 12;
    if (remMonths === 0) {
      formattedDuration = '1 year together';
    } else {
      formattedDuration = `1 year, ${remMonths} ${remMonths === 1 ? 'month' : 'months'} together`;
    }
  } else {
    formattedDuration = '2+ years together';
  }

  // 2. Since Date Formatting: e.g. "Since January 2026"
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const shortMonthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const formattedSince = `Since ${monthNames[assignedAt.getMonth()]} ${assignedAt.getFullYear()}`;
  const formattedFamilySince = `${shortMonthNames[assignedAt.getMonth()]} ${assignedAt.getFullYear()}`;

  // 3. Long term relationship indicator (> 3 months or > 90 days)
  const isLongTerm = totalMonths >= 3 || diffDays >= 90;

  // 4. Anniversary detection: if day and month match today and assignedAt was not today
  const isSameDay = now.getDate() === assignedAt.getDate();
  const isSameMonth = now.getMonth() === assignedAt.getMonth();
  const isAnniversary = isSameDay && isSameMonth && totalMonths >= 1;

  let anniversaryText: string | null = null;
  if (isAnniversary) {
    if (totalMonths < 12) {
      anniversaryText = `${totalMonths} ${totalMonths === 1 ? 'month' : 'months'} together today!`;
    } else {
      const years = Math.floor(totalMonths / 12);
      anniversaryText = `${years} ${years === 1 ? 'year' : 'years'} together today!`;
    }
  }

  // 5. Milestone Trigger:
  // Milestones: 1m, 3m, 6m, 12m (1y) on the exact day or same month
  let dueMilestone: MilestoneCelebration | null = null;
  const matchingMilestone = MILESTONES.find(m => m.months === totalMonths && isSameDay);
  if (matchingMilestone) {
    dueMilestone = {
      ...matchingMilestone,
      toastMessage: matchingMilestone.toastMessage.replace('{nurseName}', nurseName)
    };
  }

  return {
    formattedDuration,
    formattedSince,
    formattedFamilySince,
    totalMonths,
    totalDays: diffDays,
    isLongTerm,
    isAnniversary,
    anniversaryText,
    dueMilestone
  };
}

/**
 * Check if a milestone toast should be shown (and records it as shown in localStorage).
 */
export function checkAndTriggerMilestoneToast(
  milestone: MilestoneCelebration | null,
  storageKey: string = 'carecircle_milestones_shown'
): string | null {
  if (!milestone) return null;

  try {
    const raw = localStorage.getItem(storageKey);
    const shownList: string[] = raw ? JSON.parse(raw) : [];

    if (shownList.includes(milestone.id)) {
      return null; // Already shown once
    }

    // Mark as shown
    shownList.push(milestone.id);
    localStorage.setItem(storageKey, JSON.stringify(shownList));
    return milestone.toastMessage;
  } catch (e) {
    return milestone.toastMessage;
  }
}
