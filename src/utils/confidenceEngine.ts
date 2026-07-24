import { AuditLogEntry, Role } from '../types';

export type FamilyConfidenceLevel = 'stable' | 'monitoring' | 'attention';

export interface FamilyStatus {
  family_id: string;
  confidence_level: FamilyConfidenceLevel;
  updated_at: string;
  updated_by_nurse_id: string;
  updated_by_nurse_name: string;
  note?: string;
}

export interface FamilyStatusHistoryEntry {
  id: string;
  family_id: string;
  confidence_level: FamilyConfidenceLevel;
  previous_level?: FamilyConfidenceLevel;
  updated_at: string;
  updated_by_nurse_id: string;
  updated_by_nurse_name: string;
  note?: string;
}

export interface StatusNotificationState {
  hasUnacknowledgedAttention: boolean;
  hasMonitoringDot: boolean;
  toastMessage?: string | null;
  lastChangedAt?: string;
}

export const CONFIDENCE_META: Record<FamilyConfidenceLevel, {
  label: string;
  shortLabel: string;
  description: string;
  bgHex: string; // Functional verdict colors ONLY
  textHex: string;
  badgeBgClass: string;
  badgeTextClass: string;
  iconSymbol: string;
}> = {
  stable: {
    label: 'Stable',
    shortLabel: 'Status: Stable',
    description: 'No immediate concerns',
    bgHex: '#3E6B44', // Moss Green
    textHex: '#FFFFFF',
    badgeBgClass: 'bg-monitor-moss',
    badgeTextClass: 'text-white',
    iconSymbol: '🟢'
  },
  monitoring: {
    label: 'Monitoring',
    shortLabel: 'Status: Monitoring',
    description: 'Keep watching this area',
    bgHex: '#A8650F', // Amber Alert
    textHex: '#FFFFFF',
    badgeBgClass: 'bg-alert-amber-dark',
    badgeTextClass: 'text-white',
    iconSymbol: '🟡'
  },
  attention: {
    label: 'Attention',
    shortLabel: 'Status: Attention',
    description: 'Please reach out if anything changes',
    bgHex: '#A5342A', // Signal Red
    textHex: '#FFFFFF',
    badgeBgClass: 'bg-er-signal',
    badgeTextClass: 'text-white',
    iconSymbol: '🔴'
  }
};

export const SCOPE_GUARDRAIL_TEXT = 
  "This is a care guidance signal, not a medical diagnosis. Always follow your doctor's advice.";

const STATUS_STORAGE_PREFIX = 'carecircle_family_status_';
const HISTORY_STORAGE_PREFIX = 'carecircle_family_history_';
const NOTIF_STORAGE_PREFIX = 'carecircle_family_notif_';

/**
 * Get default status for a family
 */
export function getDefaultFamilyStatus(familyId: string): FamilyStatus {
  return {
    family_id: familyId,
    confidence_level: 'stable',
    updated_at: new Date().toISOString(),
    updated_by_nurse_id: 'sarah_nurse',
    updated_by_nurse_name: 'Nurse Sarah Meyer',
    note: 'Initial default status'
  };
}

/**
 * Retrieve current family status from storage
 */
export function getFamilyStatus(familyId: string): FamilyStatus {
  try {
    const raw = localStorage.getItem(`${STATUS_STORAGE_PREFIX}${familyId}`);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    // Ignore error
  }
  return getDefaultFamilyStatus(familyId);
}

/**
 * Retrieve status history (last 10 changes)
 */
export function getFamilyStatusHistory(familyId: string): FamilyStatusHistoryEntry[] {
  try {
    const raw = localStorage.getItem(`${HISTORY_STORAGE_PREFIX}${familyId}`);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    // Ignore error
  }
  return [];
}

/**
 * Retrieve notification state for caregiver
 */
