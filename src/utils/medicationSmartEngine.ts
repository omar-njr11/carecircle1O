import { CareLogEntry, MedicationReminder, SmartSuggestion, SmartConfidence } from '../types';
import { parseTimestamp } from './activityFeedEngine';

/**
 * Calculates smart suggested time for a medication based on 14-day CareLogEntry history.
 * - Queries last 14 days of CareLogEntry where entryType === 'medication' and content includes medName
 * - Extracts completion timestamps and calculates average time
 * - Rounds to nearest 5 minutes
 * - Assigns confidence: 'high' (>=10), 'medium' (5-9), 'low' (<5)
 */
export function calculateSmartMedicationSuggestion(
  medName: string,
  careLogs: CareLogEntry[],
  referenceDate: Date = new Date()
): SmartSuggestion | null {
  const fourteenDaysAgo = new Date(referenceDate);
  fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);

  const normalizedMedName = medName.trim().toLowerCase();

  const relevantLogs = careLogs.filter(log => {
    if (log.entryType !== 'medication') return false;
    const logDate = parseTimestamp(log.createdAt, referenceDate);
    if (isNaN(logDate.getTime())) return false;
    if (logDate < fourteenDaysAgo || logDate > referenceDate) return false;

    const contentMatches = log.content.toLowerCase().includes(normalizedMedName);
    const titleMatches = log.title ? log.title.toLowerCase().includes(normalizedMedName) : false;
    return contentMatches || titleMatches;
  });

  if (relevantLogs.length === 0) {
    return null;
  }

  // Extract time of day in minutes from midnight
  const minutesList = relevantLogs.map(log => {
    const d = parseTimestamp(log.createdAt, referenceDate);
    return d.getHours() * 60 + d.getMinutes();
  });

  const totalMinutes = minutesList.reduce((acc, curr) => acc + curr, 0);
  const avgMinutes = totalMinutes / minutesList.length;

  // Round to nearest 5 minutes
  let roundedMinutes = Math.round(avgMinutes / 5) * 5;
  if (roundedMinutes >= 1440) roundedMinutes = 1435; // Cap at 23:55
  if (roundedMinutes < 0) roundedMinutes = 0;

  const hours = Math.floor(roundedMinutes / 60);
  const minutes = roundedMinutes % 60;
  const suggested_time = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;

  const count = relevantLogs.length;
  let confidence: SmartConfidence = 'low';
  if (count >= 10) {
    confidence = 'high';
  } else if (count >= 5) {
    confidence = 'medium';
  }

  let context_note: string | undefined;
  if (confidence === 'high' || confidence === 'medium') {
    context_note = `Mom usually takes this around ${suggested_time}`;
  }

  return {
    suggested_time,
    confidence,
    context_note,
    data_points_count: count
  };
}

/**
 * Calculates current display status for a medication reminder
 */
export interface ReminderDisplayInfo {
  status: 'upcoming' | 'due' | 'overdue' | 'done';
  targetTimeStr: string;
  labelText: string;
  overdueMinutes: number;
  contextNote?: string;
  confidence?: SmartConfidence;
  loggedAtFormatted?: string;
}

export function parseHHMMToDate(timeStr: string, referenceDate: Date = new Date()): Date {
  const [hours, minutes] = timeStr.split(':').map(Number);
  const d = new Date(referenceDate);
  d.setHours(hours || 0, minutes || 0, 0, 0);
  return d;
}

