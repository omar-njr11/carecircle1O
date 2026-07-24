import React, { useState, useRef } from 'react';
import { motion } from 'motion/react';
import { listContainer, listItem } from '../lib/motion';
import { 
  CheckCircle2, 
  Circle, 
  Clock, 
  Plus, 
  X, 
  GripVertical, 
  Trash2, 
  Check, 
  ChevronUp, 
  ChevronDown, 
  Settings2, 
  Pill, 
  Droplets, 
  Activity, 
  HeartPulse, 
  FileText, 
  ArrowRight,
  Eye,
  EyeOff,
  AlertCircle,
  MoreVertical,
  RotateCcw
} from 'lucide-react';
import { 
  CareChecklistTemplate, 
  CareChecklistItem, 
  CareChecklistCompletion, 
  CareLogEntry, 
  ChecklistItemEntryType,
  ChecklistItemCompletion,
  MedicationReminder
} from '../types';
import { 
  completeChecklistItem, 
  skipChecklistItem, 
  uncheckChecklistItem, 
  calculateDailyCompletion, 
  addCustomChecklistItem, 
  reorderChecklistItems, 
  toggleChecklistItemActive, 
  updateTemplateTime, 
  getTodayDateKey 
} from '../utils/checklistEngine';
import { syncChecklistToReminders, syncReminderToChecklist } from '../utils/medicationSync';
import { createDefaultChecklistTemplates } from '../data/defaultChecklists';

interface DailyCareChecklistProps {
  familyId: string;
  caregiverId: string;
  caregiverName: string;
  templates: CareChecklistTemplate[];
  onUpdateTemplates: (newTemplates: CareChecklistTemplate[]) => void;
  completions: CareChecklistCompletion[];
  onUpdateCompletions: (newCompletions: CareChecklistCompletion[]) => void;
  onAddCareLogEntry: (entry: CareLogEntry) => void;
  onRemoveCareLogEntry?: (logId: string) => void;
  onNavigateToCareLog?: () => void;
  reminders?: MedicationReminder[];
  onUpdateReminders?: (reminders: MedicationReminder[]) => void;
  lang?: 'en' | 'de';
}

