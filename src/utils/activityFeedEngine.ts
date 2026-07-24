import { CareLogEntry, TriageSession, Message, FamilyMember, Role, NoteVisibility, Verdict } from '../types';

export interface WeeklySummary {
  id: string;
  familyId: string;
  weekStart: string; // ISO date string or YYYY-MM-DD
  createdAt: string; // ISO date string
  totalEntriesCount: number;
  nurseReviewsCount: number;
  contentPreview?: string;
}

export type FeedItemType = 'care_log' | 'triage' | 'message' | 'summary' | 'invitation';

export interface UnifiedFeedItem {
  id: string;
  type: FeedItemType;
  timestamp: string; // Raw timestamp string
  dateObj: Date;
  actorName: string;
  actorRole: 'caregiver' | 'nurse' | 'system' | 'family';
  actorAvatar?: string;
  actionText: string;
  contentPreview: string;
  iconType: 'pill' | 'heart' | 'calendar' | 'note' | 'stethoscope' | 'message' | 'summary' | 'user_plus';
  
  // Specific metadata
  careLogEntryId?: string;
  careLogEntryType?: string;
  nurseReviewed?: boolean;
  acknowledgedByNurseId?: string;
  visibility?: NoteVisibility;
  
  triageSessionId?: string;
  verdict?: Verdict;
  verdictLabel?: string;
  verdictColor?: 'moss_green' | 'amber_alert' | 'signal_red';
  
  messageId?: string;
  senderId?: string;
  senderRole?: Role;
  isUnread?: boolean;
  
  summaryId?: string;
  weekDateStr?: string;
  entriesCount?: number;
  nurseReviewsCount?: number;
  
  memberId?: string;
  memberName?: string;
}

export type FeedFilterType = 'all' | 'care_logs' | 'nurse_reviews' | 'messages' | 'summaries';

/**
 * Truncates text to max length with ellipsis
 */
export function truncateText(text: string, maxLength: number = 120): string {
  if (!text) return '';
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength).trim() + '...';
}

/**
 * Gracefully parses timestamp strings into a valid Date object
 */
export function parseTimestamp(tsString: string, referenceDate: Date = new Date()): Date {
  if (!tsString) return new Date();

  // Handle "Today, 08:35 AM" or "Yesterday, 07:15 PM"
  if (tsString.startsWith('Today') || tsString.startsWith('Yesterday')) {
    const isYesterday = tsString.startsWith('Yesterday');
    const timeMatch = tsString.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
    const d = new Date(referenceDate);
    if (isYesterday) {
      d.setDate(d.getDate() - 1);
    }
    if (timeMatch) {
      let hours = parseInt(timeMatch[1], 10);
      const minutes = parseInt(timeMatch[2], 10);
      const ampm = timeMatch[3]?.toUpperCase();
      if (ampm === 'PM' && hours < 12) hours += 12;
      if (ampm === 'AM' && hours === 12) hours = 0;
      d.setHours(hours, minutes, 0, 0);
    }
    return d;
  }

  const parsed = new Date(tsString);
  if (!isNaN(parsed.getTime())) {
    return parsed;
  }

  return new Date();
}

/**
 * Formats verdict into human readable label
 */
export function formatVerdictLabel(verdict: Verdict): string {
  switch (verdict) {
    case 'MONITOR':
      return 'Monitor at home';
    case 'CALL_NURSE':
      return 'Call your nurse';
    case 'ER':
      return 'Go to the ER';
    default:
      return verdict;
  }
}

/**
 * Returns functional verdict color class/type
 */
export function getVerdictColor(verdict: Verdict): 'moss_green' | 'amber_alert' | 'signal_red' {
  switch (verdict) {
    case 'MONITOR':
      return 'moss_green';
    case 'CALL_NURSE':
      return 'amber_alert';
    case 'ER':
      return 'signal_red';
    default:
      return 'moss_green';
  }
}

/**
 * Checks if a message is unread by the current viewer
 */
export function isMessageUnread(message: Message, viewerUserId: string = 'joanna_user'): boolean {
  if (message.senderId === viewerUserId) {
    return false; // Viewer sent the message, not unread for them
  }
  return !message.readAt;
}