export function getStatusNotificationState(familyId: string): StatusNotificationState {
  try {
    const raw = localStorage.getItem(`${NOTIF_STORAGE_PREFIX}${familyId}`);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (e) {
    // Ignore error
  }
  return {
    hasUnacknowledgedAttention: false,
    hasMonitoringDot: false,
    toastMessage: null
  };
}

export interface UpdateFamilyStatusInput {
  familyId: string;
  nurseId: string;
  nurseRole: Role;
  nurseName: string;
  assignedNurseId: string; // Security check: must match nurseId
  newLevel: FamilyConfidenceLevel;
  note?: string;
}

export interface UpdateFamilyStatusResult {
  updatedStatus: FamilyStatus;
  history: FamilyStatusHistoryEntry[];
  auditLog: AuditLogEntry;
  notifState: StatusNotificationState;
}

/**
 * Update family status - AUTHORIZED FOR ASSIGNED NURSE ONLY
 */
export function updateFamilyStatus(input: UpdateFamilyStatusInput): UpdateFamilyStatusResult {
  const { familyId, nurseId, nurseRole, nurseName, assignedNurseId, newLevel, note } = input;

  // Authorization check: Only assigned nurse can update
  if (nurseRole !== 'nurse' || nurseId !== assignedNurseId) {
    throw new Error(`Unauthorized: Only assigned nurse (${assignedNurseId}) can update family status. Attempted by ${nurseId}`);
  }

  const current = getFamilyStatus(familyId);

  const nowIso = new Date().toISOString();
  const updatedStatus: FamilyStatus = {
    family_id: familyId,
    confidence_level: newLevel,
    updated_at: nowIso,
    updated_by_nurse_id: nurseId,
    updated_by_nurse_name: nurseName,
    note: note || undefined
  };

  // Save current status
  try {
    localStorage.setItem(`${STATUS_STORAGE_PREFIX}${familyId}`, JSON.stringify(updatedStatus));
  } catch (e) {}

  // Update history (keep last 10)
  const currentHistory = getFamilyStatusHistory(familyId);
  const newHistoryEntry: FamilyStatusHistoryEntry = {
    id: `stat_hist_${Date.now()}`,
    family_id: familyId,
    confidence_level: newLevel,
    previous_level: current.confidence_level,
    updated_at: nowIso,
    updated_by_nurse_id: nurseId,
    updated_by_nurse_name: nurseName,
    note: note || undefined
  };

  const updatedHistory = [newHistoryEntry, ...currentHistory].slice(0, 10);
  try {
    localStorage.setItem(`${HISTORY_STORAGE_PREFIX}${familyId}`, JSON.stringify(updatedHistory));
  } catch (e) {}

  // Audit Log Entry
  const auditLog: AuditLogEntry = {
    id: `audit_stat_${Date.now()}`,
    timestamp: nowIso,
    userId: nurseId,
    userRole: 'nurse',
    action: 'FAMILY_STATUS_UPDATED',
    entityId: familyId,
    entityType: 'family_status',
    details: {
      familyId,
      previousLevel: current.confidence_level,
      newLevel,
      nurseName,
      note
    }
  };

  // Notification triggers
  const notifState: StatusNotificationState = {
    hasUnacknowledgedAttention: newLevel === 'attention',
    hasMonitoringDot: newLevel === 'monitoring',
    toastMessage: newLevel === 'stable' ? 'Status updated to Stable' : null,
    lastChangedAt: nowIso
  };

  try {
    localStorage.setItem(`${NOTIF_STORAGE_PREFIX}${familyId}`, JSON.stringify(notifState));
  } catch (e) {}

  return {
    updatedStatus,
    history: updatedHistory,
    auditLog,
    notifState
  };
}

/**
 * Caregiver acknowledges the 'attention' banner notification
 */
export function acknowledgeAttentionNotification(familyId: string): StatusNotificationState {
  const current = getStatusNotificationState(familyId);
  const updated: StatusNotificationState = {
    ...current,
    hasUnacknowledgedAttention: false
  };
  try {
    localStorage.setItem(`${NOTIF_STORAGE_PREFIX}${familyId}`, JSON.stringify(updated));
  } catch (e) {}
  return updated;
}