export default function DailyCareChecklist({
  familyId,
  caregiverId,
  caregiverName,
  templates,
  onUpdateTemplates,
  completions,
  onUpdateCompletions,
  onAddCareLogEntry,
  onRemoveCareLogEntry,
  onNavigateToCareLog,
  reminders,
  onUpdateReminders,
  lang = 'en'
}: DailyCareChecklistProps) {
  const [dateKey, setDateKey] = useState<string>(getTodayDateKey());
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Uncheck Confirmation Modal State
  const [uncheckConfirm, setUncheckConfirm] = useState<{
    templateId: string;
    item: CareChecklistItem;
    completionItem: ChecklistItemCompletion;
  } | null>(null);

  // Skip Modal State
  const [skippingItem, setSkippingItem] = useState<{ item: CareChecklistItem; templateId: string } | null>(null);
  const [skipReason, setSkipReason] = useState<string>('');

  // Long-Press Edit Menu Modal State
  const [editMenuItem, setEditMenuItem] = useState<{ templateId: string; item: CareChecklistItem } | null>(null);

  // Custom Item Creation Form State
  const [addingToTemplateId, setAddingToTemplateId] = useState<string | null>(null);
  const [newItemLabel, setNewItemLabel] = useState<string>('');
  const [newItemType, setNewItemType] = useState<ChecklistItemEntryType>('activity');
  const [newItemAutoLog, setNewItemAutoLog] = useState<string>('');
  const [customItemError, setCustomItemError] = useState<string | null>(null);

  // Custom Time Edit State
  const [editingTimeTemplateId, setEditingTimeTemplateId] = useState<string | null>(null);
  const [newTimeInput, setNewTimeInput] = useState<string>('08:00');

  // Long-press timer ref
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Helper: Trigger haptic feedback
  const triggerHaptic = () => {
    if (typeof window !== 'undefined' && window.navigator && window.navigator.vibrate) {
      try {
        window.navigator.vibrate(10);
      } catch (e) {
        // Safe fallback
      }
    }
  };

  // Helper: Trigger floating toast (1.5s)
  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 1500);
  };

  // Format header date (e.g., "Monday, July 21" or German equivalent)
  const formattedHeaderDate = new Date().toLocaleDateString(
    lang === 'de' ? 'de-DE' : 'en-US',
    { weekday: 'long', month: 'long', day: 'numeric' }
  );

  // Calculate daily stats
  const stats = calculateDailyCompletion(templates, completions, dateKey);

  // Helper: Get item completion record for current date
  const getItemCompletionStatus = (templateId: string, itemId: string): ChecklistItemCompletion | null => {
    const tplComp = completions.find(
      c => c.template_id === templateId && c.date === dateKey && c.family_id === familyId
    );
    if (!tplComp) return null;
    return tplComp.items_completed.find(i => i.checklist_item_id === itemId) || null;
  };

  // Handle Checkbox Tap
  const handleItemClick = (template: CareChecklistTemplate, item: CareChecklistItem) => {
    triggerHaptic();
    const currentStatus = getItemCompletionStatus(template.id, item.id);

    if (currentStatus) {
      // Unchecking requires confirmation modal
      setUncheckConfirm({
        templateId: template.id,
        item,
        completionItem: currentStatus
      });
    } else {
      // Check & Auto-Log instantly
      const { newLogEntry, updatedCompletions } = completeChecklistItem(
        item,
        template.id,
        familyId,
        caregiverId,
        caregiverName,
        completions,
        dateKey
      );

      let finalCompletions = updatedCompletions;

      // Bidirectional sync: mark corresponding medication as taken in Medication Tracker AND all checklists
      if (reminders && onUpdateReminders && item.entry_type === 'medication') {
        const updatedReminders = syncChecklistToReminders(item, reminders);
        onUpdateReminders(updatedReminders);

        const targetReminder = updatedReminders.find(r => {
          const itemLabelLower = item.label.toLowerCase();
          const medNameLower = r.medName.toLowerCase();
          return medNameLower.length >= 3 && (itemLabelLower.includes(medNameLower) || medNameLower.includes(itemLabelLower));
        });

        if (targetReminder) {
          finalCompletions = syncReminderToChecklist(
            targetReminder,
            templates,
            updatedCompletions,
            dateKey,
            familyId,
            caregiverId
          );
        }
      }

      onUpdateCompletions(finalCompletions);

      // Requirement: ONLY keep medication logs in care log (small box). Non-important routine tasks are kept off care log and nurse review
      if (item.entry_type === 'medication' || newLogEntry.entryType === 'medication') {
        onAddCareLogEntry(newLogEntry);
        triggerToast(lang === 'de' ? 'Medikation im Pfagetagebuch erfasst' : 'Medication logged to Care Log');
      } else {
        triggerToast(lang === 'de' ? 'Aufgabe erledigt' : 'Task completed');
      }
    }
  };

  // Confirm Uncheck action (removes log entry)
  const handleConfirmUncheck = () => {
    if (!uncheckConfirm) return;
    const { templateId, item, completionItem } = uncheckConfirm;

    // Remove log entry from care logs if handler provided
    if (completionItem.log_entry_id && onRemoveCareLogEntry) {
      onRemoveCareLogEntry(completionItem.log_entry_id);
    }

    // Sync with Medication Tracker if unchecking a medication item
    if (reminders && onUpdateReminders && item.entry_type === 'medication') {
      const itemLabelLower = item.label.toLowerCase();
      const updatedReminders = reminders.map(r => {
        const medNameLower = r.medName.toLowerCase();
        if (medNameLower.length >= 3 && (itemLabelLower.includes(medNameLower) || medNameLower.includes(itemLabelLower))) {
          return {
            ...r,
            status: 'upcoming' as const,
            taken: false,
            takenAt: null
          };
        }
        return r;
      });
      onUpdateReminders(updatedReminders);
    }

    // Remove completion record
    const updated = uncheckChecklistItem(item.id, templateId, familyId, completions, dateKey);
    onUpdateCompletions(updated);

    setUncheckConfirm(null);
    triggerToast(lang === 'de' ? 'Eintrag im Tagebuch entfernt' : 'Log entry removed');
  };

  // Reset Checklist Action
  const handleResetChecklist = () => {
    onUpdateCompletions([]);
    if (reminders && onUpdateReminders) {
      const resetReminders = reminders.map(r => ({
        ...r,
        status: 'upcoming' as const,
        taken: false,
        takenAt: null
      }));
      onUpdateReminders(resetReminders);
    }
    triggerToast(lang === 'de' ? 'Checkliste zurückgesetzt' : 'Checklist reset — all tasks undone');
  };

  // Long-press event handlers for 500ms edit menu
  const handleTouchStart = (templateId: string, item: CareChecklistItem) => {
    longPressTimerRef.current = setTimeout(() => {
      triggerHaptic();
      setEditMenuItem({ templateId, item });
    }, 500);
  };

  const handleTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  // Confirm Skip Action
  const handleConfirmSkip = () => {
    if (!skippingItem) return;
    const { item, templateId } = skippingItem;
    
    const { newLogEntry, updatedCompletions } = skipChecklistItem(
      item,
      skipReason,
      templateId,
      familyId,
      caregiverId,
      caregiverName,
      completions,
      dateKey
    );

    onUpdateCompletions(updatedCompletions);
    if (item.entry_type === 'medication' || newLogEntry.entryType === 'medication') {
      onAddCareLogEntry(newLogEntry);
    }
    setSkippingItem(null);
    setSkipReason('');
    triggerToast(lang === 'de' ? 'Übersprungen vermerkt' : 'Skipped recorded');
  };

  // Add Custom Item Submit
  const handleAddCustomItem = (templateId: string) => {
    setCustomItemError(null);
    if (!newItemLabel.trim()) {
      setCustomItemError(lang === 'de' ? 'Bitte Bezeichnung eingeben' : 'Please enter a label');
      return;
    }

    const targetTemplate = templates.find(t => t.id === templateId);
    if (!targetTemplate) return;

    try {
      const updatedTemplate = addCustomChecklistItem(
        targetTemplate,
        newItemLabel,
        newItemType,
        newItemAutoLog.trim() || newItemLabel.trim()
      );

      const newTemplates = templates.map(t => t.id === templateId ? updatedTemplate : t);
      onUpdateTemplates(newTemplates);

      // Automatically sync new medication to Medication Tracker as well
      if (newItemType === 'medication' && reminders && onUpdateReminders) {
        const newReminder: MedicationReminder = {
          id: `rem_custom_${Date.now()}`,
          familyId,
          medName: newItemLabel.trim(),
          dose: 'Standard dose',
          timeOfDay: targetTemplate.time || '08:00',
          scheduledDate: dateKey,
          status: 'upcoming',
          taken: false,
          takenAt: null,
          active: true
        };
        onUpdateReminders([...reminders, newReminder]);
      }

      setAddingToTemplateId(null);
      setNewItemLabel('');
      setNewItemAutoLog('');
      triggerToast(lang === 'de' ? 'Eigene Aufgabe hinzugefügt' : 'Custom task added');
    } catch (err: any) {
      setCustomItemError(err.message || 'Error adding custom item');
    }
  };

  // Delete custom item
  const handleDeleteCustomItem = (templateId: string, itemId: string) => {
    const targetTemplate = templates.find(t => t.id === templateId);
    if (!targetTemplate) return;

    const updatedTemplate = {
      ...targetTemplate,
      items: targetTemplate.items.filter(i => i.id !== itemId)
    };
    const newTemplates = templates.map(t => t.id === templateId ? updatedTemplate : t);
    onUpdateTemplates(newTemplates);
    setEditMenuItem(null);
    triggerToast(lang === 'de' ? 'Aufgabe gelöscht' : 'Task deleted');
  };

  // Reorder Item
  const handleMoveItem = (templateId: string, itemId: string, direction: 'up' | 'down') => {
    const targetTemplate = templates.find(t => t.id === templateId);
    if (!targetTemplate) return;

    const index = targetTemplate.items.findIndex(i => i.id === itemId);
    if (index < 0) return;

    const toIndex = direction === 'up' ? index - 1 : index + 1;
    const updatedTemplate = reorderChecklistItems(targetTemplate, index, toIndex);
    const newTemplates = templates.map(t => t.id === templateId ? updatedTemplate : t);
    onUpdateTemplates(newTemplates);
  };

  // Toggle Active/Inactive Item
  const handleToggleActive = (templateId: string, itemId: string) => {
    const targetTemplate = templates.find(t => t.id === templateId);
    if (!targetTemplate) return;

    const updatedTemplate = toggleChecklistItemActive(targetTemplate, itemId);
    const newTemplates = templates.map(t => t.id === templateId ? updatedTemplate : t);
    onUpdateTemplates(newTemplates);
  };

  // Save Block Custom Time
  const handleSaveBlockTime = (templateId: string) => {
    const targetTemplate = templates.find(t => t.id === templateId);
    if (!targetTemplate) return;

    const updatedTemplate = updateTemplateTime(targetTemplate, newTimeInput);
    const newTemplates = templates.map(t => t.id === templateId ? updatedTemplate : t);
    onUpdateTemplates(newTemplates);
    setEditingTimeTemplateId(null);
  };

  // Restore Default Templates
  const handleRestoreDefaults = () => {
    const defaults = createDefaultChecklistTemplates(familyId);
    onUpdateTemplates(defaults);
    triggerToast(lang === 'de' ? 'Standard-Checkliste geladen' : 'Default checklist restored');
  };

  // Calculate SVG Circle Stroke Offset
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = ringCircumference - (ringCircumference * stats.completion_rate) / 100;

  // Check if all templates are empty or disabled
  const totalConfiguredItems = templates.reduce((acc, t) => acc + t.items.length, 0);

  return (
    <div className="space-y-[24px] text-left relative bg-surface-container-low min-h-screen pb-12 antialiased">

      {/* Floating Deep Teal Toast Notification (1.5s) */}
      {toastMessage && (
        <div className="fixed top-6 left-1/2 transform -translate-x-1/2 z-50 bg-primary text-white px-5 py-3 rounded-2xl shadow-xl flex items-center gap-3 animate-bounce border border-primary-container/30">
          <div className="w-6 h-6 rounded-full bg-secondary text-primary flex items-center justify-center font-bold">
            <Check size={14} strokeWidth={3} />
          </div>
          <span className="font-sans text-sm font-bold tracking-tight">{toastMessage}</span>
        </div>
      )}

      {/* 1. Top Section: Date in Poppins Bold */}
      <div className="pt-2 flex items-center justify-between gap-3 sm:gap-4">
        <div>
          <h2 className="font-sans font-bold text-[22px] sm:text-[28px] text-primary leading-tight tracking-tight">
            {formattedHeaderDate}
          </h2>
          <p className="font-sans text-[11px] sm:text-xs font-medium text-outline mt-0.5 sm:mt-1">
            {lang === 'de' ? 'Ihre täglichen Pfageroutinen auf einen Blick' : 'Your daily care routines at a glance'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleResetChecklist}
          className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 bg-white hover:bg-light-sage/20 text-primary rounded-xl text-[11px] sm:text-xs font-semibold transition-all cursor-pointer border border-light-sage/50 shadow-xs flex-shrink-0"
        >
          <RotateCcw size={13} className="text-alert-amber-dark sm:w-3.5 sm:h-3.5" />
          <span>{lang === 'de' ? 'Zurücksetzen' : 'Reset Checklist'}</span>
        </button>
      </div>

      {/* 2. Below: Overall Completion Ring — Circular Progress Indicator in Amber #E0B16E */}
      <div className="bg-light-sage/20 border border-light-sage/40 rounded-[20px] sm:rounded-[24px] p-4 sm:p-6 shadow-xs flex items-center justify-between gap-3 sm:gap-4">
        <div className="space-y-1 max-w-[180px] sm:max-w-[200px]">
          <span className="font-sans text-[10px] sm:text-xs font-bold uppercase tracking-wider text-primary-container block">
            {lang === 'de' ? 'Tagesfortschritt' : 'Daily Progress'}
          </span>
          <h3 className="font-sans font-semibold text-base sm:text-lg text-primary leading-snug">
            {stats.completed_items} {lang === 'de' ? 'von' : 'of'} {stats.total_items} {lang === 'de' ? 'Aufgaben erledigt' : 'tasks completed'}
          </h3>
          {stats.skipped_items > 0 && (
            <p className="font-sans text-[11px] sm:text-xs font-semibold text-alert-amber-dark flex items-center gap-1 mt-0.5 sm:mt-1">
              <AlertCircle size={13} />
              {stats.skipped_items} {lang === 'de' ? 'übersprungen' : 'skipped today'}
            </p>
          )}
        </div>

        {/* Circular Ring SVG in Amber #E0B16E */}
        <div className="relative w-20 h-20 sm:w-28 sm:h-28 flex items-center justify-center flex-shrink-0">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
            {/* Background Ring */}
            <circle
              cx="50"
              cy="50"
              r={ringRadius}
              className="stroke-secondary/25"
              strokeWidth="9"
              fill="transparent"
            />
            {/* Progress Arc */}
            <circle
              cx="50"
              cy="50"
              r={ringRadius}
              className="stroke-secondary transition-all duration-700 ease-out"
              strokeWidth="9"
              strokeDasharray={ringCircumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              fill="transparent"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="font-sans font-bold text-[18px] sm:text-[24px] text-primary leading-none">
              {stats.completion_rate}%
            </span>
          </div>
        </div>
      </div>

      {/* Empty State Banner if no templates/items configured */}
      {totalConfiguredItems === 0 ? (
        <div className="bg-light-sage/20 border border-light-sage/40 rounded-[24px] p-8 text-center space-y-4">
          <p className="font-sans text-sm font-medium text-primary leading-relaxed max-w-sm mx-auto">
            {lang === 'de'
              ? 'Ihre tägliche Checkliste hilft Ihnen den Überblick zu behalten. Wir haben Standardaufgaben für Sie zusammengestellt.'
              : "Your daily checklist helps you stay on track. We've added common tasks — customize them to fit your routine."}
          </p>
          <button
            onClick={handleRestoreDefaults}
            className="w-full min-h-[56px] bg-primary hover:bg-primary/90 text-white font-sans font-bold text-base rounded-2xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-98"
          >
            <RotateCcw size={18} />
            {lang === 'de' ? 'Standard-Checkliste verwenden' : 'Use default checklist'}
          </button>
        </div>
      ) : (
        /* 3. Body: Three time-block cards, stacked vertically, 24px apart */
        <div className="space-y-[24px]">
          {templates.map((template) => {
            const activeItems = template.items.filter(i => i.is_active);

            return (
              <div 
                key={template.id}
                className="bg-light-sage/20 border border-light-sage/40 rounded-[20px] sm:rounded-[24px] p-4 sm:p-6 shadow-xs space-y-3 sm:space-y-4 text-left transition-all"
              >
                {/* Time-block Card Header: Time + block name in Poppins SemiBold */}
                <div className="flex items-center justify-between pb-2.5 sm:pb-3 border-b border-primary-container/25">
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <Clock size={18} className="text-primary sm:w-5 sm:h-5" />
                    <div>
                      <h3 className="font-sans font-semibold text-base sm:text-[22px] text-primary tracking-tight">
                        {template.time} • {template.title}
                      </h3>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setEditingTimeTemplateId(template.id);
                      setNewTimeInput(template.time);
                    }}
                    className="p-1.5 sm:p-2 rounded-xl text-primary-container hover:text-primary hover:bg-primary/5 transition-colors cursor-pointer"
                    title={lang === 'de' ? 'Uhrzeit bearbeiten' : 'Edit block time'}
                  >
                    <Settings2 size={16} className="sm:w-[18px] sm:h-[18px]" />
                  </button>
                </div>

                {/* Edit Time Form inline */}
                {editingTimeTemplateId === template.id && (
                  <div className="bg-surface-container-low p-4 rounded-2xl border border-primary-container/30 space-y-3">
                    <label className="block text-xs font-bold text-primary">
                      {lang === 'de' ? 'Uhrzeit anpassen:' : 'Set Custom Time:'}
                    </label>
                    <div className="flex items-center gap-3">
                      <input 
                        type="time" 
                        value={newTimeInput}
                        onChange={(e) => setNewTimeInput(e.target.value)}
                        className="min-h-[44px] px-3 py-2 bg-white border border-primary-container/40 rounded-xl font-mono text-sm font-bold text-primary"
                      />
                      <button
                        onClick={() => handleSaveBlockTime(template.id)}
                        className="min-h-[44px] px-4 py-2 bg-primary text-white rounded-xl font-sans text-xs font-bold cursor-pointer"
                      >
                        {lang === 'de' ? 'Speichern' : 'Save'}
                      </button>
                      <button
                        onClick={() => setEditingTimeTemplateId(null)}
                        className="min-h-[44px] px-3 py-2 bg-white text-primary rounded-xl font-sans text-xs font-bold border border-primary-container/30 cursor-pointer"
                      >
                        {lang === 'de' ? 'Abbrechen' : 'Cancel'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Items List Rows (min 56px height each) */}
                <motion.div variants={listContainer} initial="initial" animate="animate" className="space-y-2">
                  {activeItems.length === 0 ? (
                    <p className="text-xs text-outline italic py-2">
                      {lang === 'de' ? 'Keine Aufgaben für diesen Zeitraum.' : 'No active items for this time block.'}
                    </p>
                  ) : (
                    activeItems.map((item) => {
                      const statusRecord = getItemCompletionStatus(template.id, item.id);
                      const isDone = statusRecord?.status === 'completed';
                      const isSkipped = statusRecord?.status === 'skipped';

                      // Format completion time (e.g. "Logged at 08:42 AM")
                      const formattedLoggedTime = (() => {
                        if (!statusRecord?.completed_at) return '';
                        const d = new Date(statusRecord.completed_at);
                        if (!isNaN(d.getTime())) {
                          return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
                        }
                        return statusRecord.completed_at;
                      })();

                      return (
                        <motion.div
                          key={item.id}
                          variants={listItem}
                          onTouchStart={() => handleTouchStart(template.id, item)}
                          onTouchEnd={handleTouchEnd}
                          onMouseDown={() => handleTouchStart(template.id, item)}
                          onMouseUp={handleTouchEnd}
                          className={`w-full min-h-[48px] sm:min-h-[56px] px-3 sm:px-4 py-2.5 sm:py-3 rounded-2xl flex items-center justify-between transition-all border ${
                            isDone 
                              ? 'bg-white/90 border-primary/30 shadow-2xs' 
                              : isSkipped
                              ? 'bg-secondary/15 border-secondary/40'
                              : 'bg-white/80 border-primary-container/25 hover:border-primary-container/50'
                          }`}
                        >
                          {/* Left: Checkbox & Label */}
                          <div 
                            onClick={() => handleItemClick(template, item)}
                            className="flex items-center gap-2.5 sm:gap-3.5 flex-1 min-w-0 cursor-pointer select-none"
                          >
                            {/* Checkbox Icon */}
                            {isDone ? (
                              <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-primary text-white flex items-center justify-center flex-shrink-0 shadow-xs">
                                <Check size={14} className="sm:w-4 sm:h-4" strokeWidth={3} />
                              </div>
                            ) : isSkipped ? (
                              <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-secondary/30 text-alert-amber-dark flex items-center justify-center flex-shrink-0">
                                <AlertCircle size={14} className="sm:w-4 sm:h-4" strokeWidth={2.5} />
                              </div>
                            ) : (
                              <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-md border-2 border-primary-container bg-white flex-shrink-0" />
                            )}

                            {/* Text & Caption */}
                            <div className="min-w-0 flex-1 pr-1.5 sm:pr-2">
                              <span className={`font-sans font-medium text-xs sm:text-base block tracking-tight ${
                                isDone 
                                  ? 'line-through text-primary/60' 
                                  : isSkipped 
                                  ? 'line-through text-alert-amber-dark' 
                                  : 'text-primary'
                              }`}>
                                {item.label}
                              </span>

                              {/* Caption style */}
                              {isDone && (
                                <span className="font-sans font-normal text-[11px] sm:text-[13px] text-outline block mt-0.5">
                                  Logged at {formattedLoggedTime || '08:42 AM'}
                                </span>
                              )}

                              {isSkipped && (
                                <span className="font-sans font-normal text-[11px] sm:text-[13px] text-alert-amber-dark block mt-0.5 italic">
                                  Skipped {statusRecord?.skip_reason ? `— ${statusRecord.skip_reason}` : ''}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Right: Quick Actions */}
                          <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                            {!isDone && !isSkipped && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSkippingItem({ item, templateId: template.id });
                                  setSkipReason('');
                                }}
                                className="min-h-[32px] sm:min-h-[36px] px-2.5 sm:px-3 py-1 bg-surface-container-low hover:bg-light-sage/30 text-outline hover:text-primary rounded-xl font-sans text-[11px] sm:text-xs font-bold transition-all cursor-pointer"
                              >
                                {lang === 'de' ? 'Überspringen' : 'Skip'}
                              </button>
                            )}

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditMenuItem({ templateId: template.id, item });
                              }}
                              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-primary-container hover:text-primary hover:bg-primary/5 cursor-pointer"
                              title="Edit item options"
                            >
                              <MoreVertical size={16} className="sm:w-[18px] sm:h-[18px]" />
                            </button>
                          </div>

                        </motion.div>
                      );
                    })
                  )}
                </motion.div>

                {/* "+ Add item" Button at bottom of block */}
                <button
                  onClick={() => {
                    setAddingToTemplateId(template.id);
                    setCustomItemError(null);
                    setNewItemLabel('');
                    setNewItemAutoLog('');
                  }}
                  className="w-full min-h-[48px] sm:min-h-[56px] font-sans font-bold text-xs sm:text-[15px] text-primary hover:bg-primary/5 rounded-2xl flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-98"
                >
                  <Plus size={16} className="sm:w-[18px] sm:h-[18px]" strokeWidth={2.5} />
                  {lang === 'de' ? '+ Aufgabe hinzufügen' : '+ Add item'}
                </button>

              </div>
            );
          })}
        </div>
      )}

      {/* 6. "View in Care Log" Link at Bottom */}
      <div className="pt-2 sm:pt-4">
        <button
          onClick={() => {
            if (onNavigateToCareLog) onNavigateToCareLog();
          }}
          className="w-full min-h-[48px] sm:min-h-[56px] bg-primary/10 hover:bg-primary/15 border border-primary/20 text-primary font-sans font-bold text-xs sm:text-sm rounded-2xl flex items-center justify-center gap-2 sm:gap-2.5 cursor-pointer transition-all active:scale-98 shadow-2xs"
        >
          <FileText size={16} className="sm:w-[18px] sm:h-[18px]" />
          {lang === 'de' ? 'Im Pfagetagebuch anzeigen' : 'View in Care Log'}
          <ArrowRight size={14} className="sm:w-4 sm:h-4" />
        </button>
      </div>

      {/* MODAL 1: Uncheck Confirmation "Remove log entry?" */}
      {uncheckConfirm && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white max-w-md w-full rounded-3xl p-6 shadow-2xl border border-primary-container/30 space-y-4 text-left">
            <div className="flex items-center justify-between pb-2 border-b border-primary-container/20">
              <h3 className="font-sans font-bold text-lg text-primary">
                {lang === 'de' ? 'Eintrag im Tagebuch entfernen?' : 'Remove log entry?'}
              </h3>
              <button 
                onClick={() => setUncheckConfirm(null)}
                className="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center text-outline hover:text-primary cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <p className="font-sans text-sm text-primary leading-relaxed">
              {lang === 'de'
                ? `Das Abwählen von "${uncheckConfirm.item.label}" entfernt auch den zugehörigen Eintrag im Pfagetagebuch. Möchten Sie den Eintrag wirklich löschen?`
                : `Unchecking "${uncheckConfirm.item.label}" will remove the corresponding entry recorded in your Care Log. Do you want to proceed?`}
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setUncheckConfirm(null)}
                className="min-h-[48px] px-5 py-2.5 bg-surface-container-low text-primary font-sans font-bold text-xs rounded-xl cursor-pointer"
              >
                {lang === 'de' ? 'Abbrechen' : 'Cancel'}
              </button>
              <button
                onClick={handleConfirmUncheck}
                className="min-h-[48px] px-5 py-2.5 bg-primary text-white font-sans font-bold text-xs rounded-xl shadow-xs cursor-pointer hover:bg-primary/90 transition-all"
              >
                {lang === 'de' ? 'Eintrag entfernen' : 'Confirm & Remove'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Long-Press Edit Menu */}
      {editMenuItem && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white max-w-md w-full rounded-3xl p-6 shadow-2xl border border-primary-container/30 space-y-4 text-left">
            <div className="flex items-center justify-between pb-2 border-b border-primary-container/20">
              <h3 className="font-sans font-bold text-base text-primary truncate pr-2">
                {lang === 'de' ? 'Aufgabe verwalten' : 'Manage Task'}: "{editMenuItem.item.label}"
              </h3>
              <button 
                onClick={() => setEditMenuItem(null)}
                className="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center text-outline hover:text-primary cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2 pt-1">
              <button
                onClick={() => {
                  handleMoveItem(editMenuItem.templateId, editMenuItem.item.id, 'up');
                  setEditMenuItem(null);
                }}
                className="w-full min-h-[48px] px-4 py-2.5 bg-surface-container-low hover:bg-light-sage/20 text-primary font-sans font-bold text-xs rounded-xl flex items-center justify-between cursor-pointer"
              >
                <span>{lang === 'de' ? 'Nach oben verschieben' : 'Move Up'}</span>
                <ChevronUp size={18} />
              </button>

              <button
                onClick={() => {
                  handleMoveItem(editMenuItem.templateId, editMenuItem.item.id, 'down');
                  setEditMenuItem(null);
                }}
                className="w-full min-h-[48px] px-4 py-2.5 bg-surface-container-low hover:bg-light-sage/20 text-primary font-sans font-bold text-xs rounded-xl flex items-center justify-between cursor-pointer"
              >
                <span>{lang === 'de' ? 'Nach unten verschieben' : 'Move Down'}</span>
                <ChevronDown size={18} />
              </button>

              <button
                onClick={() => {
                  handleToggleActive(editMenuItem.templateId, editMenuItem.item.id);
                  setEditMenuItem(null);
                }}
                className="w-full min-h-[48px] px-4 py-2.5 bg-surface-container-low hover:bg-light-sage/20 text-primary font-sans font-bold text-xs rounded-xl flex items-center justify-between cursor-pointer"
              >
                <span>{editMenuItem.item.is_active ? (lang === 'de' ? 'Aufgabe ausblenden' : 'Disable / Hide Task') : (lang === 'de' ? 'Aufgabe einblenden' : 'Enable Task')}</span>
                {editMenuItem.item.is_active ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>

              {editMenuItem.item.is_custom && (
                <button
                  onClick={() => handleDeleteCustomItem(editMenuItem.templateId, editMenuItem.item.id)}
                  className="w-full min-h-[48px] px-4 py-2.5 bg-red-50 hover:bg-red-100 text-red-700 font-sans font-bold text-xs rounded-xl flex items-center justify-between cursor-pointer"
                >
                  <span>{lang === 'de' ? 'Eigene Aufgabe löschen' : 'Delete Custom Task'}</span>
                  <Trash2 size={18} />
                </button>
              )}
            </div>

            <div className="pt-2">
              <button
                onClick={() => setEditMenuItem(null)}
                className="w-full min-h-[48px] bg-primary text-white font-sans font-bold text-xs rounded-xl cursor-pointer"
              >
                {lang === 'de' ? 'Schließen' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: Skip Task Reason */}
      {skippingItem && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white max-w-md w-full rounded-3xl p-6 shadow-2xl border border-primary-container/30 space-y-4 text-left">
            <div className="flex items-center justify-between pb-2 border-b border-primary-container/20">
              <h3 className="font-sans font-bold text-base text-primary">
                {lang === 'de' ? 'Aufgabe überspringen' : 'Skip Task'}
              </h3>
              <button 
                onClick={() => setSkippingItem(null)}
                className="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center text-outline hover:text-primary cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <p className="font-sans text-xs text-primary font-semibold">
              {lang === 'de' 
                ? `Möchten Sie "${skippingItem.item.label}" überspringen? Dies wird ehrlich im Pfagetagebuch vermerkt.`
                : `Skip "${skippingItem.item.label}"? This keeps the care log honest and complete.`}
            </p>

            <div>
              <label className="block text-xs font-bold text-primary mb-1">
                {lang === 'de' ? 'Grund (optional):' : 'Reason (Optional):'}
              </label>
              <input 
                type="text"
                placeholder={lang === 'de' ? 'z. B. Patient schläft / verweigert' : 'e.g. Patient resting / refused water'}
                value={skipReason}
                onChange={(e) => setSkipReason(e.target.value)}
                className="w-full min-h-[48px] px-3.5 py-2.5 bg-surface-container-low border border-primary-container/30 rounded-xl font-sans text-sm font-medium text-primary focus:outline-none focus:border-primary"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setSkippingItem(null)}
                className="min-h-[48px] px-4 py-2 bg-surface-container-low text-primary font-sans font-bold text-xs rounded-xl cursor-pointer"
              >
                {lang === 'de' ? 'Abbrechen' : 'Cancel'}
              </button>
              <button
                onClick={handleConfirmSkip}
                className="min-h-[48px] px-5 py-2 bg-secondary text-primary font-sans font-bold text-xs rounded-xl cursor-pointer hover:bg-secondary/90 transition-all shadow-xs"
              >
                {lang === 'de' ? 'Überspringen vermerken' : 'Log Skip'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Add Custom Item */}
      {addingToTemplateId && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white max-w-md w-full rounded-3xl p-6 shadow-2xl border border-primary-container/30 space-y-4 text-left">
            <div className="flex items-center justify-between pb-2 border-b border-primary-container/20">
              <h3 className="font-sans font-bold text-base text-primary">
                {lang === 'de' ? 'Eigene Aufgabe erstellen' : 'Create Custom Task'}
              </h3>
              <button 
                onClick={() => setAddingToTemplateId(null)}
                className="w-8 h-8 rounded-full bg-surface-container-low flex items-center justify-center text-outline hover:text-primary cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {customItemError && (
              <div className="p-3 rounded-xl bg-red-100 text-red-800 text-xs font-bold">
                {customItemError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-primary mb-1">
                  {lang === 'de' ? 'Bezeichnung:' : 'Task Label:'}
                </label>
                <input 
                  type="text"
                  placeholder={lang === 'de' ? 'z. B. Nachmittags-Tee servieren' : 'e.g. Afternoon tea & rest'}
                  value={newItemLabel}
                  onChange={(e) => setNewItemLabel(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 py-2.5 bg-surface-container-low border border-primary-container/30 rounded-xl font-sans text-sm font-medium text-primary focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-primary mb-1">
                  {lang === 'de' ? 'Kategorie (Tagebuch-Typ):' : 'Entry Type (Care Log):'}
                </label>
                <select
                  value={newItemType}
                  onChange={(e) => setNewItemType(e.target.value as ChecklistItemEntryType)}
                  className="w-full min-h-[48px] px-3.5 py-2.5 bg-surface-container-low border border-primary-container/30 rounded-xl font-sans text-sm font-medium text-primary focus:outline-none focus:border-primary"
                >
                  <option value="activity">Activity (Aktivität)</option>
                  <option value="medication">Medication (Medikation)</option>
                  <option value="hydration">Hydration (Flüssigkeit)</option>
                  <option value="vitals">Vitals (Vitalwerte)</option>
                  <option value="mood">Mood (Stimmung)</option>
                  <option value="symptom">Symptom (Symptom)</option>
                  <option value="routine">Routine (Routine)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-primary mb-1">
                  {lang === 'de' ? 'Text im Pfagetagebuch:' : 'Auto-Log Text:'}
                </label>
                <input 
                  type="text"
                  placeholder={lang === 'de' ? 'z. B. Nachmittags-Tee serviert' : 'e.g. Afternoon tea prepared & served'}
                  value={newItemAutoLog}
                  onChange={(e) => setNewItemAutoLog(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 py-2.5 bg-surface-container-low border border-primary-container/30 rounded-xl font-sans text-sm font-medium text-primary focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setAddingToTemplateId(null)}
                className="min-h-[48px] px-4 py-2 bg-surface-container-low text-primary font-sans font-bold text-xs rounded-xl cursor-pointer"
              >
                {lang === 'de' ? 'Abbrechen' : 'Cancel'}
              </button>
              <button
                onClick={() => handleAddCustomItem(addingToTemplateId)}
                className="min-h-[48px] px-5 py-2 bg-primary text-white font-sans font-bold text-xs rounded-xl cursor-pointer hover:bg-primary/90 transition-all shadow-xs"
              >
                {lang === 'de' ? 'Speichern' : 'Save Task'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
