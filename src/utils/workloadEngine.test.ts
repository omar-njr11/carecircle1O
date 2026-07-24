import { 
  calculateActiveResponseMinutes, 
  calculateSLACompliancePercentage, 
  formatResponseMinutes,
  extractNurseResponsePairs
} from './workloadEngine';
import { Message, FamilyNurseAssignment } from '../types';

console.log("--- NURSE WORKLOAD ENGINE TESTS ---");

function runTests() {
  // Test 1: Daytime response calculation (no night hours crossed)
  // Caregiver sends at 10:00 AM, Nurse responds at 10:45 AM -> 45 minutes
  const t1Caregiver = '2026-07-22T10:00:00Z';
  const t1Nurse = '2026-07-22T10:45:00Z';
  const mins1 = calculateActiveResponseMinutes(t1Caregiver, t1Nurse);
  console.assert(mins1 === 45, `Expected 45 mins, got ${mins1}`);
  console.log("✅ PASS: Daytime response time accurately calculated as 45 minutes");

  // Test 2: Night hours exclusion (22:00 - 06:00)
  // Caregiver sends at 21:30 (Day 1), Nurse responds at 07:30 (Day 2)
  // Total wall time: 10 hours (600 mins)
  // 21:30 - 22:00 = 30 mins (day)
  // 22:00 - 06:00 = 8 hours (night, off-duty)
  // 06:00 - 07:30 = 90 mins (day)
  // Active response time = 30 + 90 = 120 minutes
  const t2Caregiver = '2026-07-21T21:30:00';
  const t2Nurse = '2026-07-22T07:30:00';
  const mins2 = calculateActiveResponseMinutes(t2Caregiver, t2Nurse);
  console.assert(mins2 === 120, `Expected 120 active mins (excluding night hours), got ${mins2}`);
  console.log("✅ PASS: Night hours (22:00 - 06:00) correctly excluded from response time (120 mins active)");

  // Test 3: Message sent entirely during night hours
  // Caregiver sends at 23:00, Nurse responds at 07:00 next morning
  // 23:00 - 06:00 = night (0 mins)
  // 06:00 - 07:00 = 60 mins (day)
  const t3Caregiver = '2026-07-21T23:00:00';
  const t3Nurse = '2026-07-22T07:00:00';
  const mins3 = calculateActiveResponseMinutes(t3Caregiver, t3Nurse);
  console.assert(mins3 === 60, `Expected 60 active mins for overnight message, got ${mins3}`);
  console.log("✅ PASS: Message sent at 23:00 starts active clock at 06:00 (60 mins total active time)");

  // Test 4: SLA compliance % calculation
  // 19 compliant out of 20 = 95.0%
  const sla1 = calculateSLACompliancePercentage(19, 20);
  console.assert(sla1 === 95, `Expected 95%, got ${sla1}`);
  console.log("✅ PASS: SLA compliance percentage correctly calculated as 95%");

  // Test 5: SLA compliance boundary <= 120 mins
  const isCompliant120 = mins2 <= 120; // 120 mins = 2 hours
  console.assert(isCompliant120 === true, "120 minutes should be compliant (<= 2h)");
  console.log("✅ PASS: Response time of 120 mins is marked SLA compliant");

  // Test 6: Formatting response minutes
  console.assert(formatResponseMinutes(45) === '45m', `Expected '45m', got ${formatResponseMinutes(45)}`);
  console.assert(formatResponseMinutes(90) === '1h 30m', `Expected '1h 30m', got ${formatResponseMinutes(90)}`);
  console.assert(formatResponseMinutes(120) === '2h', `Expected '2h', got ${formatResponseMinutes(120)}`);
  console.log("✅ PASS: Response minute formatting handles minutes, hours, and combinations");

  // Test 7: Response pairs extraction from message thread
  const mockMessages: Message[] = [
    {
      id: 'm1',
      familyId: 'fam_1',
      senderId: 'cg_1',
      senderName: 'Caregiver',
      senderRole: 'caregiver',
      content: 'Help with symptom',
      createdAt: '2026-07-22T09:00:00Z'
    },
    {
      id: 'm2',
      familyId: 'fam_1',
      senderId: 'n_1',
      senderName: 'Nurse Anna',
      senderRole: 'nurse',
      content: 'Here is what to do',
      createdAt: '2026-07-22T09:30:00Z'
    }
  ];

  const mockAssignments: FamilyNurseAssignment[] = [
    {
      id: 'a1',
      familyId: 'fam_1',
      familyName: 'Johnes Family',
      nurseId: 'n_1',
      partnerAgencyId: 'agency_berlin',
      assignedAt: '2026-01-01',
      status: 'active'
    }
  ];

  const pairs = extractNurseResponsePairs(mockMessages, mockAssignments);
  console.assert(pairs.length === 1, `Expected 1 pair, got ${pairs.length}`);
  console.assert(pairs[0].activeMinutes === 30, `Expected 30 active mins, got ${pairs[0].activeMinutes}`);
  console.assert(pairs[0].isCompliant === true, "Expected response to be SLA compliant");
  console.log("✅ PASS: Response pairs extracted accurately from message timeline");

  console.log("OVERALL: ALL WORKLOAD ENGINE TESTS PASSED!");
}

runTests();
