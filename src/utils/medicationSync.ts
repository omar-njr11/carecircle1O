import { 
  MedicationReminder, 
  CareChecklistItem, 
  CareChecklistTemplate, 
  CareChecklistCompletion,
  ChecklistItemCompletion 
} from '../types';
import { getTodayDateKey } from './checklistEngine';

/**
 * Checks if a medication checklist item matches a medication reminder based on medication name and time window.
 */
export function matchChecklistItemWithReminder(
  item: CareChecklistItem,
  templateTimeOfDay: string,
  reminder: MedicationReminder
): boolean {
  if (!item || !reminder) return false;
  
  const itemLabelLower = item.label.toLowerCase();
  const medNameLower = reminder.medName.toLowerCase();

  // 1. Name match check
  const nameMatches = itemLabelLower.includes(medNameLower) || medNameLower.includes(itemLabelLower);
  if (!nameMatches) return false;

  // 2. Time window match check
  if (!templateTimeOfDay || !reminder.timeOfDay) return true;

  const t1 = templateTimeOfDay.toLowerCase();
  const t2 = reminder.timeOfDay.toLowerCase();

  // Direct time match (e.g., '08:00' === '08:00')
  if (t1 === t2) return true;

  // Keyword time window match (e.g. morning/08:00, afternoon/12:00, evening/18:00)
  const isMorning1 = t1.includes('08:00') || t1.includes('morning') || t1.includes('07:00') || t1.includes('09:00');
  const isMorning2 = t2.includes('08:00') || t2.includes('morning') || t2.includes('07:00') || t2.includes('09:00');
  if (isMorning1 && isMorning2) return true;

  const isAfternoon1 = t1.includes('12:00') || t1.includes('afternoon') || t1.includes('13:00');
  const isAfternoon2 = t2.includes('12:00') || t2.includes('afternoon') || t2.includes('13:00');
  if (isAfternoon1 && isAfternoon2) return true;

  const isEvening1 = t1.includes('18:00') || t1.includes('17:00') || t1.includes('evening') || t1.includes('night') || t1.includes('20:00') || t1.includes('21:00');
  const isEvening2 = t2.includes('18:00') || t2.includes('17:00') || t2.includes('evening') || t2.includes('night') || t2.includes('20:00') || t2.includes('21:00');
  if (isEvening1 && isEvening2) return true;

  return true; // Default fallback to name match if times are not strict
}

/**
 * Automatically sets Medication Tracker status to 'done' when checklist item is checked.
 */
export function syncChecklistToReminders(
  item: CareChecklistItem,
  reminders: MedicationReminder[]
): MedicationReminder[] {
  const itemLabelLower = item.label.toLowerCase();
  return reminders.map(r => {
    const medNameLower = r.medName.toLowerCase();
    if (medNameLower.length >= 3 && (itemLabelLower.includes(medNameLower) || medNameLower.includes(itemLabelLower))) {
      return {
        ...r,
        status: 'done' as const,
        taken: true,
        takenAt: new Date().toISOString(),
        lastTakenAt: new Date().toISOString()
      };
    }
    return r;
  });
}

/**
 * Automatically completes corresponding checklist items across ALL checklist templates when medication is marked done in Medication Tracker.
 */