export interface AggregateFeedParams {
  careLogs?: CareLogEntry[];
  triageSessions?: TriageSession[];
  messages?: Message[];
  weeklySummaries?: WeeklySummary[];
  familyMembers?: FamilyMember[];
  viewerUserId?: string;
  referenceDate?: Date;
}

/**
 * Aggregates all activity sources into a single unified chronological feed (newest first)
 * strictly respecting permission boundaries (nurse_only care logs are excluded).
 */
export function aggregateActivityFeed(params: AggregateFeedParams): UnifiedFeedItem[] {
  const {
    careLogs = [],
    triageSessions = [],
    messages = [],
    weeklySummaries = [],
    familyMembers = [],
    viewerUserId = 'joanna_user',
    referenceDate = new Date()
  } = params;

  const items: UnifiedFeedItem[] = [];

  // 1. FROM CareLogEntry (excluding visibility === 'nurse_only')
  careLogs.forEach(entry => {
    // REQUIREMENT 7: Nurse-only entries are EXCLUDED entirely
    if (entry.visibility === 'nurse_only') {
      return;
    }

    const d = parseTimestamp(entry.createdAt, referenceDate);
    const isNurseAck = !!(
      entry.acknowledgedByNurseId || 
      (entry as any).acknowledged_by_nurse_id || 
      entry.acknowledgedAt || 
      (entry as any).acknowledged_at
    );

    let iconType: UnifiedFeedItem['iconType'] = 'note';
    if (entry.entryType === 'medication') iconType = 'pill';
    else if (entry.entryType === 'mood' || entry.entryType === 'vitals' || entry.entryType === 'symptom') iconType = 'heart';
    else if (entry.entryType === 'appointment') iconType = 'calendar';

    items.push({
      id: `feed_log_${entry.id}`,
      type: 'care_log',
      timestamp: entry.createdAt,
      dateObj: d,
      actorName: entry.caregiverName || 'Joanna (Caregiver)',
      actorRole: 'caregiver',
      actionText: `logged ${entry.entryType || 'care item'}`,
      contentPreview: truncateText(entry.content || entry.title, 120),
      iconType,
      careLogEntryId: entry.id,
      careLogEntryType: entry.entryType,
      nurseReviewed: isNurseAck,
      acknowledgedByNurseId: entry.acknowledgedByNurseId || (entry as any).acknowledged_by_nurse_id,
      visibility: entry.visibility || 'family_visible'
    });
  });

  // 2. FROM TriageSession
  triageSessions.forEach(session => {
    const d = parseTimestamp(session.createdAt, referenceDate);
    const vLabel = formatVerdictLabel(session.verdict);
    const vColor = getVerdictColor(session.verdict);

    items.push({
      id: `feed_triage_${session.id}`,
      type: 'triage',
      timestamp: session.createdAt,
      dateObj: d,
      actorName: 'Joanna (Caregiver)',
      actorRole: 'caregiver',
      actionText: 'completed symptom check',
      contentPreview: `Result: ${vLabel}${session.symptomDisplayName ? ` (${session.symptomDisplayName})` : ''}`,
      iconType: 'stethoscope',
      triageSessionId: session.id,
      verdict: session.verdict,
      verdictLabel: vLabel,
      verdictColor: vColor
    });
  });

  // 3. FROM Message (where triageSessionId is null/undefined — general messages)
  messages.forEach(msg => {
    const isTriageMsg = !!(msg as any).triageSessionId || !!(msg as any).triage_session_id;
    if (isTriageMsg) {
      return; // Skip triage session messages; feed requires general messages
    }

    const d = parseTimestamp(msg.createdAt, referenceDate);
    const isNurse = msg.senderRole === 'nurse';
    const unread = isMessageUnread(msg, viewerUserId);

    items.push({
      id: `feed_msg_${msg.id}`,
      type: 'message',
      timestamp: msg.createdAt,
      dateObj: d,
      actorName: msg.senderName || (isNurse ? 'Sarah (Nurse)' : 'Family Member'),
      actorRole: isNurse ? 'nurse' : 'family',
      actorAvatar: isNurse ? 'https://images.unsplash.com/photo-1594824813566-78a01103c200?w=150&auto=format&fit=crop&q=80' : undefined,
      actionText: 'sent a message',
      contentPreview: truncateText(msg.content, 120),
      iconType: 'message',
      messageId: msg.id,
      senderId: msg.senderId,
      senderRole: msg.senderRole,
      isUnread: unread
    });
  });

  // 4. FROM WeeklySummary
  weeklySummaries.forEach(summary => {
    const d = parseTimestamp(summary.createdAt, referenceDate);
    const weekStartFormatted = summary.weekStart 
      ? new Date(summary.weekStart).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
      : 'recent week';

    items.push({
      id: `feed_summary_${summary.id}`,
      type: 'summary',
      timestamp: summary.createdAt,
      dateObj: d,
      actorName: 'CareConnect',
      actorRole: 'system',
      actionText: 'generated weekly summary',
      contentPreview: summary.contentPreview || `Week of ${weekStartFormatted} — ${summary.totalEntriesCount} entries, ${summary.nurseReviewsCount} nurse reviews`,
      iconType: 'summary',
      summaryId: summary.id,
      weekDateStr: weekStartFormatted,
      entriesCount: summary.totalEntriesCount,
      nurseReviewsCount: summary.nurseReviewsCount
    });
  });

  // 5. FROM FamilyMember (invitations)
  familyMembers.forEach((member, index) => {
    if (member.status === 'invited' || member.role === 'secondary') {
      // Create invitation event
      const d = new Date(referenceDate);
      d.setDate(d.getDate() - (index + 2)); // Spread out mock timestamps

      items.push({
        id: `feed_invite_${member.id}`,
        type: 'invitation',
        timestamp: d.toISOString(),
        dateObj: d,
        actorName: 'Joanna (Caregiver)',
        actorRole: 'caregiver',
        actionText: `invited ${member.name} to the care circle`,
        contentPreview: `Relationship: ${member.relationship || 'Family Member'}`,
        iconType: 'user_plus',
        memberId: member.id,
        memberName: member.name
      });
    }
  });

  // REQUIREMENT 1: Sort chronologically, newest first
  items.sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime());

  return items;
}

