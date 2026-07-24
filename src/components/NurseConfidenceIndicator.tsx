import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  AlertTriangle, 
  Info, 
  CheckCircle, 
  Clock, 
  ChevronDown, 
  ChevronUp, 
  X, 
  Bell, 
  Check, 
  History,
  Activity,
  HeartHandshake
} from 'lucide-react';
import { 
  FamilyConfidenceLevel, 
  FamilyStatus, 
  FamilyStatusHistoryEntry, 
  CONFIDENCE_META, 
  SCOPE_GUARDRAIL_TEXT,
  getFamilyStatus,
  getFamilyStatusHistory,
  updateFamilyStatus,
  getStatusNotificationState,
  acknowledgeAttentionNotification,
  StatusNotificationState
} from '../utils/confidenceEngine';
import { AuditLogEntry, Role } from '../types';

function safeDateText(dateStr?: string, includeTime: boolean = false): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  if (includeTime) {
    return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  return d.toLocaleDateString();
}

// ==========================================
// 1. NURSE PORTAL SELECTOR & HISTORY
// ==========================================
interface NurseConfidenceSelectorProps {
  familyId?: string;
  assignedNurseId?: string;
  nurseId?: string;
  nurseName?: string;
  nurseRole?: Role;
  onStatusUpdated?: (status: FamilyStatus, auditLog: AuditLogEntry) => void;
}