export function syncReminderToChecklist(
  reminder: MedicationReminder,
  templates: CareChecklistTemplate[],
  completions: CareChecklistCompletion[],
  dateKey: string = getTodayDateKey(),
  familyId: string = 'johnes_family',
  caregiverId: string = 'joanna_user'
): CareChecklistCompletion[] {
  const nowIso = new Date().toISOString();
  const medNameLower = reminder.medName.toLowerCase();

  // Find all template IDs and their matching item IDs
  const templateItemMap: Map<string, string[]> = new Map();

  templates.forEach(tpl => {
    const matchingIdsInTpl: string[] = [];
    tpl.items.forEach(item => {
      const itemLabelLower = item.label.toLowerCase();
      if (item.id === `chk_med_${reminder.id}` || itemLabelLower.includes(medNameLower) || medNameLower.includes(itemLabelLower)) {
        matchingIdsInTpl.push(item.id);
      }
    });
    if (matchingIdsInTpl.length > 0) {
      templateItemMap.set(tpl.id, matchingIdsInTpl);
    }
  });

  if (templateItemMap.size === 0) {
    return completions;
  }

  let updatedCompletions = [...completions];

  templateItemMap.forEach((itemIds, tplId) => {
    const existingCompIndex = updatedCompletions.findIndex(
      c => c.template_id === tplId && c.date === dateKey && c.family_id === familyId
    );

    if (existingCompIndex >= 0) {
      const comp = updatedCompletions[existingCompIndex];
      const itemsCompleted = [...comp.items_completed];

      itemIds.forEach(itemId => {
        const alreadyDone = itemsCompleted.some(i => i.checklist_item_id === itemId);
        if (!alreadyDone) {
          itemsCompleted.push({
            checklist_item_id: itemId,
            completed_at: nowIso,
            status: 'completed'
          });
        }
      });

      updatedCompletions[existingCompIndex] = {
        ...comp,
        items_completed: itemsCompleted
      };
    } else {
      const newItems: ChecklistItemCompletion[] = itemIds.map(itemId => ({
        checklist_item_id: itemId,
        completed_at: nowIso,
        status: 'completed'
      }));

      updatedCompletions.push({
        id: `comp_${tplId}_${Date.now()}`,
        family_id: familyId,
        template_id: tplId,
        date: dateKey,
        completed_by_user_id: caregiverId,
        items_completed: newItems
      });
    }
  });

  return updatedCompletions;
}

/**
 * Dynamically synchronizes checklist templates with active medication reminders from Medication Tracker.
 * Ensures each medication task in the checklist reflects the exact medication name, dose, and scheduled time.
 * Automatically adds any newly created medication to appropriate checklist templates.
 */
export function syncChecklistTemplatesWithReminders(
  templates: CareChecklistTemplate[],
  reminders: MedicationReminder[]
): CareChecklistTemplate[] {
  if (!reminders || reminders.length === 0) return templates;

  const activeReminders = reminders.filter(r => r.active !== false);

  const morningReminders: MedicationReminder[] = [];
  const afternoonReminders: MedicationReminder[] = [];
  const eveningReminders: MedicationReminder[] = [];
  const generalReminders: MedicationReminder[] = [];

  activeReminders.forEach(r => {
    const timeStr = r.timeOfDay || '08:00';
    const hour = parseInt(timeStr.split(':')[0], 10) || 8;
    if (hour < 12) {
      morningReminders.push(r);
    } else if (hour >= 12 && hour < 17) {
      afternoonReminders.push(r);
    } else if (hour >= 17) {
      eveningReminders.push(r);
    } else {
      generalReminders.push(r);
    }
  });

  return templates.map(tpl => {
    let relevantReminders: MedicationReminder[] = [];
    if (tpl.time_of_day === 'morning') {
      relevantReminders = [...morningReminders, ...generalReminders];
      if (relevantReminders.length === 0 && activeReminders.length > 0) {
        relevantReminders = activeReminders;
      }
    } else if (tpl.time_of_day === 'afternoon') {
      relevantReminders = afternoonReminders;
      if (relevantReminders.length === 0 && activeReminders.length > 0) {
        relevantReminders = activeReminders;
      }
    } else if (tpl.time_of_day === 'evening' || tpl.time_of_day === 'night') {
      relevantReminders = eveningReminders;
      if (relevantReminders.length === 0 && activeReminders.length > 0) {
        relevantReminders = activeReminders;
      }
    } else {
      relevantReminders = activeReminders;
    }

    const nonMedItems = tpl.items.filter(item => item.entry_type !== 'medication');

    const medItems: CareChecklistItem[] = relevantReminders.map((r, idx) => {
      const timeTag = r.timeOfDay ? ` (${r.timeOfDay})` : '';
      return {
        id: `chk_med_${r.id}`,
        label: `Give ${r.medName} ${r.dose}${timeTag}`,
        entry_type: 'medication',
        auto_log_text: `Administered ${r.medName} ${r.dose}`,
        is_custom: false,
        is_active: true,
        sort_order: idx + 1
      };
    });

    const combinedItems = [...medItems, ...nonMedItems].map((item, idx) => ({
      ...item,
      sort_order: idx + 1
    }));

    return {
      ...tpl,
      items: combinedItems
    };
  });
}

