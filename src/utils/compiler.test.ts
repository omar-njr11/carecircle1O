import { compilePatientSummary, ConsentRecord, parseDate } from './patientSummaryCompiler';
import { CareProfile, TriageSession, CareLogEntry } from '../types';

// Simple custom test runner assertion helper
function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ Assertion Failed: ${message}`);
    process.exit(1);
  }
}

console.log('🧪 Starting CareConnect Emergency Health Export Compiler Tests...\n');

const familyId = 'johnes_family';
// Base reference date for deterministic testing
const refDate = new Date('2026-07-21T12:00:00Z');

// 1. Consent records granting everything
const allConsentsGranted: ConsentRecord[] = [
  { id: 'c1', familyId, caregiverId: 'cg1', consentType: 'patient_dob', granted: true },
  { id: 'c2', familyId, caregiverId: 'cg1', consentType: 'emergency_contacts', granted: true },
  { id: 'c3', familyId, caregiverId: 'cg1', consentType: 'allergies', granted: true },
  { id: 'c4', familyId, caregiverId: 'cg1', consentType: 'medications', granted: true },
  { id: 'c5', familyId, caregiverId: 'cg1', consentType: 'problems', granted: true },
  { id: 'c6', familyId, caregiverId: 'cg1', consentType: 'triage_sessions', granted: true },
  { id: 'c7', familyId, caregiverId: 'cg1', consentType: 'care_logs', granted: true },
  { id: 'c8', familyId, caregiverId: 'cg1', consentType: 'nurse_notes', granted: true }
];

const mockProfile: CareProfile = {
  familyId,
  patientId: 'patient_1',
  patientName: 'Clara Johnes',
  patientAge: 78,
  patientDob: '14.04.1948',
  allergies: ['Penicillin', 'Sulfa Drugs'],
  medications: [
    { name: 'Donepezil', dose: '5mg', frequency: 'Morning', prescribedBy: 'Dr. Becker' },
    { name: 'Amlodipine', dose: '5mg', frequency: 'Evening', prescribedBy: 'Dr. Schmidt' }
  ],
  chronicConditions: ['Dementia', 'Hypertension'],
  emergencyContacts: [
    { name: 'Joanna Johnes', relationship: 'Daughter (Primary)', phone: '123456789' }
  ]
};

// --- TEST CASE 1: Test compiler with empty history ---
function testEmptyHistory() {
  console.log('▶️ Test Case 1: Empty history compiler output validation...');
  const result = compilePatientSummary(familyId, {
    profiles: [mockProfile],
    triageSessions: [],
    careLogs: [],
    consentRecords: allConsentsGranted,
    currentDate: refDate
  });

  // Verify profile info is loaded correctly
  assert(result.patient_demographics.name === 'Clara Johnes', 'Name must match Clara Johnes');
  assert(result.patient_demographics.dob === '14.04.1948', 'DOB must be populated when consented');
  assert(Array.isArray(result.allergies) && result.allergies.length === 2, 'Allergies should compile');
  assert(Array.isArray(result.medications) && result.medications.length === 2, 'Meds should compile');
  if (Array.isArray(result.medications)) {
    assert(result.medications[0].prescribedBy === 'Dr. Becker', 'Prescriber details should map');
  }
  
  // Verify histories are empty arrays
  assert(Array.isArray(result.recent_events.triage_sessions) && result.recent_events.triage_sessions.length === 0, 'Triage sessions should be empty array');
  assert(Array.isArray(result.recent_events.care_logs) && result.recent_events.care_logs.length === 0, 'Care logs should be empty array');
  assert(Array.isArray(result.recent_events.recent_nurse_notes) && result.recent_events.recent_nurse_notes.length === 0, 'Nurse notes should be empty array');

  // Verify footer
  assert(result.footer.compiled_by === "CareConnect family caregiver platform", 'Footer compiled_by check');
  assert(result.footer.compilation_date === refDate.toISOString(), 'Footer date should match referenceDate');
  assert(typeof result.footer.disclaimer === 'string' && result.footer.disclaimer.includes('untrained family caregiver'), 'Footer disclaimer check');
  
  console.log('✅ Test Case 1: PASS\n');
}

// --- TEST CASE 2: Test truncation (90+ days triage, 14+ days logs, nurse-only exclusion, 200 character truncation) ---
function testTruncationAndFilters() {
  console.log('▶️ Test Case 2: Verification of date windows, nurse-only exclusion, and character truncations...');
  
  // Create mock triage sessions
  const triageSessions: TriageSession[] = [
    {
      id: 't_recent_1',
      familyId,
      caregiverId: 'cg1',
      symptomCategoryId: 'confusion_sudden_onset',
      symptomDisplayName: 'Sudden Confusion',
      answers: {},
      verdict: 'ER',
      triggeredRuleId: 'rf_unresponsive',
      treeVersion: '1.0',
      createdAt: '2026-07-20T10:00:00Z', // 1 day ago
      loggedToCareLog: false
    },
    {
      id: 't_recent_2',
      familyId,
      caregiverId: 'cg1',
      symptomCategoryId: 'fall',
      symptomDisplayName: 'Uncomplicated Fall',
      answers: {},
      verdict: 'MONITOR',
      triggeredRuleId: 'single_uncomplicated_fall',
      treeVersion: '1.0',
      createdAt: '2026-05-15T12:00:00Z', // ~67 days ago (under 90)
      loggedToCareLog: false
    },
    {
      id: 't_too_old',
      familyId,
      caregiverId: 'cg1',
      symptomCategoryId: 'fever',
      symptomDisplayName: 'High Fever',
      answers: {},
      verdict: 'CALL_NURSE',
      triggeredRuleId: 'fever_persistent',
      treeVersion: '1.0',
      createdAt: '2026-04-10T12:00:00Z', // 102 days ago (exceeds 90)
      loggedToCareLog: false
    }
  ];

  // Create mock care logs (some recent, some old, one very long content, some acknowledged with nurse notes)
  const longContent = 'A'.repeat(250); // 250 characters long
  const careLogs: CareLogEntry[] = [
    {
      id: 'l_recent_1',
      familyId,
      caregiverId: 'cg1',
      caregiverName: 'Joanna',
      entryType: 'symptom',
      title: 'Disoriented',
      content: longContent, // should be truncated to 200 chars: 197 + '...'
      createdAt: '2026-07-19T08:00:00Z' // 2 days ago
    },
    {
      id: 'l_recent_acknowledged',
      familyId,
      caregiverId: 'cg1',
      caregiverName: 'Joanna',
      entryType: 'routine',
      title: 'Hydration Log',
      content: 'Took water, doing well.',
      createdAt: '2026-07-18T08:00:00Z', // 3 days ago
      acknowledgedByNurseId: 'sarah_nurse',
      nurseName: 'Sarah Meyer, RN',
      nurseNote: 'Vigilance requested.'
    },
    {
      id: 'l_private_nurse_note',
      familyId,
      caregiverId: 'cg1',
      caregiverName: 'Joanna',
      entryType: 'mood',
      title: 'Private Assessment',
      content: 'Mental tracking.',
      createdAt: '2026-07-17T08:00:00Z', // 4 days ago
      acknowledgedByNurseId: 'sarah_nurse',
      nurseName: 'Sarah Meyer, RN',
      nurseNote: 'Extremely private note for clinical eyes only.',
      // Explicit nurse-only visibility flags
      isPrivate: true 
    } as any,
    {
      id: 'l_too_old',
      familyId,
      caregiverId: 'cg1',
      caregiverName: 'Joanna',
      entryType: 'symptom',
      title: 'Slight Discomfort',
      content: 'Old log content',
      createdAt: '2026-07-01T08:00:00Z' // 20 days ago (exceeds 14)
    }
  ];

  const result = compilePatientSummary(familyId, {
    profiles: [mockProfile],
    triageSessions,
    careLogs,
    consentRecords: allConsentsGranted,
    currentDate: refDate
  });

  // Verify triage sessions: only 2 of the 3 should match (the 102 days old one must be truncated)
  const triageList = result.recent_events.triage_sessions;
  assert(Array.isArray(triageList), 'Triage sessions should be array');
  if (Array.isArray(triageList)) {
    assert(triageList.length === 2, `Triage should truncate. Expected 2 sessions, got ${triageList.length}`);
    assert(triageList.some(s => s.symptom_category === 'confusion_sudden_onset'), 'Should contain sudden confusion');
    assert(triageList.some(s => s.symptom_category === 'fall'), 'Should contain fall');
    assert(!triageList.some(s => s.symptom_category === 'fever'), 'Fever (102 days old) must be excluded');
  }

  // Verify care logs: only 2 should match (recent log & hydration log. l_too_old is 20 days old, thus excluded)
  const logList = result.recent_events.care_logs;
  assert(Array.isArray(logList), 'Care logs should be array');
  if (Array.isArray(logList)) {
    assert(logList.length === 3, `Expected 3 logs (including the private one since the log event itself is shared), got ${logList.length}`);
    
    // Check characters truncation
    const longLog = logList.find(l => l.content.startsWith('AAA'));
    assert(!!longLog, 'Should find the long log entry');
    if (longLog) {
      assert(longLog.content.length === 200, `Log content should be truncated to 200 chars. Got length ${longLog.content.length}`);
      assert(longLog.content.endsWith('...'), 'Truncated log should end with "..."');
    }
  }

  // Verify nurse notes: 
  // - Hydration note should be included (3 days old)
  // - Private nurse note must be EXCLUDED (isPrivate is true)
  // - Old note (none here, but isPrivate is tested)
  const nurseNotes = result.recent_events.recent_nurse_notes;
  assert(Array.isArray(nurseNotes), 'Nurse notes should be array');
  if (Array.isArray(nurseNotes)) {
    assert(nurseNotes.length === 1, `Expected exactly 1 clinical nurse note. Got ${nurseNotes.length}`);
    assert(nurseNotes[0].note === 'Vigilance requested.', 'Should contain hydration note');
    assert(!nurseNotes.some(n => n.note.includes('private note')), 'Private nurse note must be excluded');
  }

  console.log('✅ Test Case 2: PASS\n');
}

// --- TEST CASE 3: Test Consent-Gated Section Omission ---
function testConsentOmission() {
  console.log('▶️ Test Case 3: Omission and placeholder placement for non-consented sections...');
  
  // Consent records ONLY granting problems/conditions and triage_sessions, leaving allergies and medications missing
  const selectiveConsents: ConsentRecord[] = [
    { id: 'c1', familyId, caregiverId: 'cg1', consentType: 'patient_dob', granted: false }, // explicitly false
    { id: 'c2', familyId, caregiverId: 'cg1', consentType: 'emergency_contacts', granted: false },
    { id: 'c3', familyId, caregiverId: 'cg1', consentType: 'allergies', granted: false },
    { id: 'c4', familyId, caregiverId: 'cg1', consentType: 'medications', granted: false },
    { id: 'c5', familyId, caregiverId: 'cg1', consentType: 'problems', granted: true }, // GRANTED
    { id: 'c6', familyId, caregiverId: 'cg1', consentType: 'triage_sessions', granted: true } // GRANTED
    // care_logs and nurse_notes are completely missing (should default to false)
  ];

  const result = compilePatientSummary(familyId, {
    profiles: [mockProfile],
    triageSessions: [],
    careLogs: [],
    consentRecords: selectiveConsents,
    currentDate: refDate
  });

  // Consented sections: problems is array
  assert(Array.isArray(result.problems), 'Problems should be compiled');
  assert(Array.isArray(result.recent_events.triage_sessions), 'Triage sessions should be compiled');

  // Gated sections: allergies, medications, DOB, emergency contacts, care logs, nurse notes
  const expectedMsg = '[Consent required — data not included]';
  assert(result.patient_demographics.dob === expectedMsg, 'DOB should show consent warning');
  assert(result.patient_demographics.emergency_contacts === expectedMsg, 'Emergency contacts should show consent warning');
  assert(result.allergies === expectedMsg, 'Allergies should show consent warning');
  assert(result.medications === expectedMsg, 'Medications should show consent warning');
  assert(result.recent_events.care_logs === expectedMsg, 'Care logs should show consent warning');
  assert(result.recent_events.recent_nurse_notes === expectedMsg, 'Nurse notes should show consent warning');

  console.log('✅ Test Case 3: PASS\n');
}

// Execute tests
try {
  testEmptyHistory();
  testTruncationAndFilters();
  testConsentOmission();
  console.log('🎉 All compiler unit tests passed successfully!');
} catch (error) {
  console.error('❌ Tests failed with error:', error);
  process.exit(1);
}