/**
 * Filter feed items by selected tab
 */
export function filterFeedItems(items: UnifiedFeedItem[], filter: FeedFilterType): UnifiedFeedItem[] {
  switch (filter) {
    case 'care_logs':
      return items.filter(i => i.type === 'care_log');
    case 'nurse_reviews':
      return items.filter(i => i.nurseReviewed === true || i.verdict !== undefined || i.actorRole === 'nurse');
    case 'messages':
      return items.filter(i => i.type === 'message');
    case 'summaries':
      return items.filter(i => i.type === 'summary');
    case 'all':
    default:
      return items;
  }
}

export interface DateGroupedFeed {
  dateHeader: string;
  items: UnifiedFeedItem[];
}

/**
 * Format a Date object into standard Date Header strings: "Today", "Yesterday", or "Monday, July 21"
 */
export function formatDateHeader(d: Date, referenceDate: Date = new Date()): string {
  if (!d || isNaN(d.getTime())) return 'Today';

  const refYear = referenceDate.getFullYear();
  const refMonth = referenceDate.getMonth();
  const refDay = referenceDate.getDate();

  const dYear = d.getFullYear();
  const dMonth = d.getMonth();
  const dDay = d.getDate();

  const todayZero = new Date(refYear, refMonth, refDay);
  const targetZero = new Date(dYear, dMonth, dDay);

  const diffDays = Math.round((todayZero.getTime() - targetZero.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return 'Today';
  } else if (diffDays === 1) {
    return 'Yesterday';
  } else {
    // Format: "Monday, July 21"
    return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  }
}

/**
 * Group feed items by same-day date headers
 */
export function groupFeedByDate(items: UnifiedFeedItem[], referenceDate: Date = new Date()): DateGroupedFeed[] {
  const map = new Map<string, UnifiedFeedItem[]>();

  items.forEach(item => {
    const header = formatDateHeader(item.dateObj, referenceDate);
    if (!map.has(header)) {
      map.set(header, []);
    }
    map.get(header)!.push(item);
  });

  const result: DateGroupedFeed[] = [];
  map.forEach((groupedItems, dateHeader) => {
    result.push({ dateHeader, items: groupedItems });
  });

  return result;
}
