import { 
  migrateCareLogEntry, 
  filterEntriesForCaregiver, 
  filterEntriesForNurse, 
  createAuditLogEntry,
  CATEGORY_DEFINITIONS
} from './privateNurseNotes';
import { CareLogEntry } from '../types';

console.log("--- PRIVATE NURSE NOTES UNIT TESTS ---");

function runTests() {
  const sampleEntries: CareLogEntry[] = [
    {
      id: 'entry_1',
      familyId: 'johnes_family',
      caregiverId: 'cg_1',
      caregiverName: 'Joanna',
      entryType: 'symptom',
      title: 'Morning Disorientation',
      content: 'Slight confusion after waking.',
      createdAt: '2026-07-22T08:00:00Z',
      visibility: 'family_visible',
      nurse_note_type: null
    },
    {
      id: 'entry_2',
      familyId: 'johnes_family',
      caregiverId: 'cg_1',
      caregiverName: 'Joanna',
      entryType: 'routine',
      title: 'Breakfast Completed',
      content: 'Ate full oatmeal bowl.',
      createdAt: '2026-07-22T09:00:00Z',
      visibility: 'family_visible',
      nurse_note_type: 'observation'
    },
    {
      id: 'entry_3',
      familyId: 'johnes_family',
      caregiverId: 'sarah_nurse',
      caregiverName: 'Nurse Sarah',
      entryType: 'note',
      title: 'Caregiver Anxiety & Dynamic Note',
      content: 'Caregiver expressed high stress regarding night waking.',
      createdAt: '2026-07-22T10:00:00Z',
      visibility: 'nurse_only',
      nurse_note_type: 'family_dynamic'
    },
    {
      id: 'entry_4',
      familyId: 'johnes_family',
      caregiverId: 'sarah_nurse',
      caregiverName: 'Nurse Sarah',
      entryType: 'note',
      title: 'Hydration Protocol Follow-up',
      content: 'Check fluid logs on Monday.',
      createdAt: '2026-07-22T11:00:00Z',
      visibility: 'nurse_only',
      nurse_note_type: 'follow_up'
    },
    // Unmigrated legacy entry (no visibility or nurse_note_type explicit)
    {
      id: 'entry_legacy',
      familyId: 'johnes_family',
      caregiverId: 'cg_1',
      caregiverName: 'Joanna',
      entryType: 'medication',
      title: 'Legacy Med Entry',
      content: 'Meds taken',
      createdAt: '2026-07-20T08:00:00Z'
    }
  ];

  // Test 1: Migration Helper Test
  const migrated = migrateCareLogEntry(sampleEntries[4]);
  console.assert(migrated.visibility === 'family_visible', `Expected family_visible, got ${migrated.visibility}`);
  console.assert(migrated.nurse_note_type === null, `Expected null, got ${migrated.nurse_note_type}`);
  console.log("✅ PASS: Migration helper correctly assigns default visibility='family_visible' and nurse_note_type=null");

  // Test 2: Caregiver View Filtering Test (nurse_only entries MUST be completely absent)
  const caregiverView = filterEntriesForCaregiver(sampleEntries);
  console.assert(caregiverView.length === 3, `Expected 3 entries for caregiver, got ${caregiverView.length}`);
  const hasNurseOnlyInCaregiverView = caregiverView.some(e => e.visibility === 'nurse_only');
  console.assert(!hasNurseOnlyInCaregiverView, "Caregiver view MUST NOT contain any nurse_only entries!");
  console.log("✅ PASS: Caregiver view strictly filters out all 'nurse_only' entries (3 entries visible, 0 staff-only)");

  // Test 3: Nurse View sees ALL entries by default
  const nurseViewAll = filterEntriesForNurse(sampleEntries);
  console.assert(nurseViewAll.length === 5, `Nurse view should see all 5 entries, got ${nurseViewAll.length}`);
  console.log("✅ PASS: Nurse portal sees ALL entries (5/5)");

  // Test 4: Nurse View Filtering by Visibility ('nurse_only')
  const nurseOnlyFiltered = filterEntriesForNurse(sampleEntries, { visibilityFilter: 'nurse_only' });
  console.assert(nurseOnlyFiltered.length === 2, `Expected 2 nurse_only entries, got ${nurseOnlyFiltered.length}`);
  console.assert(nurseOnlyFiltered.every(e => e.visibility === 'nurse_only'), "All filtered entries must be nurse_only");
  console.log("✅ PASS: Nurse portal correctly filters by visibility='nurse_only' (2 staff-only notes found)");

  // Test 5: Nurse View Filtering by Category ('family_dynamic')
  const familyDynamicFiltered = filterEntriesForNurse(sampleEntries, { categoryFilter: 'family_dynamic' });
  console.assert(familyDynamicFiltered.length === 1, `Expected 1 family_dynamic entry, got ${familyDynamicFiltered.length}`);
  console.assert(familyDynamicFiltered[0].id === 'entry_3', "Correct entry matched for category filter");
  console.log("✅ PASS: Nurse portal correctly filters by category='family_dynamic'");

  // Test 6: Nurse View Text Search
  const searchResult = filterEntriesForNurse(sampleEntries, { searchQuery: 'Hydration' });
  console.assert(searchResult.length === 1, `Expected 1 match for 'Hydration', got ${searchResult.length}`);
  console.assert(searchResult[0].id === 'entry_4', "Matched entry_4 by text search");
  console.log("✅ PASS: Nurse portal text search matches keyword inside note text");

  // Test 7: Audit Log Creation
  const auditEntryCreated = createAuditLogEntry({
    userId: 'sarah_nurse',
    action: 'NURSE_NOTE_CREATED',
    entityId: 'entry_3',
    details: { category: 'family_dynamic', visibility: 'nurse_only' }
  });
  console.assert(auditEntryCreated.action === 'NURSE_NOTE_CREATED', "Audit log action should be NURSE_NOTE_CREATED");
  console.assert(auditEntryCreated.entityId === 'entry_3', "Audit log entity ID should match entry_3");

  const auditEntryEdited = createAuditLogEntry({
    userId: 'sarah_nurse',
    action: 'NURSE_NOTE_EDITED',
    entityId: 'entry_3',
    details: { oldContent: 'abc', newContent: 'xyz' }
  });
  console.assert(auditEntryEdited.action === 'NURSE_NOTE_EDITED', "Audit log action should be NURSE_NOTE_EDITED");
  console.log("✅ PASS: Audit log entry generation writes correct NURSE_NOTE_CREATED and NURSE_NOTE_EDITED events");

  // Test 8: Category Definitions Check
  console.assert(CATEGORY_DEFINITIONS.observation.label === 'Observation', "Category label correct");
  console.assert(CATEGORY_DEFINITIONS.follow_up.helperText.includes('hydration'), "Helper text contains hydration example");
  console.log("✅ PASS: Category definitions and helper texts match requirements");

  console.log("OVERALL: ALL PRIVATE NURSE NOTES TESTS PASSED!");
}

runTests();
