import { CareLogEntry, NoteVisibility, NurseNoteCategory, AuditLogEntry, Role } from '../types';

/**
 * Formats Care Log entry createdAt timestamp into a clean, human-readable date and time.
 * E.g., "2026-07-23T19:00:00.000Z" -> "Today, 07:00 PM" (or "Heute, 19:00")
 */
export function formatReadableCareLogDate(dateStr?: string, lang: 'en' | 'de' = 'en'): string {
  if (!dateStr) return '';

  const trimmed = dateStr.trim();
  // If it's already a clean string like "Today, 08:35 AM" or "Gestern, 15:30", return as-is
  if (
    trimmed.startsWith('Today,') || 
    trimmed.startsWith('Heute,') || 
    trimmed.startsWith('Yesterday,') || 
    trimmed.startsWith('Gestern,')
  ) {
    return trimmed;
  }

  const d = new Date(trimmed);
  if (isNaN(d.getTime())) {
    return trimmed;
  }

  const now = new Date();
  const todayStr = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toDateString();
  const entryStr = new Date(d.getFullYear(), d.getMonth(), d.getDate()).toDateString();

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayStr = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate()).toDateString();

  const timeFormatted = d.toLocaleTimeString(lang === 'de' ? 'de-DE' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: lang !== 'de'
  });

  if (entryStr === todayStr) {
    return lang === 'de' ? `Heute, ${timeFormatted}` : `Today, ${timeFormatted}`;
  } else if (entryStr === yesterdayStr) {
    return lang === 'de' ? `Gestern, ${timeFormatted}` : `Yesterday, ${timeFormatted}`;
  } else {
    const dateFormatted = d.toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-US', {
      month: 'short',
      day: 'numeric'
    });
    return `${dateFormatted}, ${timeFormatted}`;
  }
}

export const CATEGORY_DEFINITIONS: Record<NurseNoteCategory, {
  label: string;
  helperText: string;
  iconType: 'eye' | 'calendar' | 'book' | 'people';
}> = {
  observation: {
    label: 'Observation',
    helperText: "What you noticed during review (e.g., 'Daughter seems anxious')",
    iconType: 'eye'
  },
  follow_up: {
    label: 'Follow-up needed',
    helperText: "Action items for next contact (e.g., 'Check hydration status Monday')",
    iconType: 'calendar'
  },
  education_needed: {
    label: 'Education needed',
    helperText: "Topics to discuss with family (e.g., 'Explain fall prevention')",
    iconType: 'book'
  },
  family_dynamic: {
    label: 'Family dynamic',
    helperText: "Context about family relationships (e.g., 'Sibling conflict over care decisions')",
    iconType: 'people'
  }
};

/**
 * Migration helper: Ensures existing entries have visibility='family_visible' and nurse_note_type=null by default
 */
export function migrateCareLogEntry(entry: CareLogEntry): CareLogEntry {
  const category = entry.nurse_note_type ?? entry.nurseNoteType ?? null;
  return {
    ...entry,
    visibility: entry.visibility || 'family_visible',
    nurse_note_type: category,
    nurseNoteType: category
  };
}

/**
 * Filters care log entries for caregiver app:
 * nurse_only entries are COMPLETELY HIDDEN (not greyed out — absent).
 */
export function filterEntriesForCaregiver(entries: CareLogEntry[]): CareLogEntry[] {
  return entries
    .map(migrateCareLogEntry)
    .filter(entry => entry.visibility !== 'nurse_only');
}

export interface NurseFilterOptions {
  visibilityFilter?: 'all' | 'nurse_only' | 'family_visible';
  categoryFilter?: 'all' | NurseNoteCategory;
  searchQuery?: string;
  dateRange?: 'all' | 'today' | '7d' | '30d';
}

/**
 * Filters care log entries for nurse portal view based on visibility, category, text search, and date.
 */
export function filterEntriesForNurse(entries: CareLogEntry[], options: NurseFilterOptions = {}): CareLogEntry[] {
  const {
    visibilityFilter = 'all',
    categoryFilter = 'all',
    searchQuery = '',
    dateRange = 'all'
  } = options;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  return entries.map(migrateCareLogEntry).filter(entry => {
    // 0. EXCLUDE 'medication' entries — Medication is caregiver-only operational data (WHERE entry_type IN ('symptom', 'mood', 'appointment', 'note'))
    if (entry.entryType === 'medication') {
      return false;
    }

    // 1. Visibility filter
    if (visibilityFilter === 'nurse_only' && entry.visibility !== 'nurse_only') {
      return false;
    }
    if (visibilityFilter === 'family_visible' && entry.visibility !== 'family_visible') {
      return false;
    }

    // 2. Category filter
    if (categoryFilter !== 'all') {
      const entryCategory = entry.nurse_note_type ?? entry.nurseNoteType;
      if (entryCategory !== categoryFilter) {
        return false;
      }
    }

    // 3. Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const titleMatch = entry.title?.toLowerCase().includes(q);
      const contentMatch = entry.content?.toLowerCase().includes(q);
      const nurseNoteMatch = entry.nurseNote?.toLowerCase().includes(q);
      const caregiverMatch = entry.caregiverName?.toLowerCase().includes(q);
      if (!titleMatch && !contentMatch && !nurseNoteMatch && !caregiverMatch) {
        return false;
      }
    }

    // 4. Date range filter
    if (dateRange !== 'all') {
      const entryDate = new Date(entry.createdAt);
      if (isNaN(entryDate.getTime())) return true; // fallback if formatted date string

      if (dateRange === 'today' && entryDate < startOfToday) {
        return false;
      }
      if (dateRange === '7d' && entryDate < sevenDaysAgo) {
        return false;
      }
      if (dateRange === '30d' && entryDate < thirtyDaysAgo) {
        return false;
      }
    }

    return true;
  });
}

/**
 * Creates an AuditLogEntry for nurse note creation or editing.
 */
export function createAuditLogEntry(params: {
  userId: string;
  userRole?: Role;
  action: 'NURSE_NOTE_CREATED' | 'NURSE_NOTE_EDITED';
  entityId: string;
  details?: Record<string, any>;
}): AuditLogEntry {
  return {
    id: `audit_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    timestamp: new Date().toISOString(),
    userId: params.userId,
    userRole: params.userRole || 'nurse',
    action: params.action,
    entityId: params.entityId,
    entityType: 'care_log_entry',
    details: params.details || {}
  };
}
