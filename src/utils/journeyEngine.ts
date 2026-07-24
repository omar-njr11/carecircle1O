import { CareLogEntry, TriageSession } from '../types';

export type MilestoneType =
  | 'first_week_completed'
  | 'first_nurse_acknowledgement'
  | 'medications_logged_100'
  | 'streak_30_days_no_missed_medication'
  | 'first_weekly_summary_generated'
  | 'first_family_member_invited'
  | 'caregiver_month_1'
  | 'caregiver_month_3'
  | 'caregiver_month_6'
  | 'triage_sessions_completed_10'
  | 'care_log_entries_50'
  | 'all_checklist_items_7_days';

export interface CareMilestone {
  id: string;
  family_id: string;
  milestone_type: MilestoneType;
  achieved_at: string; // ISO date string
  displayed_to_user: boolean;
}

export interface MilestoneDefinition {
  type: MilestoneType;
  title: string;
  description: string;
  icon: string; // Emoji or visual symbol
  targetValue: number;
  unitLabel: string;
  encouragement: string;
}

export const MILESTONE_DEFINITIONS: Record<MilestoneType, MilestoneDefinition> = {
  first_week_completed: {
    type: 'first_week_completed',
    title: 'First Week Completed!',
    description: "You've guided your family through your first week with CareCircle.",
    icon: '🗓️',
    targetValue: 7,
    unitLabel: 'days',
    encouragement: 'Keep building your daily routine!'
  },
  first_nurse_acknowledgement: {
    type: 'first_nurse_acknowledgement',
    title: 'First Nurse Review!',
    description: 'Your assigned nurse reviewed and acknowledged your care log entry.',
    icon: '🩺',
    targetValue: 1,
    unitLabel: 'review',
    encouragement: 'Your nurse is right beside you in care.'
  },
  medications_logged_100: {
    type: 'medications_logged_100',
    title: '100 Medications Logged!',
    description: "You've kept track of 100 medication doses. That's true dedication.",
    icon: '💊',
    targetValue: 100,
    unitLabel: 'meds logged',
    encouragement: 'Every dose logged keeps your relative safe.'
  },
  streak_30_days_no_missed_medication: {
    type: 'streak_30_days_no_missed_medication',
    title: '30-Day Medication Master!',
    description: '30 consecutive days with full medication adherence recorded.',
    icon: '🔥',
    targetValue: 30,
    unitLabel: 'days streak',
    encouragement: 'Consistent care brings safety and peace of mind.'
  },
  first_weekly_summary_generated: {
    type: 'first_weekly_summary_generated',
    title: 'First Weekly Care Report!',
    description: 'Your family generated its first comprehensive weekly care summary.',
    icon: '📊',
    targetValue: 1,
    unitLabel: 'report',
    encouragement: 'Sharing reports keeps the whole family aligned.'
  },
  first_family_member_invited: {
    type: 'first_family_member_invited',
    title: 'Teamwork in Action!',
    description: 'You invited a secondary family caregiver to share the journey.',
    icon: '👥',
    targetValue: 2,
    unitLabel: 'members',
    encouragement: 'You do not have to carry this care burden alone.'
  },
  caregiver_month_1: {
    type: 'caregiver_month_1',
    title: '1 Month Caregiver Milestone',
    description: 'One full month of organized, compassionate care.',
    icon: '🌱',
    targetValue: 30,
    unitLabel: 'days active',
    encouragement: 'A solid foundation built for long-term health.'
  },
  caregiver_month_3: {
    type: 'caregiver_month_3',
    title: '3 Months of Dedicated Care',
    description: 'Quarter of a year trusting CareCircle and your nurse.',
    icon: '🌿',
    targetValue: 90,
    unitLabel: 'days active',
    encouragement: 'Your resilience makes a daily difference.'
  },
  caregiver_month_6: {
    type: 'caregiver_month_6',
    title: 'Half-Year Pillar of Support',
    description: '6 months of consistent family caregiving excellence.',
    icon: '🌳',
    targetValue: 180,
    unitLabel: 'days active',
    encouragement: '6 months together — thank you for your commitment.'
  },
  triage_sessions_completed_10: {
    type: 'triage_sessions_completed_10',
    title: '10 Smart Triages Completed',
    description: "You've safely checked symptoms 10 times using our decision tree.",
    icon: '🩺',
    targetValue: 10,
    unitLabel: 'triages',
    encouragement: 'Checking symptoms early prevents emergency escalation.'
  },
  care_log_entries_50: {
    type: 'care_log_entries_50',
    title: '50 Care Log Entries!',
    description: '50 entries recorded — symptoms, moods, and vitals documented.',
    icon: '📝',
    targetValue: 50,
    unitLabel: 'entries',
    encouragement: 'Detailed logs give your nurse clear clinical visibility.'
  },
  all_checklist_items_7_days: {
    type: 'all_checklist_items_7_days',
    title: '7-Day Perfect Routine!',
    description: '7 consecutive days with 100% daily checklist completion.',
    icon: '⭐',
    targetValue: 7,
    unitLabel: 'perfect days',
    encouragement: 'Daily routines build health confidence.'
  }
};

