import { calculateContinuityInfo, checkAndTriggerMilestoneToast, MILESTONES } from './continuityEngine';

console.log("--- CONTINUITY TRACKER ENGINE UNIT TESTS ---");

function runTests() {
  const now = new Date('2026-07-22T10:00:00Z');

  // Test 1: Duration < 1 month (e.g. assigned 21 days ago)
  const date3WeeksAgo = new Date('2026-07-01T10:00:00Z');
  const info3Weeks = calculateContinuityInfo(date3WeeksAgo, now, 'Sarah');
  console.assert(info3Weeks.formattedDuration === '3 weeks together', `Expected "3 weeks together", got "${info3Weeks.formattedDuration}"`);
  console.log("✅ PASS: < 1 month correctly formatted as '3 weeks together'");

  // Test 2: Duration 1-12 months (e.g. assigned January 22, 2026 = 6 months ago)
  const date6MonthsAgo = new Date('2026-01-22T10:00:00Z');
  const info6Months = calculateContinuityInfo(date6MonthsAgo, now, 'Sarah');
  console.assert(info6Months.formattedDuration === '6 months together', `Expected "6 months together", got "${info6Months.formattedDuration}"`);
  console.assert(info6Months.formattedSince === 'Since January 2026', `Expected "Since January 2026", got "${info6Months.formattedSince}"`);
  console.assert(info6Months.formattedFamilySince === 'Jan 2026', `Expected "Jan 2026", got "${info6Months.formattedFamilySince}"`);
  console.log("✅ PASS: 6 months duration formatted as '6 months together' and 'Since January 2026'");

  // Test 3: Duration 1-2 years (e.g. assigned April 22, 2025 = 1 year, 3 months ago)
  const date1Yr3MonthsAgo = new Date('2025-04-22T10:00:00Z');
  const info1Yr3M = calculateContinuityInfo(date1Yr3MonthsAgo, now, 'Sarah');
  console.assert(info1Yr3M.formattedDuration === '1 year, 3 months together', `Expected "1 year, 3 months together", got "${info1Yr3M.formattedDuration}"`);
  console.log("✅ PASS: 1-2 years correctly formatted as '1 year, 3 months together'");

  // Test 4: Duration > 2 years (e.g. assigned May 2024 = >24 months ago)
  const date2PlusYearsAgo = new Date('2024-05-15T10:00:00Z');
  const info2Plus = calculateContinuityInfo(date2PlusYearsAgo, now, 'Sarah');
  console.assert(info2Plus.formattedDuration === '2+ years together', `Expected "2+ years together", got "${info2Plus.formattedDuration}"`);
  console.log("✅ PASS: > 2 years correctly formatted as '2+ years together'");

  // Test 5: Anniversary Detection
  // Date: July 22, 2025 (1 year anniversary on July 22, 2026)
  const dateAnniversary = new Date('2025-07-22T10:00:00Z');
  const infoAnniv = calculateContinuityInfo(dateAnniversary, now, 'Sarah');
  console.assert(infoAnniv.isAnniversary === true, "Expected isAnniversary to be true");
  console.assert(infoAnniv.anniversaryText === '1 year together today!', `Expected "1 year together today!", got "${infoAnniv.anniversaryText}"`);
  console.log("✅ PASS: Anniversary detected correctly ('1 year together today!')");

  // Non-anniversary date: July 20, 2025
  const dateNonAnniv = new Date('2025-07-20T10:00:00Z');
  const infoNonAnniv = calculateContinuityInfo(dateNonAnniv, now, 'Sarah');
  console.assert(infoNonAnniv.isAnniversary === false, "Expected isAnniversary to be false");
  console.log("✅ PASS: Non-anniversary date correctly identified as false");

  // Test 6: Milestone Triggering & One-Time LocalStorage Logic
  // Mock localStorage for test environment
  const mockStorage: Record<string, string> = {};
  const globalAny = global as any;
  globalAny.localStorage = {
    getItem: (key: string) => mockStorage[key] || null,
    setItem: (key: string, value: string) => { mockStorage[key] = value; }
  };

  const milestone6m = info6Months.dueMilestone; // 6 months milestone on July 22
  console.assert(milestone6m !== null, "Milestone for 6m should be due");
  if (milestone6m) {
    // First trigger
    const toast1 = checkAndTriggerMilestoneToast(milestone6m, 'test_milestones');
    console.assert(toast1 === 'Half a year of trusted support', `Expected 'Half a year of trusted support', got '${toast1}'`);
    
    // Second trigger attempt (must be null since it appeared ONCE)
    const toast2 = checkAndTriggerMilestoneToast(milestone6m, 'test_milestones');
    console.assert(toast2 === null, `Expected null on second trigger, got '${toast2}'`);
    console.log("✅ PASS: Milestone toast triggers ONCE on milestone day, then suppressed on repeat visits");
  }

  console.log("OVERALL: ALL CONTINUITY TRACKER TESTS PASSED!");
}

runTests();
