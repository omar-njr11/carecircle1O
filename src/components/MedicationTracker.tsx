import React, { useState, useEffect } from 'react';
import { Check as CheckIcon, Plus, X, Pill } from 'lucide-react';
import { MedicationReminder, MedicationDose, CareChecklistTemplate, CareChecklistCompletion } from '../types';
import { getTodayDateKey } from '../utils/checklistEngine';
import { syncReminderToChecklist } from '../utils/medicationSync';

interface MedicationTrackerProps {
  reminders: MedicationReminder[];
  careLogs?: any[];
  familyId: string;
  caregiverId: string;
  caregiverName: string;
  onUpdateReminders: (updated: MedicationReminder[]) => void;
  onTakeMedication?: (id: string) => void;
  templates?: CareChecklistTemplate[];
  completions?: CareChecklistCompletion[];
  onUpdateCompletions?: (newCompletions: CareChecklistCompletion[]) => void;
  lang?: 'en' | 'de';
}

function formatTime(timeStr: string | null | undefined): string {
  if (!timeStr) return '';
  if (timeStr.includes('AM') || timeStr.includes('PM')) {
    const match = timeStr.match(/\d{1,2}:\d{2}\s*(?:AM|PM)/i);
    if (match) return match[0];
  }
  if (timeStr.includes('T')) {
    try {
      const date = new Date(timeStr);
      if (!isNaN(date.getTime())) {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
    } catch (e) {}
  }
  return timeStr;
}

export default function MedicationTracker({
  reminders,
  familyId,
  caregiverId,
  caregiverName,
  onUpdateReminders,
  onTakeMedication,
  templates = [],
  completions = [],
  onUpdateCompletions,
  lang = 'en'
}: MedicationTrackerProps) {
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // New Medication Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [newMedName, setNewMedName] = useState('');
  const [newMedDose, setNewMedDose] = useState('');
  const [newMedTime, setNewMedTime] = useState('08:00');
  const [newMedNote, setNewMedNote] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2000);
  };

  const handleAddMedicationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMedName.trim() || !newMedDose.trim()) return;

    const newReminder: MedicationReminder = {
      id: `rem_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      familyId,
      medName: newMedName.trim(),
      dose: newMedDose.trim(),
      timeOfDay: newMedTime || '08:00',
      scheduledDate: new Date().toISOString().split('T')[0],
      status: 'upcoming',
      taken: false,
      takenAt: null,
      contextNote: newMedNote.trim() || undefined,
      active: true
    };

    onUpdateReminders([...reminders, newReminder]);

    setNewMedName('');
    setNewMedDose('');
    setNewMedTime('08:00');
    setNewMedNote('');
    setShowAddModal(false);

    triggerToast(lang === 'de' ? `${newMedName.trim()} hinzugefügt & zur Checkliste synchronisiert` : `${newMedName.trim()} added & synced to checklist`);
  };

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const todayStr = now.toISOString().split('T')[0];

  // Map reminders to MedicationDose objects
  const todayDoses: MedicationDose[] = reminders
    .filter(r => r.active !== false)
    .map(r => {
      const isTaken = Boolean(r.taken || r.status === 'done' || r.status === 'taken');
      
      let status: 'upcoming' | 'due' | 'overdue' | 'taken' | 'missed' = 'upcoming';
      if (isTaken) {
        status = 'taken';
      } else if (r.timeOfDay) {
        const [h, m] = r.timeOfDay.split(':').map(Number);
        if (!isNaN(h) && !isNaN(m)) {
          const medMinutes = h * 60 + m;
          const diffMinutes = currentMinutes - medMinutes;
          if (diffMinutes > 30) {
            status = 'overdue';
          } else if (diffMinutes >= -30 && diffMinutes <= 30) {
            status = 'due';
          } else {
            status = 'upcoming';
          }
        }
      }

      return {
        id: r.id,
        medicationId: r.id,
        medicationName: r.medName,
        dose: r.dose,
        scheduledTime: r.timeOfDay,
        scheduledDate: r.scheduledDate || todayStr,
        takenAt: isTaken ? (r.takenAt || r.loggedAt || '08:22 AM') : null,
        taken: isTaken,
        status,
        contextNote: r.contextNote
      };
    });

  // markDoseTaken — ONLY marks the specific dose as taken and syncs across app
  const markDoseTaken = (doseId: string) => {
    const target = todayDoses.find(d => d.id === doseId);
    if (!target) return;

    if (onTakeMedication) {
      onTakeMedication(doseId);
    } else {
      const nowIso = new Date().toISOString();
      const formattedNow = 'Today, ' + new Date().toLocaleTimeString(lang === 'de' ? 'de-DE' : 'en-US', { hour: '2-digit', minute: '2-digit' });

      // 1. Update local state / props — ONLY this specific dose changes!
      const updatedReminders = reminders.map(r => 
        r.id === doseId 
          ? { 
              ...r, 
              taken: true, 
              status: 'done' as const, 
              takenAt: nowIso, 
              loggedAt: formattedNow 
            }
          : r
      );
      onUpdateReminders(updatedReminders);

      // 2. Sync with checklist (bidirectional — match by medication name or ID)
      if (onUpdateCompletions && templates && completions) {
        const targetReminder = updatedReminders.find(r => r.id === doseId);
        if (targetReminder) {
          const newCompletions = syncReminderToChecklist(
            targetReminder,
            templates,
            completions,
            getTodayDateKey(),
            familyId,
            caregiverId
          );
          onUpdateCompletions(newCompletions);
        }
      }
    }

    // 3. Toast confirmation
    triggerToast(`${target.medicationName} marked as taken`);
  };

  // Preview tomorrow's schedule
  const tomorrowDoses = [
    { id: 'tom_1', scheduledTime: '08:15', medicationName: 'Donepezil', dose: '5mg', contextNote: 'Morning breakfast' },
    { id: 'tom_2', scheduledTime: '12:30', medicationName: 'Metformin', dose: '500mg', contextNote: 'Midday lunch' },
    { id: 'tom_3', scheduledTime: '17:00', medicationName: 'Ramipril', dose: '2.5mg', contextNote: 'Late afternoon' },
    { id: 'tom_4', scheduledTime: '19:00', medicationName: 'Amlodipine', dose: '5mg', contextNote: 'Evening dinner' }
  ];

  const takenCount = todayDoses.filter(d => d.taken).length;
  const totalCount = todayDoses.length;

  return (
    <div className="pb-28 font-sans text-left max-w-xl mx-auto relative">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-primary text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-lg border border-white/20 animate-bounce flex items-center gap-2">
          <CheckIcon size={14} className="text-secondary" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header */}
      <header className="px-1 pt-1 pb-3 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-primary tracking-tight">Medications</h1>
          <p className="text-sm font-medium text-primary-container">
            {takenCount} of {totalCount} taken today
          </p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="bg-primary hover:bg-primary/90 text-white font-bold text-xs px-3.5 py-2.5 rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95 transition-all"
        >
          <Plus size={16} strokeWidth={2.5} />
          <span>{lang === 'de' ? 'Medikament +' : 'Add Medication'}</span>
        </button>
      </header>

      {/* Today's Dose List */}
      <div className="px-4 space-y-3">
        {todayDoses.length === 0 ? (
          <div className="bg-white p-6 rounded-2xl text-center border border-outline-variant/15 text-xs text-primary-container">
            No medication doses scheduled for today.
          </div>
        ) : (
          todayDoses.map(dose => {
            const [h, m] = dose.scheduledTime.split(':').map(Number);
            const medMinutes = (h || 0) * 60 + (m || 0);
            const diffMinutes = currentMinutes - medMinutes;
            const overdueMinutes = Math.max(0, diffMinutes);
            const minutesUntilDue = Math.max(0, -diffMinutes);

            return (
              <div 
                key={dose.id} 
                className={`bg-white rounded-2xl border border-outline-variant/15 p-3 sm:p-4 shadow-xs flex items-center gap-2.5 sm:gap-4 transition-all ${
                  dose.taken ? 'opacity-60' : ''
                }`}
              >
                {/* Time column */}
                <div className="flex-shrink-0 w-11 sm:w-14 text-right">
                  <p className={`text-xs sm:text-sm font-semibold ${
                    dose.status === 'overdue' ? 'text-er-signal' :
                    dose.status === 'due' ? 'text-alert-amber-dark' :
                    dose.taken ? 'text-monitor-moss' : 'text-primary'
                  }`}>
                    {dose.scheduledTime}
                  </p>
                </div>

                {/* Divider */}
                <div className={`w-0.5 h-8 sm:h-10 rounded-full flex-shrink-0 ${
                  dose.taken ? 'bg-monitor-moss' :
                  dose.status === 'overdue' ? 'bg-er-signal' :
                  dose.status === 'due' ? 'bg-alert-amber-dark' : 'bg-light-sage'
                }`} />

                {/* Medication info */}
                <div className="flex-1 min-w-0">
                  <p className={`text-xs sm:text-sm font-semibold truncate ${
                    dose.taken ? 'line-through text-primary-container' : 'text-primary'
                  }`}>
                    {dose.medicationName} {dose.dose}
                  </p>
                  <p className="text-xs text-primary-container mt-0.5">
                    {dose.taken ? (
                      `Taken at ${formatTime(dose.takenAt)}`
                    ) : dose.status === 'overdue' ? (
                      `Overdue by ${overdueMinutes}m`
                    ) : dose.status === 'due' ? (
                      'Due now'
                    ) : (
                      `Due in ${minutesUntilDue}m`
                    )}
                  </p>
                </div>

                {/* Action */}
                {!dose.taken ? (
                  <button 
                    onClick={() => markDoseTaken(dose.id)}
                    className="bg-primary hover:bg-primary/90 text-white px-4 py-2 text-sm font-bold rounded-xl flex-shrink-0 active:scale-95 transition-all cursor-pointer shadow-xs"
                  >
                    Done
                  </button>
                ) : (
                  <div className="w-10 h-10 rounded-full bg-monitor-moss/20 flex items-center justify-center flex-shrink-0">
                    <CheckIcon className="w-5 h-5 text-monitor-moss" />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Tomorrow's preview */}
      <div className="px-4 mt-6">
        <h2 className="text-base font-bold text-primary mb-1">Tomorrow</h2>
        <p className="text-xs font-medium text-primary-container">
          {tomorrowDoses.length} doses scheduled
        </p>
        <div className="mt-2.5 space-y-2">
          {tomorrowDoses.map(dose => (
            <div key={dose.id} className="bg-white/80 rounded-xl border border-outline-variant/15 p-3 flex items-center justify-between text-xs">
              <div className="flex items-center gap-3">
                <span className="font-semibold text-primary-container w-12 text-right">{dose.scheduledTime}</span>
                <span className="font-medium text-primary">{dose.medicationName} {dose.dose}</span>
              </div>
              <span className="text-[11px] text-outline">{dose.contextNote}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Add New Medication Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white w-full max-w-md rounded-2xl p-5 shadow-xl space-y-4 font-sans relative">
            <div className="flex justify-between items-center border-b border-light-sage/20 pb-3">
              <div className="flex items-center gap-2 text-primary">
                <Pill size={18} className="text-primary-container" />
                <h3 className="font-bold text-base">
                  {lang === 'de' ? 'Neues Medikament hinzufügen' : 'Add New Medication'}
                </h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="w-8 h-8 rounded-full bg-surface-container-low hover:bg-surface-container-high text-primary flex items-center justify-center cursor-pointer transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleAddMedicationSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-primary mb-1">
                  {lang === 'de' ? 'Medikamentenname' : 'Medication Name'} *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Lisinopril, Donepezil"
                  value={newMedName}
                  onChange={(e) => setNewMedName(e.target.value)}
                  className="w-full bg-surface-container-low border border-light-sage/40 rounded-xl px-3 py-2 text-xs text-primary focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-primary mb-1">
                    {lang === 'de' ? 'Dosierung' : 'Dose'} *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., 5mg, 100mg"
                    value={newMedDose}
                    onChange={(e) => setNewMedDose(e.target.value)}
                    className="w-full bg-surface-container-low border border-light-sage/40 rounded-xl px-3 py-2 text-xs text-primary focus:outline-none focus:border-primary"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-primary mb-1">
                    {lang === 'de' ? 'Uhrzeit' : 'Scheduled Time'}
                  </label>
                  <input
                    type="time"
                    value={newMedTime}
                    onChange={(e) => setNewMedTime(e.target.value)}
                    className="w-full bg-surface-container-low border border-light-sage/40 rounded-xl px-3 py-2 text-xs text-primary focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-primary mb-1">
                  {lang === 'de' ? 'Hinweis (Optional)' : 'Instructions / Notes (Optional)'}
                </label>
                <input
                  type="text"
                  placeholder="e.g., Take with morning meal and water"
                  value={newMedNote}
                  onChange={(e) => setNewMedNote(e.target.value)}
                  className="w-full bg-surface-container-low border border-light-sage/40 rounded-xl px-3 py-2 text-xs text-primary focus:outline-none focus:border-primary"
                />
              </div>

              <p className="text-[11px] text-primary-container bg-surface-container-low p-2.5 rounded-xl border border-light-sage/20">
                ✨ {lang === 'de' 
                  ? 'Dieses Medikament wird automatisch zu allen relevanten Tages-Checklisten hinzugefügt.' 
                  : 'This medication will be automatically added to all relevant daily care checklists.'}
              </p>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-primary-container hover:bg-surface-container-low transition-colors cursor-pointer"
                >
                  {lang === 'de' ? 'Abbrechen' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary hover:bg-primary/90 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer transition-all active:scale-95"
                >
                  {lang === 'de' ? 'Speichern & Synchronisieren' : 'Save & Sync to Checklist'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

