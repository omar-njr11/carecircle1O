import { 
  completeChecklistItem, 
  skipChecklistItem, 
  uncheckChecklistItem,
  calculateDailyCompletion,
  addCustomChecklistItem,
  reorderChecklistItems,
  toggleChecklistItemActive,
  getTodayDateKey 
} from './checklistEngine';
import { createDefaultChecklistTemplates } from '../data/defaultChecklists';
import { CareChecklistCompletion, CareChecklistItem } from '../types';

export function runChecklistEngineTests(): { success: boolean; results: string[] } {
  const results: string[] = [];
  let passed = true;

  const assert = (condition: boolean, message: string) => {
    if (condition) {
      results.push(`✅ PASS: ${message}`);
    } else {
      results.push(`❌ FAIL: ${message}`);
      passed = false;
    }
  };

  const familyId = 'johnes_family';
  const caregiverId = 'joanna_user';
  const caregiverName = 'Joanna';
  const today = '2026-07-22';
  const tomorrow = '2026-07-23';

  const templates = createDefaultChecklistTemplates(familyId);
  const morningTemplate = templates[0];
  const testItem: CareChecklistItem = morningTemplate.items[0]; // Give morning medication

  // --- Test 1: Auto-log creation on check ---
  let completions: CareChecklistCompletion[] = [];
  const completeResult = completeChecklistItem(
    testItem,
    morningTemplate.id,
    familyId,
    caregiverId,
    caregiverName,
    completions,
    today
  );

  assert(completeResult.newLogEntry.entryType === testItem.entry_type, 'Log entry has correct entryType');
  assert(
    completeResult.newLogEntry.content === 'Morning medication administered (completed via Daily Checklist)',
    'Log entry content includes auto_log_text and "(completed via Daily Checklist)" suffix'
  );
  assert(
    completeResult.updatedCompletions.length === 1 &&
    completeResult.updatedCompletions[0].items_completed[0].status === 'completed',
    'Completion state is marked as completed'
  );

  completions = completeResult.updatedCompletions;

  // --- Test 2: Skip action logging ---
  const waterItem = morningTemplate.items[4]; // Water intake
  const skipReason = 'Patient refused glass of water';
  const skipResult = skipChecklistItem(
    waterItem,
    skipReason,
    morningTemplate.id,
    familyId,
    caregiverId,
    caregiverName,
    completions,
    today
  );

  assert(skipResult.newLogEntry.entryType === 'note', 'Skip log entry has entryType "note"');
  assert(
    skipResult.newLogEntry.content === '[Water intake (glass of water)] skipped — Patient refused glass of water',
    'Skip log entry content formats reason correctly'
  );
  assert(
    skipResult.updatedCompletions[0].items_completed.some(
      i => i.checklist_item_id === waterItem.id && i.status === 'skipped'
    ),
    'Skip status recorded in completions'
  );

  completions = skipResult.updatedCompletions;

  // --- Test 3: Midnight Reset / Date Separation ---
  const todayStats = calculateDailyCompletion(templates, completions, today);
  const tomorrowStats = calculateDailyCompletion(templates, completions, tomorrow);

  assert(todayStats.completed_items === 1, 'Today has 1 completed item');
  assert(todayStats.skipped_items === 1, 'Today has 1 skipped item');
  assert(tomorrowStats.completed_items === 0, 'Tomorrow has 0 completed items (Midnight reset verified)');
  assert(tomorrowStats.skipped_items === 0, 'Tomorrow has 0 skipped items (Midnight reset verified)');

  // --- Test 4: Custom Item Addition & 10 Limit Constraint ---
  let editableTpl = { ...morningTemplate };
  editableTpl = addCustomChecklistItem(editableTpl, 'Check blood sugar', 'vitals', 'Blood sugar checked (110 mg/dL)');
  assert(editableTpl.items.length === 6, 'Custom item added to template');
  assert(editableTpl.items[5].is_custom === true, 'Item marked as custom');

  // Fill up to 10 items
  try {
    for (let i = 0; i < 4; i++) {
      editableTpl = addCustomChecklistItem(editableTpl, `Custom item ${i}`, 'activity', 'Done');
    }
    assert(editableTpl.items.length === 10, 'Block reached max 10 items');

    let threwError = false;
    try {
      addCustomChecklistItem(editableTpl, '11th item', 'activity', 'Fail');
    } catch (e) {
      threwError = true;
    }
    assert(threwError, 'Adding 11th item throws max limit error');
  } catch (err) {
    assert(false, `Unexpected error during max items test: ${err}`);
  }

  // --- Test 5: Reordering and Toggling Active ---
  const reorderedTpl = reorderChecklistItems(morningTemplate, 0, 2);
  assert(reorderedTpl.items[2].id === morningTemplate.items[0].id, 'Item successfully reordered');

  const toggledTpl = toggleChecklistItemActive(morningTemplate, morningTemplate.items[0].id);
  assert(toggledTpl.items[0].is_active === false, 'Item toggled inactive');

  return { success: passed, results };
}

// Execute tests if run directly with tsx/node
if (import.meta.url === `file://${process.argv[1]}`) {
  const { success, results } = runChecklistEngineTests();
  console.log('\n--- DAILY CHECKLIST ENGINE TESTS ---');
  results.forEach(r => console.log(r));
  console.log(`\nOVERALL: ${success ? 'ALL TESTS PASSED' : 'SOME TESTS FAILED'}\n`);
  if (!success) process.exit(1);
}
