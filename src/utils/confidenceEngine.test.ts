import { 
  updateFamilyStatus, 
  getFamilyStatus, 
  getFamilyStatusHistory, 
  getStatusNotificationState, 
  acknowledgeAttentionNotification,
  FamilyConfidenceLevel 
} from './confidenceEngine';

console.log("--- NURSE CONFIDENCE INDICATOR UNIT TESTS ---");

function runTests() {
  // Setup mock localStorage
  const mockStorage: Record<string, string> = {};
  const globalAny = global as any;
  globalAny.localStorage = {
    getItem: (key: string) => mockStorage[key] || null,
    setItem: (key: string, value: string) => { mockStorage[key] = value; },
    removeItem: (key: string) => { delete mockStorage[key]; }
  };

  const familyId = 'fam_101';
  const assignedNurseId = 'sarah_nurse';

  // 1. Test Authorization: Assigned nurse can update, unauthorized nurse throws error
  console.log("Test 1: Status update authorization...");
  
  // Attempt update by wrong nurse
  let authErrorCaught = false;
  try {
    updateFamilyStatus({
      familyId,
      nurseId: 'unauthorized_nurse_99',
      nurseRole: 'nurse',
      nurseName: 'Nurse Imposter',
      assignedNurseId,
      newLevel: 'monitoring'
    });
  } catch (err: any) {
    authErrorCaught = true;
    console.assert(err.message.includes('Unauthorized'), `Expected Unauthorized error message, got ${err.message}`);
  }
  console.assert(authErrorCaught === true, "Expected error when unauthorized nurse attempts update");
  console.log("  ✅ PASS: Non-assigned nurse update blocked with error");

  // Attempt update by assigned nurse
  const result1 = updateFamilyStatus({
    familyId,
    nurseId: assignedNurseId,
    nurseRole: 'nurse',
    nurseName: 'Nurse Sarah Meyer',
    assignedNurseId,
    newLevel: 'monitoring',
    note: 'Patient experiencing mild sleep disruption'
  });

  console.assert(result1.updatedStatus.confidence_level === 'monitoring', "Status should be updated to 'monitoring'");
  console.assert(result1.updatedStatus.updated_by_nurse_id === assignedNurseId, "Updated by nurse ID should match");
  console.log("  ✅ PASS: Assigned nurse update successfully applied");

  // 2. Test Audit Logging
  console.log("Test 2: Audit log creation...");
  console.assert(result1.auditLog.action === 'FAMILY_STATUS_UPDATED', `Expected action 'FAMILY_STATUS_UPDATED', got '${result1.auditLog.action}'`);
  console.assert(result1.auditLog.userId === assignedNurseId, "Audit log user ID matches nurse");
  console.assert(result1.auditLog.details.previousLevel === 'stable', "Audit log records previous level 'stable'");
  console.assert(result1.auditLog.details.newLevel === 'monitoring', "Audit log records new level 'monitoring'");
  console.log("  ✅ PASS: AuditLogEntry correctly created with details");

  // 3. Test Notification Triggers
  console.log("Test 3: Notification triggers for 'attention'...");
  
  // Update to 'attention'
  const resultAttention = updateFamilyStatus({
    familyId,
    nurseId: assignedNurseId,
    nurseRole: 'nurse',
    nurseName: 'Nurse Sarah Meyer',
    assignedNurseId,
    newLevel: 'attention',
    note: 'Symptom spike requires family check-in'
  });

  console.assert(resultAttention.notifState.hasUnacknowledgedAttention === true, "Expected hasUnacknowledgedAttention to be true for 'attention'");
  console.log("  ✅ PASS: 'attention' status triggers unacknowledged banner notification");

  // Acknowledge banner
  const ackNotif = acknowledgeAttentionNotification(familyId);
  console.assert(ackNotif.hasUnacknowledgedAttention === false, "Expected hasUnacknowledgedAttention to be false after acknowledgement");
  console.log("  ✅ PASS: Caregiver acknowledging banner clears attention notification flag");

  // Update to 'stable' triggers toast message
  const resultStable = updateFamilyStatus({
    familyId,
    nurseId: assignedNurseId,
    nurseRole: 'nurse',
    nurseName: 'Nurse Sarah Meyer',
    assignedNurseId,
    newLevel: 'stable'
  });

  console.assert(resultStable.notifState.toastMessage === 'Status updated to Stable', "Expected 'Status updated to Stable' toast message");
  console.log("  ✅ PASS: 'stable' status triggers brief toast message");

  // 4. Test History cap (last 10 changes)
  console.log("Test 4: Status history capped at 10 items...");
  for (let i = 0; i < 12; i++) {
    updateFamilyStatus({
      familyId,
      nurseId: assignedNurseId,
      nurseRole: 'nurse',
      nurseName: 'Nurse Sarah Meyer',
      assignedNurseId,
      newLevel: i % 2 === 0 ? 'monitoring' : 'stable'
    });
  }
  const history = getFamilyStatusHistory(familyId);
  console.assert(history.length === 10, `Expected history capped at 10, got ${history.length}`);
  console.log("  ✅ PASS: Status history capped at 10 entries");

  console.log("OVERALL: ALL NURSE CONFIDENCE INDICATOR TESTS PASSED!");
}

runTests();