export function NurseConfidenceSelector({
  familyId = 'fam_101',
  assignedNurseId = 'sarah_nurse',
  nurseId = 'sarah_nurse',
  nurseName = 'Nurse Sarah Meyer',
  nurseRole = 'nurse',
  onStatusUpdated
}: NurseConfidenceSelectorProps) {
  const [status, setStatus] = useState<FamilyStatus>(() => getFamilyStatus(familyId));
  const [history, setHistory] = useState<FamilyStatusHistoryEntry[]>(() => getFamilyStatusHistory(familyId));
  const [showHistory, setShowHistory] = useState(false);

  // Modal confirmation state
  const [pendingLevel, setPendingLevel] = useState<FamilyConfidenceLevel | null>(null);
  const [statusNote, setStatusNote] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setStatus(getFamilyStatus(familyId));
    setHistory(getFamilyStatusHistory(familyId));
  }, [familyId]);

  const handleSelectLevel = (level: FamilyConfidenceLevel) => {
    if (level === status.confidence_level) return;
    setPendingLevel(level);
    setStatusNote('');
    setErrorMsg(null);
  };

  const handleConfirmUpdate = () => {
    if (!pendingLevel) return;
    setIsUpdating(true);
    setErrorMsg(null);

    try {
      const result = updateFamilyStatus({
        familyId,
        nurseId,
        nurseRole,
        nurseName,
        assignedNurseId,
        newLevel: pendingLevel,
        note: statusNote.trim() || undefined
      });

      setStatus(result.updatedStatus);
      setHistory(result.history);
      setPendingLevel(null);
      setStatusNote('');

      if (onStatusUpdated) {
        onStatusUpdated(result.updatedStatus, result.auditLog);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update family status');
    } finally {
      setIsUpdating(false);
    }
  };

  const currentMeta = CONFIDENCE_META[status.confidence_level];

  return (
    <div className="bg-surface-container-lowest p-5 rounded-3xl border border-outline-variant/30 space-y-4 shadow-2xs text-left">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-outline-variant/20 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Activity size={18} className="text-primary" />
            <h3 className="font-sans text-base font-bold text-primary">
              Nurse Confidence Indicator
            </h3>
            <span className={`px-3 py-0.5 rounded-full text-xs font-bold ${currentMeta.badgeBgClass} ${currentMeta.badgeTextClass}`}>
              Current: {currentMeta.label}
            </span>
          </div>
          <p className="font-sans text-xs text-on-surface-variant mt-0.5">
            Set family status assessment to guide caregiver confidence
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowHistory(!showHistory)}
          className="font-sans text-xs text-primary font-semibold hover:underline flex items-center gap-1 self-start sm:self-center cursor-pointer"
        >
          <History size={14} />
          <span>{showHistory ? 'Hide History' : `History (${history.length})`}</span>
          {showHistory ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {/* Requirement 2: Segmented Control / Options (3 options, 56px min tap target height each) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {(['stable', 'monitoring', 'attention'] as FamilyConfidenceLevel[]).map((level) => {
          const meta = CONFIDENCE_META[level];
          const isSelected = status.confidence_level === level;

          return (
            <button
              key={level}
              type="button"
              onClick={() => handleSelectLevel(level)}
              className={`min-h-[56px] h-auto p-3.5 rounded-2xl border transition-all flex items-center gap-3 text-left cursor-pointer active:scale-[0.98] ${
                isSelected
                  ? `${meta.badgeBgClass} ${meta.badgeTextClass} border-transparent shadow-md ring-2 ring-offset-1 ring-primary/20`
                  : 'bg-surface border-outline-variant/30 hover:border-outline text-primary hover:bg-surface-container-low'
              }`}
            >
              <span className="text-xl shrink-0">{meta.iconSymbol}</span>
              <div className="space-y-0.5 min-w-0">
                <div className="font-sans text-xs font-bold leading-none flex items-center gap-1.5">
                  <span>{meta.label}</span>
                  {isSelected && <Check size={14} strokeWidth={3} className="shrink-0" />}
                </div>
                <div className={`font-sans text-[11px] leading-tight line-clamp-1 ${isSelected ? 'text-white/90' : 'text-on-surface-variant'}`}>
                  {meta.description}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Scope of practice micro-copy */}
      <p className="font-sans text-[11px] text-outline italic flex items-start gap-1">
        <Info size={12} className="shrink-0 mt-0.5" />
        <span>{SCOPE_GUARDRAIL_TEXT}</span>
      </p>

      {/* Confirmation Modal */}
      {pendingLevel && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-surface w-full max-w-md rounded-3xl border border-outline-variant/30 shadow-2xl p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150 text-left">
            
            <div className="flex items-center justify-between border-b border-outline-variant/20 pb-3">
              <h3 className="font-sans text-base font-bold text-primary flex items-center gap-2">
                <span>Confirm Status Update</span>
                <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${CONFIDENCE_META[pendingLevel].badgeBgClass} ${CONFIDENCE_META[pendingLevel].badgeTextClass}`}>
                  {CONFIDENCE_META[pendingLevel].label}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setPendingLevel(null)}
                className="text-outline hover:text-primary cursor-pointer p-1"
              >
                <X size={18} />
              </button>
            </div>

            <p className="font-sans text-xs text-on-surface-variant leading-relaxed">
              Are you sure you want to update this family's status to{' '}
              <strong className="text-primary">{CONFIDENCE_META[pendingLevel].label}</strong> (
              <em>"{CONFIDENCE_META[pendingLevel].description}"</em>)?
            </p>

            <div className="space-y-1">
              <label className="font-sans text-xs font-bold text-primary block">
                Clinical Rationale / Context (Optional)
              </label>
              <textarea
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="e.g. Family reported increased confusion in evening..."
                className="w-full bg-surface border border-outline-variant/40 rounded-xl p-2.5 font-sans text-xs text-primary focus:outline-none focus:ring-2 focus:ring-primary/30 h-20 resize-none"
              />
            </div>

            {errorMsg && (
              <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl font-medium">
                {errorMsg}
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingLevel(null)}
                className="flex-1 h-12 bg-surface-container hover:bg-surface-container-high font-sans text-xs font-bold text-primary rounded-2xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmUpdate}
                disabled={isUpdating}
                className="flex-1 h-12 bg-primary hover:bg-primary/90 font-sans text-xs font-bold text-white rounded-2xl shadow-md cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                <Check size={16} strokeWidth={2.5} />
                <span>Confirm Update</span>
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Collapsible History Section (last 10 changes) */}
      {showHistory && (
        <div className="bg-surface-container-low p-4 rounded-2xl border border-outline-variant/20 space-y-3 animate-fade-in">
          <h4 className="font-sans text-xs font-bold text-primary flex items-center gap-1.5 border-b border-outline-variant/15 pb-2">
            <History size={14} />
            <span>Status Assessment History (Last 10 Changes)</span>
          </h4>

          {history.length === 0 ? (
            <p className="font-sans text-xs text-outline italic py-2">No history logged yet.</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {history.map((entry) => {
                const meta = CONFIDENCE_META[entry.confidence_level];
                return (
                  <div key={entry.id} className="p-2.5 bg-surface rounded-xl border border-outline-variant/15 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.badgeBgClass} ${meta.badgeTextClass}`}>
                        {meta.label}
                      </span>
                      {entry.note && (
                        <span className="font-sans text-[11px] text-on-surface-variant truncate max-w-xs">
                          "{entry.note}"
                        </span>
                      )}
                    </div>
                    <div className="font-mono text-[10px] text-outline flex items-center gap-1 shrink-0">
                      <span>{entry.updated_by_nurse_name}</span>
                      <span>·</span>
                      <span>{safeDateText(entry.updated_at, true)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

    </div>
  );
}

// ==========================================
// 2. CAREGIVER APP HOME SCREEN STATUS PILL & SHEET
// ==========================================
interface CaregiverStatusPillProps {
  familyId?: string;
  nurseName?: string;
}

export function CaregiverStatusPill({
  familyId = 'fam_101',
  nurseName = 'Nurse Sarah Meyer'
}: CaregiverStatusPillProps) {
  const [status, setStatus] = useState<FamilyStatus>(() => getFamilyStatus(familyId));
  const [notifState, setNotifState] = useState<StatusNotificationState>(() => getStatusNotificationState(familyId));
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  useEffect(() => {
    setStatus(getFamilyStatus(familyId));
    setNotifState(getStatusNotificationState(familyId));

    const interval = setInterval(() => {
      setStatus(getFamilyStatus(familyId));
      setNotifState(getStatusNotificationState(familyId));
    }, 2000);
    return () => clearInterval(interval);
  }, [familyId]);

  const meta = CONFIDENCE_META[status.confidence_level];

  return (
    <>
      {/* Requirement 3A: Small status pill (32px height, rounded-full, padding 8px 16px) */}
      <div className="relative inline-block">
        <button
          type="button"
          onClick={() => setIsSheetOpen(true)}
          style={{ backgroundColor: meta.bgHex }}
          className="h-[32px] px-4 rounded-full text-white font-sans text-xs font-bold inline-flex items-center gap-2 shadow-xs hover:opacity-90 active:scale-95 transition-all cursor-pointer"
        >
          <span>{meta.shortLabel}</span>
          <Info size={13} className="opacity-80" />
        </button>

        {/* Subtle dot indicator on home screen for 'monitoring' */}
        {notifState.hasMonitoringDot && (
          <span className="absolute -top-1 -right-1 w-3 h-3 bg-alert-amber-dark border-2 border-white rounded-full animate-ping" />
        )}
      </div>

      {/* Bottom sheet / Modal */}
      {isSheetOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-surface w-full max-w-md rounded-t-3xl sm:rounded-3xl border border-outline-variant/30 shadow-2xl p-6 space-y-4 animate-in slide-in-from-bottom duration-200 text-left">
            
            <div className="flex items-center justify-between border-b border-outline-variant/20 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{meta.iconSymbol}</span>
                <div>
                  <h3 className="font-sans text-base font-bold text-primary">
                    Family Status: {meta.label}
                  </h3>
                  <p className="font-sans text-xs text-on-surface-variant">
                    {nurseName}'s clinical assessment
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsSheetOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-outline hover:text-primary transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Assessment Box */}
            <div 
              style={{ backgroundColor: `${meta.bgHex}15`, borderColor: `${meta.bgHex}40` }}
              className="p-4 rounded-2xl border space-y-1.5"
            >
              <div className="font-sans text-xs font-bold text-primary">
                Assessment Details
              </div>
              <p className="font-sans text-xs text-primary font-semibold leading-relaxed">
                "{meta.description}"
              </p>
              {status.note && (
                <p className="font-sans text-xs text-on-surface-variant italic pt-1 border-t border-outline-variant/15">
                  Nurse Note: "{status.note}"
                </p>
              )}
              <div className="font-mono text-[10px] text-outline pt-1 flex items-center gap-1">
                <Clock size={11} />
                <span>Last updated by {status.updated_by_nurse_name}: {safeDateText(status.updated_at)}</span>
              </div>
            </div>

            {/* Scope of Practice Micro-copy */}
            <div className="p-3 bg-surface-container-low rounded-2xl border border-outline-variant/15 text-[11px] text-outline italic leading-relaxed flex items-start gap-1.5">
              <Info size={14} className="text-primary shrink-0 mt-0.5" />
              <span>{SCOPE_GUARDRAIL_TEXT}</span>
            </div>

            <button
              type="button"
              onClick={() => setIsSheetOpen(false)}
              className="w-full h-12 bg-primary hover:bg-primary/90 text-white font-sans text-xs font-bold rounded-2xl shadow-sm cursor-pointer"
            >
              Got it
            </button>

          </div>
        </div>
      )}
    </>
  );
}