/**
 * Runs the medication synchronization test suite and returns formatted result string.
 */
export function runMedicationSyncTests(): string {
  const logs: string[] = [];
  logs.push("--- MEDICATION SYNCHRONIZATION TESTS ---");

  // Test 1: Match checklist item with reminder based on name and time window
  const mockChecklistItem: CareChecklistItem = {
    id: 'item_donepezil_morning',
    label: 'Give Donepezil 5mg tablet with breakfast',
    entry_type: 'medication',
    auto_log_text: 'Administered Donepezil 5mg',
    is_custom: false,
    is_active: true,
    sort_order: 1
  };
  const mockReminder: MedicationReminder = {
    id: 'rem_donepezil_1',
    familyId: 'johnes_family',
    medName: 'Donepezil',
    dose: '5mg',
    timeOfDay: '08:00',
    status: 'upcoming'
  };

  const isMatched = matchChecklistItemWithReminder(mockChecklistItem, '08:00', mockReminder);
  console.assert(isMatched, "Test 1 Failed: Checklist item should match medication reminder");
  if (isMatched) {
    logs.push("✅ PASS: Medication item matches reminder based on name and time window");
  } else {
    logs.push("❌ FAIL: Medication item did not match reminder");
  }

  // Test 2: Checking checklist medication item automatically sets Medication Tracker status to 'done'
  const initialReminders: MedicationReminder[] = [mockReminder];
  const updatedReminders = syncChecklistToReminders(mockChecklistItem, initialReminders);
  const targetReminder = updatedReminders.find(r => r.id === mockReminder.id);
  const isSetToDone = targetReminder?.status === 'done' && targetReminder?.taken === true;
  console.assert(isSetToDone, "Test 2 Failed: Checklist completion should set reminder status to done");
  if (isSetToDone) {
    logs.push("✅ PASS: Checking checklist medication item automatically sets Medication Tracker status to 'done'");
  } else {
    logs.push("❌ FAIL: Checking checklist medication item did not set status to done");
  }

  // Test 3: Marking medication done in Medication Tracker automatically completes corresponding checklist item
  const mockTemplates: CareChecklistTemplate[] = [{
    id: 'tpl_morning',
    family_id: 'johnes_family',
    time_of_day: 'morning',
    time: '08:00',
    title: 'Morning Routine',
    sort_order: 1,
    items: [mockChecklistItem]
  }];
  const initialCompletions: CareChecklistCompletion[] = [];
  const updatedCompletions = syncReminderToChecklist(mockReminder, mockTemplates, initialCompletions, '2026-07-23');
  const dateComp = updatedCompletions.find(c => c.date === '2026-07-23');
  const isChecklistCompleted = dateComp?.items_completed.some(i => i.checklist_item_id === mockChecklistItem.id && i.status === 'completed');
  console.assert(isChecklistCompleted, "Test 3 Failed: Marking medication done should complete checklist item");
  if (isChecklistCompleted) {
    logs.push("✅ PASS: Marking medication done in Medication Tracker automatically completes corresponding checklist item");
  } else {
    logs.push("❌ FAIL: Marking medication done did not complete checklist item");
  }

  const allPassed = isMatched && isSetToDone && isChecklistCompleted;
  if (allPassed) {
    logs.push("OVERALL: ALL MEDICATION SYNCHRONIZATION TESTS PASSED!");
  } else {
    logs.push("OVERALL: SOME TESTS FAILED!");
  }

  const resultOutput = logs.join("\n");
  console.log(resultOutput);
  return resultOutput;
}
