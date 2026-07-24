export type Role = 'caregiver' | 'nurse' | 'partner_admin' | 'ops';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatarUrl?: string;
}

export type Verdict = 'MONITOR' | 'CALL_NURSE' | 'ER';

export interface TriageQuestionOption {
  value: string;
  text: string;
  next: string | null; // ID of the next question or null if leads to a rule/verdict
  verdict?: Verdict;
  triggeredRuleId?: string;
  explanationKey?: string;
}

export interface TriageQuestion {
  id: string;
  text: string;
  type: 'single_select' | 'multi_select' | 'vitals_input';
  options?: TriageQuestionOption[];
  helperText?: string;
}

export interface TriageTree {
  symptomCategoryId: string;
  displayName: string;
  version: string;
  clinicallyReviewedBy: string;
  reviewDate: string;
  entryQuestions: TriageQuestion[];
  verdictDefaultIfUnmatched: Verdict;
}

export interface TriageSession {
  id: string;
  familyId: string;
  caregiverId: string;
  symptomCategoryId: string;
  symptomDisplayName: string;
  answers: Record<string, string | string[]>;
  verdict: Verdict;
  triggeredRuleId: string;
  treeVersion: string;
  createdAt: string;
  loggedToCareLog: boolean;
}

export type CareLogType = 'medication' | 'mood' | 'symptom' | 'appointment' | 'routine' | 'activity' | 'hydration' | 'vitals' | 'note';

export type ChecklistTimeOfDay = 'morning' | 'afternoon' | 'evening';

export type ChecklistItemEntryType = CareLogType;

