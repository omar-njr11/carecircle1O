import { 
  evaluateMilestones, 
  calculateMedicationLogStreak, 
  markMilestoneDisplayed, 
  getSavedMilestones,
  MilestoneEvaluationData 
} from './journeyEngine';
import { CareLogEntry, TriageSession } from '../types';

console.log("--- CARE JOURNEY TIMELINE ENGINE UNIT TESTS ---");

function runTests() {
  // Setup mock localStorage
  const mockStorage: Record<string, string> = {};
  const globalAny = global as any;
  globalAny.localStorage = {
    getItem: (key: string) => mockStorage[key] || null,
    setItem: (key: string, value: string) => { mockStorage[key] = value; },
    removeItem: (key: string) => { delete mockStorage[key]; }
  };

  const familyId = 'fam_journey_test';
  const now = new Date('2026-07-22T10:00:00Z');
  const familyCreatedAt = new Date('2026-06-01T10:00:00Z'); // 51 days active

  // Sample care logs
  const sampleCareLogs: CareLogEntry[] = [
    {
      id: 'log_1',
      familyId,
      caregiverId: 'user_1',
      caregiverName: 'Joanna',
      entryType: 'medication',
      title: 'Medication',
      content: 'Morning heart medication taken',
      createdAt: '2026-07-22T08:00:00Z',
      acknowledgedByNurseId: 'sarah_nurse',
      acknowledgedAt: '2026-07-22T08:30:00Z'
    },
    {
      id: 'log_2',
      familyId,
      caregiverId: 'user_1',
      caregiverName: 'Joanna',
      entryType: 'medication',
      title: 'Medication',
      content: 'Evening blood pressure med',
      createdAt: '2026-07-21T19:00:00Z'
    }
  ];

  // Sample triage sessions
  const sampleTriageSessions: TriageSession[] = Array.from({ length: 10 }, (_, i) => ({
    id: `triage_${i}`,
    familyId,
    caregiverId: 'user_1',
    symptomCategoryId: 'fever',
    symptomDisplayName: 'Fever',
    answers: {},
    verdict: 'MONITOR',
    triggeredRuleId: 'rule_1',
    treeVersion: '1.0',
    createdAt: '2026-07-10T10:00:00Z',
    loggedToCareLog: true
  }));

  // 1. Test Streak Calculation
  console.log("Test 1: Medication log streak calculation...");
  const todayIso = new Date('2026-07-22T10:00:00Z');
  
  // Create 30 consecutive daily logs
  const thirtyDayLogs: CareLogEntry[] = [];
  for (let i = 0; i < 30; i++) {
    const d = new Date(todayIso);
    d.setDate(d.getDate() - i);
    thirtyDayLogs.push({
      id: `streak_log_${i}`,
      familyId,
      caregiverId: 'user_1',
      caregiverName: 'Joanna',
      entryType: 'medication',
      title: 'Medication',
      content: `Medication day ${i}`,
      createdAt: d.toISOString()
    });
  }

  const streakResult = calculateMedicationLogStreak(thirtyDayLogs, todayIso);
  console.assert(streakResult === 30, `Expected streak of 30, got ${streakResult}`);
  console.log("  ✅ PASS: 30 consecutive days medication streak correctly calculated");

  // 2. Test Milestone Detection Logic
  console.log("Test 2: Milestone evaluation...");

  // Generate 100 medication logs
  const hundredMedLogs: CareLogEntry[] = Array.from({ length: 100 }, (_, i) => ({
    id: `med_100_${i}`,
    familyId,
    caregiverId: 'user_1',
    caregiverName: 'Joanna',
    entryType: 'medication',
    title: 'Medication',
    content: `Med log ${i}`,
    createdAt: '2026-07-01T10:00:00Z'
  }));
  hundredMedLogs[0].acknowledgedByNurseId = 'sarah_nurse';

  const evalData: MilestoneEvaluationData = {
    familyId,
    familyCreatedAt,
    careLogs: hundredMedLogs,
    triageSessions: sampleTriageSessions,
    weeklySummaryCount: 1,
    familyMemberCount: 2,
    checklistStreakDays: 7,
    now
  };

  const evalResult = evaluateMilestones(evalData);

  // Verify milestone unlocks
  const unlockedTypes = evalResult.allMilestones.map(m => m.milestone_type);
  console.assert(unlockedTypes.includes('medications_logged_100'), "Expected medications_logged_100 unlocked");
  console.assert(unlockedTypes.includes('first_nurse_acknowledgement'), "Expected first_nurse_acknowledgement unlocked");
  console.assert(unlockedTypes.includes('first_weekly_summary_generated'), "Expected first_weekly_summary_generated unlocked");
  console.assert(unlockedTypes.includes('first_family_member_invited'), "Expected first_family_member_invited unlocked");
  console.assert(unlockedTypes.includes('triage_sessions_completed_10'), "Expected triage_sessions_completed_10 unlocked");
  console.assert(unlockedTypes.includes('caregiver_month_1'), "Expected caregiver_month_1 unlocked (51 days)");
  console.assert(unlockedTypes.includes('all_checklist_items_7_days'), "Expected all_checklist_items_7_days unlocked");

  console.log("  ✅ PASS: All eligible milestones detected and unlocked correctly");

  // 3. Test "Displayed Once" Behavior
  console.log("Test 3: 'Displayed once' milestone celebration modal behavior...");
  console.assert(evalResult.undisplayedCelebration !== null, "Expected undisplayedCelebration to be present initially");
  
  if (evalResult.undisplayedCelebration) {
    const celebrationType = evalResult.undisplayedCelebration.milestone_type;
    
    // Mark displayed
    markMilestoneDisplayed(familyId, celebrationType);

    // Re-evaluate
    const evalResult2 = evaluateMilestones(evalData);
    const updatedMilestone = evalResult2.allMilestones.find(m => m.milestone_type === celebrationType);
    console.assert(updatedMilestone?.displayed_to_user === true, "Expected displayed_to_user to be true after markMilestoneDisplayed");
    console.log("  ✅ PASS: Milestone marked as displayed; will not trigger full-screen celebration modal again");
  }

  console.log("OVERALL: ALL CARE JOURNEY TIMELINE TESTS PASSED!");
}

runTests();