// ==========================================
// 3. PERSISTENT IN-APP BANNER FOR 'ATTENTION'
// ==========================================
interface AttentionBannerProps {
  familyId?: string;
  nurseName?: string;
}

export function AttentionBanner({
  familyId = 'fam_101',
  nurseName = 'Nurse Sarah Meyer'
}: AttentionBannerProps) {
  const [notifState, setNotifState] = useState<StatusNotificationState>(() => getStatusNotificationState(familyId));

  useEffect(() => {
    setNotifState(getStatusNotificationState(familyId));
    const interval = setInterval(() => {
      setNotifState(getStatusNotificationState(familyId));
    }, 2000);
    return () => clearInterval(interval);
  }, [familyId]);

  if (!notifState.hasUnacknowledgedAttention) {
    return null;
  }

  const handleAcknowledge = () => {
    const updated = acknowledgeAttentionNotification(familyId);
    setNotifState(updated);
  };

  return (
    <div className="bg-er-signal text-white p-3.5 px-4 rounded-2xl shadow-lg border border-red-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-slide-in text-left">
      <div className="flex items-center gap-2.5">
        <Bell size={18} className="shrink-0 text-white animate-bounce" />
        <div className="space-y-0.5">
          <p className="font-sans text-xs font-bold leading-tight">
            Nurse {nurseName} has updated your family's status to Attention.
          </p>
          <p className="font-sans text-[11px] text-white/90">
            Please check the app for notes or reach out if anything changes.
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={handleAcknowledge}
        className="bg-white text-er-signal hover:bg-red-50 font-sans text-xs font-extrabold px-4 py-2 rounded-xl shrink-0 shadow-xs active:scale-95 transition-all cursor-pointer self-end sm:self-center"
      >
        Acknowledged
      </button>
    </div>
  );
}

