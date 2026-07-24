export interface PriorityQueueFamily {
  id: string;
  name: string;
  anonymizedName: string;
  patientInitials: string;
  patientAge: number;
  erVerdictInLast24h: boolean;
  callNurseVerdictInLast24h: boolean;
  urgentCareLogExists: boolean;
  unacknowledgedLogsCount: number;
  missedMedsCount: number;
  slaStartedAt: string; // ISO string when SLA started (2 hours)
  lastContactAt: string; // ISO string of last nurse contact
  reviewedAt?: string; // ISO string if "Mark as Reviewed" clicked
}

export interface AuditLogEntry {
  id: string;
  familyId: string;
  familyName: string;
  action: string;
  timestamp: string;
  nurseName: string;
}

/**
 * Calculates priority score for a family based on deterministic guidelines:
 * - ER verdict in last 24h = +50 points
 * - CALL_NURSE verdict in last 24h = +30 points
 * - urgent_flag = true on any CareLogEntry = +20 points
 * - Unacknowledged CareLogEntry count x 5 points each
 * - Missed medication in last 24h = +10 points each
 * - Within 30 minutes of 2-hour SLA breach = +15 points
 * - Hours since last nurse contact x 2 points
 * - If "Mark as Reviewed" was pressed within the last 15 minutes, reduce score by 50%
 */
function safeDateMs(dateStr?: string, fallbackMs: number = Date.now()): number {
  if (!dateStr) return fallbackMs;
  const d = new Date(dateStr);
  return !isNaN(d.getTime()) ? d.getTime() : fallbackMs;
}

export function calculatePriorityScore(family: PriorityQueueFamily, now: Date = new Date()): number {
  let score = 0;

  // 1. ER verdict in last 24h = +50 points
  if (family.erVerdictInLast24h) {
    score += 50;
  }

  // 2. CALL_NURSE verdict in last 24h = +30 points
  if (family.callNurseVerdictInLast24h) {
    score += 30;
  }

  // 3. urgent_flag = true on any CareLogEntry = +20 points
  if (family.urgentCareLogExists) {
    score += 20;
  }

  // 4. Unacknowledged CareLogEntry count x 5 points each
  score += family.unacknowledgedLogsCount * 5;

  // 5. Missed medication in last 24h = +10 points each
  score += family.missedMedsCount * 10;

  // 6. Within 30 minutes of 2-hour SLA breach = +15 points
  // 2-hour SLA is 120 minutes.
  const elapsedMs = now.getTime() - safeDateMs(family.slaStartedAt, now.getTime());
  const elapsedMinutes = elapsedMs / (1000 * 60);
  const remainingMinutes = 120 - elapsedMinutes;
  
  if (remainingMinutes >= 0 && remainingMinutes <= 30) {
    score += 15;
  }

  // 7. Hours since last nurse contact x 2 points
  const lastContactMs = now.getTime() - safeDateMs(family.lastContactAt, now.getTime());
  const hoursSinceLastContact = Math.max(0, lastContactMs / (1000 * 60 * 60));
  score += hoursSinceLastContact * 2;

  // 8. Temporarily reduce score by 50% for 15 minutes after "Mark as Reviewed"
  if (family.reviewedAt) {
    const reviewedMs = now.getTime() - safeDateMs(family.reviewedAt, now.getTime());
    const reviewedMinutes = reviewedMs / (1000 * 60);
    if (reviewedMinutes >= 0 && reviewedMinutes < 15) {
      score = score * 0.5;
    }
  }

  return Math.round(score * 10) / 10;
}

/**
 * Get top 2 reasons for urgency score to display on the UI card
 */
export function getUrgencyReasons(family: PriorityQueueFamily, now: Date = new Date()): string[] {
  const reasons: { text: string; weight: number }[] = [];

  if (family.erVerdictInLast24h) {
    reasons.push({ text: "ER verdict in last 24h", weight: 50 });
  }
  if (family.callNurseVerdictInLast24h) {
    reasons.push({ text: "Call Nurse verdict in last 24h", weight: 30 });
  }
  if (family.urgentCareLogExists) {
    reasons.push({ text: "Urgent care log entry", weight: 20 });
  }
  if (family.unacknowledgedLogsCount > 0) {
    reasons.push({ 
      text: `${family.unacknowledgedLogsCount} unacknowledged care log${family.unacknowledgedLogsCount > 1 ? 's' : ''}`, 
      weight: family.unacknowledgedLogsCount * 5 
    });
  }
  if (family.missedMedsCount > 0) {
    reasons.push({ 
      text: `${family.missedMedsCount} missed medication${family.missedMedsCount > 1 ? 's' : ''}`, 
      weight: family.missedMedsCount * 10 
    });
  }

  const elapsedMs = now.getTime() - safeDateMs(family.slaStartedAt, now.getTime());
  const elapsedMinutes = elapsedMs / (1000 * 60);
  const remainingMinutes = 120 - elapsedMinutes;
  if (remainingMinutes >= 0 && remainingMinutes <= 30) {
    reasons.push({ text: `SLA breach in < ${Math.ceil(remainingMinutes)}m`, weight: 15 });
  } else if (remainingMinutes < 0) {
    reasons.push({ text: "SLA breached", weight: 15 });
  }

  const lastContactMs = now.getTime() - safeDateMs(family.lastContactAt, now.getTime());
  const hoursSinceLastContact = Math.max(0, lastContactMs / (1000 * 60 * 60));
  if (hoursSinceLastContact > 4) {
    reasons.push({ text: `No nurse contact for ${Math.floor(hoursSinceLastContact)}h`, weight: hoursSinceLastContact * 2 });
  }

  // Sort by weight descending and pick top 2
  return reasons
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 2)
    .map(r => r.text);
}