export interface CareChecklistItem {
  id: string;
  label: string;
  entry_type: ChecklistItemEntryType;
  auto_log_text: string;
  is_custom: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface CareChecklistTemplate {
  id: string;
  family_id: string;
  title: string;
  time_of_day: ChecklistTimeOfDay;
  time: string; // Default: 08:00, 13:00, 19:00
  sort_order: number;
  items: CareChecklistItem[];
}

export type ChecklistItemStatus = 'completed' | 'skipped';

export interface ChecklistItemCompletion {
  checklist_item_id: string;
  completed_at: string;
  status: ChecklistItemStatus;
  skip_reason?: string;
  log_entry_id?: string;
}

export interface CareChecklistCompletion {
  id: string;
  family_id: string;
  template_id: string;
  date: string; // YYYY-MM-DD
  completed_by_user_id: string;
  items_completed: ChecklistItemCompletion[];
}

export interface DailyCompletionRecord {
  date: string; // YYYY-MM-DD
  total_items: number;
  completed_items: number;
  skipped_items: number;
  completion_rate: number; // percentage 0-100
}

export type NoteVisibility = 'family_visible' | 'nurse_only';

export type NurseNoteCategory = 'observation' | 'follow_up' | 'education_needed' | 'family_dynamic';

export interface CareLogEntry {
  id: string;
  familyId: string;
  caregiverId: string;
  caregiverName: string;
  entryType: CareLogType;
  title: string;
  content: string;
  createdAt: string;
  acknowledgedByNurseId?: string;
  acknowledgedAt?: string;
  urgent?: boolean;
  nurseName?: string;
  nursePhoto?: string;
  assessmentIndicator?: 'looks_okay' | 'monitor_closely' | 'please_contact';
  nurseNote?: string;
  visibility?: NoteVisibility;
  nurse_note_type?: NurseNoteCategory | null;
  nurseNoteType?: NurseNoteCategory | null;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userId: string;
  userRole: Role;
  action: 'NURSE_NOTE_CREATED' | 'NURSE_NOTE_EDITED' | string;
  entityId: string;
  entityType: 'care_log_entry' | string;
  details?: Record<string, any>;
}

export type MessageType = 'text' | 'photo' | 'voice' | 'file';

export interface Message {
  id: string;
  familyId: string;
  senderId: string;
  senderName: string;
  senderRole: Role;
  content: string;
  createdAt: string;
  readAt?: string;
  type?: 'text' | 'photo' | 'voice' | 'file';
  mediaUrl?: string;
  fileName?: string;
  fileSize?: string;
  duration?: string | number;
  caption?: string;
  waveform?: number[];
  attachmentType?: 'photo' | 'file' | 'voice';
  attachmentUrl?: string;
  attachmentName?: string;
  voiceDuration?: number;
  triageVerdict?: 'MONITOR' | 'CALL_NURSE' | 'ER';
  triageExplanation?: string;
}

export type SmartConfidence = 'high' | 'medium' | 'low';

export interface SmartSuggestion {
  suggested_time: string; // HH:MM
  confidence: SmartConfidence;
  context_note?: string;
  data_points_count: number;
}

export interface MedicationDose {
  id: string;
  medicationId: string;
  medicationName: string;
  dose: string;
  scheduledTime: string; // "08:00"
  scheduledDate: string; // "2026-07-23"
  takenAt: string | null; // ISO timestamp when taken
  taken: boolean;
  status: 'upcoming' | 'due' | 'overdue' | 'taken' | 'missed';
  contextNote?: string;
}

export interface MedicationReminder {
  id: string;
  familyId: string;
  medName: string;
  dose: string;
  timeOfDay: string; // Scheduled time HH:MM
  status: 'upcoming' | 'due' | 'overdue' | 'done' | 'taken';
  loggedAt?: string;
  takenAt?: string | null;
  taken?: boolean;
  scheduledDate?: string;
  suggestedTime?: string; // HH:MM calculated from history
  confidence?: SmartConfidence;
  contextNote?: string;
  snoozedUntil?: string; // HH:MM or ISO string
  snoozedAt?: string;
  days?: string[];
  active?: boolean;
}

export interface FamilyMember {
  id: string;
  name: string;
  relationship: string;
  email: string;
  role: 'primary' | 'secondary';
  status: 'active' | 'invited';
}

export interface CareProfile {
  familyId: string;
  patientId: string;
  patientName: string;
  caregiverName?: string;
  patientAge: number;
  patientAvatarUrl?: string;
  patientPhotoUrl?: string;
  dateOfBirth?: string;
  gender?: string;
  weight?: string;
  bloodType?: string;
  chronicConditions: string[];
  allergies: string[];
  medications: { name: string; dose: string; frequency: string; prescribedBy?: string }[];
  activeMedications?: { name: string; dose: string; frequency: string; medicationName?: string; dosage?: string }[];
  medicalFiles?: { id: string; name: string; date: string; type: string; fileUrl?: string }[];
  patientDob?: string;
  emergencyContacts?: { name: string; relationship: string; phone: string }[];
  assignedAt?: string;
  createdAt?: string;
}

export interface NurseNotification {
  id: string;
  patientId: string;
  patientName: string;
  message: string;
  timestamp: string;
  read: boolean;
}

export interface PartnerAgency {
  id: string;
  legalName: string;
  versorgungsvertragRef: string;
  address: string;
  contactPerson: string;
  status: 'Applied' | 'Documents Under Review' | 'Contract Signed' | 'Active';
}

export interface FamilyNurseAssignment {
  id: string;
  familyId: string;
  familyName: string;
  nurseId: string;
  partnerAgencyId: string;
  assignedAt: string;
  status: 'active' | 'reassigned' | 'ended';
}

export interface Nurse {
  id: string;
  partnerAgencyId: string;
  name: string;
  licenseNumber: string;
  trainingStatus: 'not_started' | 'in_progress' | 'completed';
  active: boolean;
  email?: string;
  phone?: string;
  avatarUrl?: string;
}

export interface NurseRosterEntry {
  id: string;
  name: string;
  licenseNumber: string;
  licenseAuthority: string;
  trainingStatus: 'not_started' | 'in_progress' | 'completed';
  opsSpotChecked: boolean;
  active: boolean;
}

export interface ActivityFeedItem {
  id: string;
  nurseId?: string;
  nurseName: string;
  actionType: 'care_log_ack' | 'triage_response' | 'family_assigned' | 'message_sent';
  description: string;
  familyId?: string;
  familyName?: string;
  timestamp: string;
}

export interface NurseCapacityMetric {
  nurseId: string;
  nurseName: string;
  partnerAgencyId: string;
  agencyName?: string;
  familiesAssignedCount: number;
  pendingReviewsCount: number;
  avgResponseMinutesLast7Days: number;
  avgResponseFormatted: string;
  slaCompliancePercentage: number;
  statusDotColor: 'moss_green' | 'amber_alert' | 'signal_red';
}

export interface SLADailyPoint {
  date: string; // YYYY-MM-DD
  displayDate: string;
  compliancePercentage: number;
  totalResponses: number;
  compliantResponses: number;
}