export interface MilestoneEvaluationData {
  familyId: string;
  familyCreatedAt: string | Date;
  careLogs: CareLogEntry[];
  triageSessions: TriageSession[];
  weeklySummaryCount: number;
  familyMemberCount: number;
  checklistStreakDays: number;
  now?: string | Date;
}

export interface MilestoneProgress {
  type: MilestoneType;
  currentValue: number;
  targetValue: number;
  progressPercent: number; // 0 - 100
  isAchieved: boolean;
  achievedAt?: string;
  displayedToUser?: boolean;
}

const STORAGE_KEY_PREFIX = 'carecircle_milestones_';

/**
 * Retrieve saved milestones for a family from localStorage
 */
export function getSavedMilestones(familyId: string): CareMilestone[] {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY_PREFIX}${familyId}`);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    // Ignore error
  }
  return [];
}

/**
 * Save milestones for a family
 */
export function saveMilestones(familyId: string, milestones: CareMilestone[]) {
  try {
    localStorage.setItem(`${STORAGE_KEY_PREFIX}${familyId}`, JSON.stringify(milestones));
  } catch (e) {
    // Ignore error
  }
}

/**
 * Evaluates all 12 milestones against current application state.
 * Returns newly unlocked milestones, all achieved milestones, and progress towards locked milestones.
 */
export function evaluateMilestones(data: MilestoneEvaluationData): {
  allMilestones: CareMilestone[];
  progressList: MilestoneProgress[];
  newlyUnlocked: CareMilestone[];
  undisplayedCelebration: CareMilestone | null;
} {
  const familyId = data.familyId;
  const now = data.now ? new Date(data.now) : new Date();
  const familyCreated = new Date(data.familyCreatedAt);
  
  const savedMilestones = getSavedMilestones(familyId);
  const savedMap = new Map<MilestoneType, CareMilestone>();
  savedMilestones.forEach(m => savedMap.set(m.milestone_type, m));

  const updatedMilestones: CareMilestone[] = [...savedMilestones];
  const newlyUnlocked: CareMilestone[] = [];

  // Helper to mark a milestone as achieved
  const unlockIfEligible = (type: MilestoneType, isEligible: boolean, defaultDate?: string) => {
    if (isEligible && !savedMap.has(type)) {
      const newMilestone: CareMilestone = {
        id: `ms_${type}_${Date.now()}`,
        family_id: familyId,
        milestone_type: type,
        achieved_at: defaultDate || now.toISOString(),
        displayed_to_user: false
      };
      updatedMilestones.push(newMilestone);
      newlyUnlocked.push(newMilestone);
      savedMap.set(type, newMilestone);
    }
  };

  // 1. first_week_completed: COUNT(CareLogEntry) >= 1 WHERE created_at > family.created_at + 7 days
  const sevenDaysAfterCreated = new Date(familyCreated.getTime() + 7 * 24 * 60 * 60 * 1000);
  const logsAfterFirstWeek = data.careLogs.filter(l => {
    const dateStr = l.createdAt || (l as any).created_at;
    return new Date(dateStr) >= sevenDaysAfterCreated;
  });
  const isFirstWeekDone = now >= sevenDaysAfterCreated || logsAfterFirstWeek.length >= 1;
  unlockIfEligible('first_week_completed', isFirstWeekDone);

  // 2. first_nurse_acknowledgement: EXISTS CareLogEntry WHERE acknowledged_by_nurse_id IS NOT NULL
  const ackLog = data.careLogs.find(l => l.acknowledgedByNurseId || l.acknowledgedAt || (l as any).acknowledged_by_nurse_id || (l as any).acknowledged_at);
  const ackDate = ackLog ? (ackLog.acknowledgedAt || (ackLog as any).acknowledged_at || ackLog.createdAt || (ackLog as any).created_at) : undefined;
  unlockIfEligible('first_nurse_acknowledgement', !!ackLog, ackDate);

  // 3. medications_logged_100: COUNT(CareLogEntry WHERE entry_type='medication') >= 100
  const medLogsCount = data.careLogs.filter(l => (l.entryType || (l as any).entry_type) === 'medication').length;
  unlockIfEligible('medications_logged_100', medLogsCount >= 100);

  // 4. streak_30_days_no_missed_medication: compute medication log streak
  const medStreakDays = calculateMedicationLogStreak(data.careLogs, now);
  unlockIfEligible('streak_30_days_no_missed_medication', medStreakDays >= 30);

  // 5. first_weekly_summary_generated: EXISTS WeeklySummary
  unlockIfEligible('first_weekly_summary_generated', data.weeklySummaryCount >= 1);

  // 6. first_family_member_invited: COUNT(FamilyMember) >= 2
  unlockIfEligible('first_family_member_invited', data.familyMemberCount >= 2);

  // 7. caregiver_month_1: family.created_at + 1 month
  const daysActive = Math.floor((now.getTime() - familyCreated.getTime()) / (1000 * 60 * 60 * 24));
  unlockIfEligible('caregiver_month_1', daysActive >= 30);

  // 8. caregiver_month_3: family.created_at + 3 months
  unlockIfEligible('caregiver_month_3', daysActive >= 90);

  // 9. caregiver_month_6: family.created_at + 6 months
  unlockIfEligible('caregiver_month_6', daysActive >= 180);

  // 10. triage_sessions_completed_10: COUNT(TriageSession WHERE verdict IS NOT NULL) >= 10
  const completedTriages = data.triageSessions.filter(t => !!t.verdict).length;
  unlockIfEligible('triage_sessions_completed_10', completedTriages >= 10);

  // 11. care_log_entries_50: COUNT(CareLogEntry) >= 50
  const totalCareLogs = data.careLogs.length;
  unlockIfEligible('care_log_entries_50', totalCareLogs >= 50);

  // 12. all_checklist_items_7_days: 7 consecutive days with 100% checklist completion
  unlockIfEligible('all_checklist_items_7_days', data.checklistStreakDays >= 7);

  // Save if new milestones were unlocked
  if (newlyUnlocked.length > 0) {
    saveMilestones(familyId, updatedMilestones);
  }

  // Find first milestone that has NOT been displayed to user yet
  const undisplayedCelebration = updatedMilestones.find(m => !m.displayed_to_user) || null;

  // Build progress list for all 12 milestones
  const milestoneTypesList: MilestoneType[] = [
    'first_week_completed',
    'first_nurse_acknowledgement',
    'medications_logged_100',
    'streak_30_days_no_missed_medication',
    'first_weekly_summary_generated',
    'first_family_member_invited',
    'caregiver_month_1',
    'caregiver_month_3',
    'caregiver_month_6',
    'triage_sessions_completed_10',
    'care_log_entries_50',
    'all_checklist_items_7_days'
  ];

  const progressList: MilestoneProgress[] = milestoneTypesList.map(type => {
    const def = MILESTONE_DEFINITIONS[type];
    const achievedMilestone = savedMap.get(type);

    let currentValue = 0;
    switch (type) {
      case 'first_week_completed':
        currentValue = Math.min(7, Math.max(0, Math.floor((now.getTime() - familyCreated.getTime()) / (1000 * 60 * 60 * 24))));
        break;
      case 'first_nurse_acknowledgement':
        currentValue = ackLog ? 1 : 0;
        break;
      case 'medications_logged_100':
        currentValue = medLogsCount;
        break;
      case 'streak_30_days_no_missed_medication':
        currentValue = medStreakDays;
        break;
      case 'first_weekly_summary_generated':
        currentValue = data.weeklySummaryCount;
        break;
      case 'first_family_member_invited':
        currentValue = data.familyMemberCount;
        break;
      case 'caregiver_month_1':
        currentValue = Math.min(30, daysActive);
        break;
      case 'caregiver_month_3':
        currentValue = Math.min(90, daysActive);
        break;
      case 'caregiver_month_6':
        currentValue = Math.min(180, daysActive);
        break;
      case 'triage_sessions_completed_10':
        currentValue = completedTriages;
        break;
      case 'care_log_entries_50':
        currentValue = totalCareLogs;
        break;
      case 'all_checklist_items_7_days':
        currentValue = data.checklistStreakDays;
        break;
    }

    const isAchieved = !!achievedMilestone || currentValue >= def.targetValue;
    const progressPercent = isAchieved ? 100 : Math.min(99, Math.round((currentValue / def.targetValue) * 100));

    return {
      type,
      currentValue: isAchieved ? def.targetValue : currentValue,
      targetValue: def.targetValue,
      progressPercent,
      isAchieved,
      achievedAt: achievedMilestone?.achieved_at,
      displayedToUser: achievedMilestone?.displayed_to_user
    };
  });

  return {
    allMilestones: updatedMilestones,
    progressList,
    newlyUnlocked,
    undisplayedCelebration
  };
}

/**
 * Calculates consecutive days with medication logs
 */
export function calculateMedicationLogStreak(careLogs: CareLogEntry[], referenceDate: Date = new Date()): number {
  const medLogs = careLogs.filter(l => (l.entryType || (l as any).entry_type) === 'medication');
  if (medLogs.length === 0) return 0;

  // Extract unique YYYY-MM-DD dates
  const uniqueDates = new Set<string>();
  medLogs.forEach(l => {
    const dateStr = l.createdAt || (l as any).created_at;
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      uniqueDates.add(d.toISOString().slice(0, 10));
    }
  });

  const sortedDates = Array.from(uniqueDates).sort().reverse();
  if (sortedDates.length === 0) return 0;

  let streak = 0;
  let checkDate = new Date(referenceDate);

  // Allow today or yesterday as streak start
  const todayStr = checkDate.toISOString().slice(0, 10);
  checkDate.setDate(checkDate.getDate() - 1);
  const yesterdayStr = checkDate.toISOString().slice(0, 10);

  let startDateStr = '';
  if (uniqueDates.has(todayStr)) {
    startDateStr = todayStr;
  } else if (uniqueDates.has(yesterdayStr)) {
    startDateStr = yesterdayStr;
  } else {
    return 0; // Streak broken
  }

  let current = new Date(startDateStr);
  while (true) {
    const dateStr = current.toISOString().slice(0, 10);
    if (uniqueDates.has(dateStr)) {
      streak++;
      current.setDate(current.getDate() - 1);
    } else {
      break;
    }
  }

  return streak;
}

/**
 * Marks a milestone as displayed to user so the celebration modal shows ONCE, then never again.
 */
export function markMilestoneDisplayed(familyId: string, milestoneType: MilestoneType): CareMilestone[] {
  const milestones = getSavedMilestones(familyId);
  const updated = milestones.map(m => {
    if (m.milestone_type === milestoneType) {
      return { ...m, displayed_to_user: true };
    }
    return m;
  });
  saveMilestones(familyId, updated);
  return updated;
}