export function getReminderDisplayInfo(
  reminder: MedicationReminder,
  careLogs: CareLogEntry[],
  now: Date = new Date()
): ReminderDisplayInfo {
  const todayStr = !isNaN(now.getTime()) ? now.toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
  const normalizedMedName = reminder.medName.trim().toLowerCase();

  // Check if logged today in CareLogEntry
  const todayLog = careLogs.find(log => {
    if (log.entryType !== 'medication') return false;
    const logDate = parseTimestamp(log.createdAt, now);
    const logDateStr = !isNaN(logDate.getTime()) ? logDate.toISOString().split('T')[0] : '';
    if (logDateStr !== todayStr) return false;
    return log.content.toLowerCase().includes(normalizedMedName) || log.title.toLowerCase().includes(normalizedMedName);
  });

  if (todayLog || reminder.status === 'done' || reminder.loggedAt) {
    const loggedDate = todayLog ? parseTimestamp(todayLog.createdAt, now) : (reminder.loggedAt ? parseTimestamp(reminder.loggedAt, now) : now);
    const loggedAtFormatted = !isNaN(loggedDate.getTime()) 
      ? loggedDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
      : (reminder.loggedAt || 'Today');
    return {
      status: 'done',
      targetTimeStr: reminder.timeOfDay,
      labelText: `Logged at ${loggedAtFormatted}`,
      overdueMinutes: 0,
      contextNote: reminder.contextNote,
      confidence: reminder.confidence,
      loggedAtFormatted
    };
  }

  // Determine active target time (snoozed, suggested, or scheduled)
  let targetTimeStr = reminder.timeOfDay;
  if (reminder.snoozedUntil) {
    targetTimeStr = reminder.snoozedUntil;
  } else if (reminder.suggestedTime) {
    targetTimeStr = reminder.suggestedTime;
  }

  const targetDate = parseHHMMToDate(targetTimeStr, now);
  const diffInMinutes = Math.floor((now.getTime() - targetDate.getTime()) / (1000 * 60));

  let status: 'upcoming' | 'due' | 'overdue' = 'upcoming';
  let labelText = `Due at ${targetTimeStr}`;
  let overdueMinutes = 0;

  if (diffInMinutes > 30) {
    status = 'overdue';
    overdueMinutes = diffInMinutes;
    if (diffInMinutes < 60) {
      labelText = `Overdue by ${diffInMinutes} mins`;
    } else {
      const hours = Math.round(diffInMinutes / 60);
      if (hours === 1) {
        labelText = 'Overdue by 1 hr';
      } else if (hours < 24) {
        labelText = `Overdue by ${hours} hrs`;
      } else {
        const days = Math.round(hours / 24);
        labelText = days === 1 ? 'Overdue by 1 day' : `Overdue by ${days} days`;
      }
    }
  } else if (diffInMinutes >= -30 && diffInMinutes <= 30) {
    status = 'due';
    labelText = 'Due now';
  } else {
    status = 'upcoming';
    labelText = `Due at ${targetTimeStr}`;
  }

  return {
    status,
    targetTimeStr,
    labelText,
    overdueMinutes,
    contextNote: reminder.confidence && (reminder.confidence === 'high' || reminder.confidence === 'medium') 
      ? reminder.contextNote || `Mom usually takes this around ${targetTimeStr}`
      : undefined,
    confidence: reminder.confidence
  };
}

/**
 * Executes "Done" action:
 * - Writes CareLogEntry (medication taken)
 * - Returns updated CareLogEntry and updated MedicationReminder
 */
export function markMedicationDone(
  reminder: MedicationReminder,
  familyId: string,
  caregiverId: string,
  caregiverName: string,
  now: Date = new Date()
): { newLogEntry: CareLogEntry; updatedReminder: MedicationReminder } {
  const timestamp = now.toISOString();

  const newLogEntry: CareLogEntry = {
    id: `log_med_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    familyId,
    caregiverId,
    caregiverName,
    entryType: 'medication',
    title: `Medication: ${reminder.medName}`,
    content: `${reminder.medName} ${reminder.dose} taken`,
    createdAt: timestamp
  };

  const updatedReminder: MedicationReminder = {
    ...reminder,
    status: 'done',
    loggedAt: timestamp
  };

  return { newLogEntry, updatedReminder };
}

/**
 * Executes Snooze action:
 * - Resets target time by +15 minutes
 * - Writes NOTHING to Care Log
 */
export function snoozeMedicationReminder(
  reminder: MedicationReminder,
  snoozeMinutes: number = 15,
  now: Date = new Date()
): MedicationReminder {
  const futureDate = new Date(now.getTime() + snoozeMinutes * 60 * 1000);
  const hours = String(futureDate.getHours()).padStart(2, '0');
  const minutes = String(futureDate.getMinutes()).padStart(2, '0');
  const snoozedTimeStr = `${hours}:${minutes}`;

  return {
    ...reminder,
    snoozedUntil: snoozedTimeStr,
    snoozedAt: now.toISOString(),
    status: 'upcoming'
  };
}

/**
 * Weekly or on-demand background recalculation of smart suggestions across all reminders
 */
export function recalculateAllSmartReminders(
  reminders: MedicationReminder[],
  careLogs: CareLogEntry[],
  now: Date = new Date()
): MedicationReminder[] {
  return reminders.map(reminder => {
    const suggestion = calculateSmartMedicationSuggestion(reminder.medName, careLogs, now);
    if (!suggestion) {
      return reminder;
    }
    return {
      ...reminder,
      suggestedTime: suggestion.suggested_time,
      confidence: suggestion.confidence,
      contextNote: suggestion.context_note
    };
  });
}