/**
 * Runs the unit tests suite for Priority Engine scoring logic
 */
export function runScoringTests(): { name: string; expected: number; actual: number; passed: boolean }[] {
  const baseTime = new Date('2026-07-21T12:00:00Z');

  const tests = [
    {
      name: "Test 1: ER Verdict scoring (+50 pts)",
      family: {
        id: 't1',
        name: 'Test Family 1',
        anonymizedName: 'Family #1111',
        patientInitials: 'A.A.',
        patientAge: 80,
        erVerdictInLast24h: true, // +50
        callNurseVerdictInLast24h: false,
        urgentCareLogExists: false,
        unacknowledgedLogsCount: 0,
        missedMedsCount: 0,
        slaStartedAt: baseTime.toISOString(), // 0 elapsed (remaining 120m, no SLA breach point)
        lastContactAt: baseTime.toISOString(), // 0 hours
      },
      expected: 50,
    },
    {
      name: "Test 2: Multiple missed meds scoring (2 missed = +20 pts)",
      family: {
        id: 't2',
        name: 'Test Family 2',
        anonymizedName: 'Family #2222',
        patientInitials: 'B.B.',
        patientAge: 75,
        erVerdictInLast24h: false,
        callNurseVerdictInLast24h: false,
        urgentCareLogExists: false,
        unacknowledgedLogsCount: 0,
        missedMedsCount: 2, // +20
        slaStartedAt: baseTime.toISOString(),
        lastContactAt: baseTime.toISOString(),
      },
      expected: 20,
    },
    {
      name: "Test 3: SLA breach boundary - within 30 min (+15 pts)",
      family: {
        id: 't3',
        name: 'Test Family 3',
        anonymizedName: 'Family #3333',
        patientInitials: 'C.C.',
        patientAge: 90,
        erVerdictInLast24h: false,
        callNurseVerdictInLast24h: false,
        urgentCareLogExists: false,
        unacknowledgedLogsCount: 0,
        missedMedsCount: 0,
        slaStartedAt: new Date(baseTime.getTime() - 100 * 60 * 1000).toISOString(), // 100m elapsed, 20m remaining (within 30m boundary!) -> +15
        lastContactAt: baseTime.toISOString(),
      },
      expected: 15,
    },
    {
      name: "Test 4: Combined complex scoring (ER + urgent log + 3 unack logs + SLA boundary + contact delay)",
      // ER verdict (+50)
      // Urgent care log (+20)
      // 3 unacknowledged logs x 5 (+15)
      // SLA breach 100m elapsed (+15)
      // last contact 10h ago x 2 (+20)
      // Total: 50 + 20 + 15 + 15 + 20 = 120
      family: {
        id: 't4',
        name: 'Test Family 4',
        anonymizedName: 'Family #4444',
        patientInitials: 'D.D.',
        patientAge: 88,
        erVerdictInLast24h: true, // +50
        callNurseVerdictInLast24h: false,
        urgentCareLogExists: true, // +20
        unacknowledgedLogsCount: 3, // +15
        missedMedsCount: 0,
        slaStartedAt: new Date(baseTime.getTime() - 100 * 60 * 1000).toISOString(), // +15
        lastContactAt: new Date(baseTime.getTime() - 10 * 60 * 60 * 1000).toISOString(), // 10 hours -> +20
      },
      expected: 120,
    },
    {
      name: "Test 5: Mark as Reviewed score reduction (50% reduction)",
      // ER verdict (+50)
      // Reviewed 5 minutes ago (active) -> score = 50 * 0.5 = 25
      family: {
        id: 't5',
        name: 'Test Family 5',
        anonymizedName: 'Family #5555',
        patientInitials: 'E.E.',
        patientAge: 85,
        erVerdictInLast24h: true, // +50
        callNurseVerdictInLast24h: false,
        urgentCareLogExists: false,
        unacknowledgedLogsCount: 0,
        missedMedsCount: 0,
        slaStartedAt: baseTime.toISOString(),
        lastContactAt: baseTime.toISOString(),
        reviewedAt: new Date(baseTime.getTime() - 5 * 60 * 1000).toISOString(), // reviewed 5m ago
      },
      expected: 25,
    }
  ];

  return tests.map(t => {
    const actual = calculatePriorityScore(t.family, baseTime);
    return {
      name: t.name,
      expected: t.expected,
      actual: actual,
      passed: Math.abs(actual - t.expected) < 0.1
    };
  });
}