// ==========================================
// 4. PROFESSIONAL PROFILE CARD STATUS BADGE
// ==========================================
interface CaregiverProfileStatusBadgeProps {
  familyId?: string;
  nurseName?: string;
}

export function CaregiverProfileStatusBadge({
  familyId = 'fam_101',
  nurseName = 'Nurse Sarah Meyer'
}: CaregiverProfileStatusBadgeProps) {
  const [status, setStatus] = useState<FamilyStatus>(() => getFamilyStatus(familyId));

  useEffect(() => {
    setStatus(getFamilyStatus(familyId));
    const interval = setInterval(() => {
      setStatus(getFamilyStatus(familyId));
    }, 2000); // Real-time poll for nurse status updates
    return () => clearInterval(interval);
  }, [familyId]);

  const meta = CONFIDENCE_META[status.confidence_level];

  return (
    <div className="bg-surface-container-lowest p-4 rounded-2xl border border-outline-variant/20 space-y-2 text-left shadow-2xs">
      <div className="flex items-center justify-between gap-2">
        <span className="font-sans text-xs text-primary-container font-semibold">
          Family Care Status
        </span>
        <span 
          style={{ backgroundColor: meta.bgHex }}
          className="px-3 py-1 rounded-full text-white text-xs font-bold flex items-center gap-1 shadow-2xs"
        >
          <span>{meta.iconSymbol}</span>
          <span>{meta.label}</span>
        </span>
      </div>

      <p className="font-sans text-xs font-extrabold text-primary">
        {nurseName} considers your family's status: <span style={{ color: meta.bgHex }}>{meta.label}</span>
      </p>

      <p className="font-sans text-[11px] text-on-surface-variant">
        "{meta.description}"
      </p>

      <div className="font-mono text-[10px] text-outline pt-1 flex items-center gap-1">
        <Clock size={11} />
        <span>Last updated: {safeDateText(status.updated_at)}</span>
      </div>

      {/* Scope micro-copy */}
      <p className="font-sans text-[10px] text-outline italic pt-1 border-t border-outline-variant/15">
        {SCOPE_GUARDRAIL_TEXT}
      </p>
    </div>
  );
}

// ==========================================
// 5. CARE LOG STATUS HEADER BAR
// ==========================================
interface CareLogStatusHeaderProps {
  familyId?: string;
  nurseName?: string;
}

export function CareLogStatusHeader({
  familyId = 'fam_101',
  nurseName = 'Nurse Sarah Meyer'
}: CareLogStatusHeaderProps) {
  const [status, setStatus] = useState<FamilyStatus>(() => getFamilyStatus(familyId));

  useEffect(() => {
    // Updates when care log loads
    setStatus(getFamilyStatus(familyId));
  }, [familyId]);

  const meta = CONFIDENCE_META[status.confidence_level];

  return (
    <div className="bg-surface-container-lowest px-4 py-2.5 rounded-2xl border border-outline-variant/25 flex items-center justify-between gap-3 text-xs shadow-2xs">
      <div className="flex items-center gap-2 text-left">
        <HeartHandshake size={16} className="text-primary shrink-0" />
        <span className="font-sans font-bold text-primary">
          Current Care Status:
        </span>
        <span 
          style={{ backgroundColor: meta.bgHex }}
          className="px-2.5 py-0.5 rounded-full text-white font-bold text-[11px]"
        >
          {meta.label}
        </span>
      </div>

      <span className="font-sans text-[10px] text-outline hidden sm:inline italic">
        Guidance signal · {status.updated_by_nurse_name}
      </span>
    </div>
  );
}
