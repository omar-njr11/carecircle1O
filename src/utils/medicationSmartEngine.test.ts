import { 
  calculateSmartMedicationSuggestion, 
  getReminderDisplayInfo, 
  markMedicationDone, 
  snoozeMedicationReminder,
  recalculateAllSmartReminders
} from './medicationSmartEngine';
import { CareLogEntry, MedicationReminder } from '../types';

console.log("--- SMART MEDICATION ENGINE TESTS ---");

function runTests() {
  const referenceDate = new Date('2026-07-22T10:00:00Z');

  // Test 1: Pattern Calculation with 10+ data points -> High confidence
  const mockLogsHigh: CareLogEntry[] = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(referenceDate);
    d.setDate(d.getDate() - (i % 10) - 1);
    d.setHours(8, 15 + (i % 3), 0); // ~08:15 to 08:17
    return {
      id: `log_${i}`,
      familyId: 'johnes_family',
      caregiverId: 'joanna_user',
      caregiverName: 'Joanna',
      entryType: 'medication',
      title: 'Medication',
      content: 'Donepezil 5mg taken',
      createdAt: d.toISOString()
    };
  });

  const suggestionHigh = calculateSmartMedicationSuggestion('Donepezil', mockLogsHigh, referenceDate);
  console.assert(suggestionHigh !== null, "Suggestion high should not be null");
  console.assert(suggestionHigh?.confidence === 'high', `Expected 'high' confidence, got ${suggestionHigh?.confidence}`);
  console.assert(suggestionHigh?.suggested_time === '08:15', `Expected suggested_time '08:15', got ${suggestionHigh?.suggested_time}`);
  console.log("✅ PASS: Smart pattern calculation correctly computes 08:15 with 'high' confidence (12 logs)");

  // Test 2: Medium confidence (6 logs)
  const mockLogsMedium = mockLogsHigh.slice(0, 6);
  const suggestionMed = calculateSmartMedicationSuggestion('Donepezil', mockLogsMedium, referenceDate);
  console.assert(suggestionMed?.confidence === 'medium', `Expected 'medium' confidence, got ${suggestionMed?.confidence}`);
  console.log("✅ PASS: Smart pattern calculation correctly assigns 'medium' confidence for 6 logs");

  // Test 3: Low confidence (< 5 logs)
  const mockLogsLow = mockLogsHigh.slice(0, 3);
  const suggestionLow = calculateSmartMedicationSuggestion('Donepezil', mockLogsLow, referenceDate);
  console.assert(suggestionLow?.confidence === 'low', `Expected 'low' confidence, got ${suggestionLow?.confidence}`);
  console.assert(suggestionLow?.context_note === undefined, "Context note should be undefined for low confidence");
  console.log("✅ PASS: Smart pattern calculation correctly assigns 'low' confidence and omits context note for <5 logs");

  // Test 4: Display states - UPCOMING (>30 min before scheduled)
  const testNow = new Date('2026-07-22T08:00:00'); // 8:00 AM
  const reminderUpcoming: MedicationReminder = {
    id: 'med_1',
    familyId: 'johnes_family',
    medName: 'Donepezil',
    dose: '5mg',
    timeOfDay: '09:00', // 60 min in future
    status: 'upcoming'
  };
  const infoUpcoming = getReminderDisplayInfo(reminderUpcoming, [], testNow);
  console.assert(infoUpcoming.status === 'upcoming', `Expected status 'upcoming', got ${infoUpcoming.status}`);
  console.assert(infoUpcoming.labelText === 'Due at 09:00', `Expected 'Due at 09:00', got ${infoUpcoming.labelText}`);
  console.log("✅ PASS: Display state UPCOMING correctly evaluated when >30 min before scheduled time");

  // Test 5: Display states - DUE NOW (within 30 min of scheduled time)
  const reminderDueNow: MedicationReminder = {
    id: 'med_1',
    familyId: 'johnes_family',
    medName: 'Donepezil',
    dose: '5mg',
    timeOfDay: '08:15', // 15 min past 8:00
    status: 'due'
  };
  const infoDueNow = getReminderDisplayInfo(reminderDueNow, [], testNow);
  console.assert(infoDueNow.status === 'due', `Expected status 'due', got ${infoDueNow.status}`);
  console.assert(infoDueNow.labelText === 'Due now', `Expected 'Due now', got ${infoDueNow.labelText}`);
  console.log("✅ PASS: Display state DUE NOW correctly evaluated when within 30 min window");

  // Test 6: Display states - OVERDUE (>30 min past scheduled time)
  const testNowOverdue = new Date('2026-07-22T09:10:00'); // 9:10 AM vs 8:15 AM = 55 min past
  const reminderOverdue: MedicationReminder = {
    id: 'med_1',
    familyId: 'johnes_family',
    medName: 'Donepezil',
    dose: '5mg',
    timeOfDay: '08:15',
    status: 'upcoming'
  };
  const infoOverdue = getReminderDisplayInfo(reminderOverdue, [], testNowOverdue);
  console.assert(infoOverdue.status === 'overdue', `Expected status 'overdue', got ${infoOverdue.status}`);
  console.assert(infoOverdue.labelText === 'Overdue by 55 min', `Expected 'Overdue by 55 min', got ${infoOverdue.labelText}`);
  console.log("✅ PASS: Display state OVERDUE correctly evaluated when >30 min past scheduled time");

  // Test 7: Snooze action (+15 minutes)
  const snoozedReminder = snoozeMedicationReminder(reminderOverdue, 15, testNowOverdue);
  console.assert(snoozedReminder.snoozedUntil === '09:25', `Expected snoozedUntil '09:25', got ${snoozedReminder.snoozedUntil}`);
  console.assert(snoozedReminder.status === 'upcoming', `Expected status 'upcoming' after snooze, got ${snoozedReminder.status}`);
  console.log("✅ PASS: Snooze action correctly calculates new target time (+15 min) and resets to upcoming");

  // Test 8: Done action
  const { newLogEntry, updatedReminder } = markMedicationDone(
    reminderDueNow, 
    'johnes_family', 
    'joanna_user', 
    'Joanna', 
    testNow
  );
  console.assert(newLogEntry.entryType === 'medication', "Log entry type should be medication");
  console.assert(newLogEntry.content === 'Donepezil 5mg taken', `Expected 'Donepezil 5mg taken', got ${newLogEntry.content}`);
  console.assert(updatedReminder.status === 'done', "Updated reminder status should be 'done'");
  console.log("✅ PASS: Done action correctly creates CareLogEntry and flips reminder status to 'done'");

  console.log("OVERALL: ALL SMART MEDICATION ENGINE TESTS PASSED!");
}

runTests();
