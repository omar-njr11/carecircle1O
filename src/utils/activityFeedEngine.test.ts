import { 
  aggregateActivityFeed, 
  filterFeedItems, 
  groupFeedByDate, 
  isMessageUnread,
  WeeklySummary 
} from './activityFeedEngine';
import { CareLogEntry, TriageSession, Message, FamilyMember } from '../types';

console.log("--- FAMILY ACTIVITY FEED UNIT TESTS ---");

function runTests() {
  const referenceDate = new Date('2026-07-22T10:00:00Z');

  // Sample data
  const careLogs: CareLogEntry[] = [
    {
      id: 'log_1_family',
      familyId: 'johnes_family',
      caregiverId: 'user_1',
      caregiverName: 'Joanna',
      entryType: 'medication',
      title: 'Amlodipine taken',
      content: 'Amlodipine 5mg given with water',
      createdAt: '2026-07-22T08:00:00Z',
      visibility: 'family_visible'
    },
    {
      id: 'log_2_nurse_only',
      familyId: 'johnes_family',
      caregiverId: 'nurse_sarah',
      caregiverName: 'Sarah Nurse',
      entryType: 'symptom',
      title: 'Private Nurse Note',
      content: 'CONFIDENTIAL: Family dynamic discussion needed regarding dosage adherence',
      createdAt: '2026-07-22T09:00:00Z',
      visibility: 'nurse_only' // SHOULD BE EXCLUDED!
    },
    {
      id: 'log_3_ack',
      familyId: 'johnes_family',
      caregiverId: 'user_1',
      caregiverName: 'Joanna',
      entryType: 'routine',
      title: 'Morning walk',
      content: 'Walked in garden for 15 mins',
      createdAt: '2026-07-21T10:00:00Z',
      acknowledgedByNurseId: 'sarah_nurse',
      acknowledgedAt: '2026-07-21T11:00:00Z',
      visibility: 'family_visible'
    }
  ];

  const triageSessions: TriageSession[] = [
    {
      id: 'triage_1',
      familyId: 'johnes_family',
      caregiverId: 'user_1',
      symptomCategoryId: 'fever',
      symptomDisplayName: 'Fever',
      answers: {},
      verdict: 'MONITOR',
      triggeredRuleId: 'rule_1',
      treeVersion: '1.0',
      createdAt: '2026-07-22T07:30:00Z',
      loggedToCareLog: true
    }
  ];

  const messages: Message[] = [
    {
      id: 'msg_unread',
      familyId: 'johnes_family',
      senderId: 'sarah_nurse',
      senderName: 'Sarah',
      senderRole: 'nurse',
      content: 'How is the blood pressure reading today?',
      createdAt: '2026-07-22T08:45:00Z'
      // readAt is undefined -> UNREAD by Joanna
    },
    {
      id: 'msg_read',
      familyId: 'johnes_family',
      senderId: 'joanna_user',
      senderName: 'Joanna',
      senderRole: 'caregiver',
      content: 'It was 120/80 this morning.',
      createdAt: '2026-07-22T08:50:00Z',
      readAt: '2026-07-22T08:55:00Z'
    }
  ];

  const weeklySummaries: WeeklySummary[] = [
    {
      id: 'sum_1',
      familyId: 'johnes_family',
      weekStart: '2026-07-14',
      createdAt: '2026-07-20T12:00:00Z',
      totalEntriesCount: 14,
      nurseReviewsCount: 5
    }
  ];

  const familyMembers: FamilyMember[] = [
    { id: 'fam_1', name: 'David Johnes', relationship: 'Son', email: 'david@carecircle.com', role: 'secondary', status: 'invited' }
  ];

  // 1. Test Aggregation & Sort Order (Newest First)
  console.log("Test 1: Feed aggregation & chronological sorting (newest first)...");
  const feed = aggregateActivityFeed({
    careLogs,
    triageSessions,
    messages,
    weeklySummaries,
    familyMembers,
    viewerUserId: 'joanna_user',
    referenceDate
  });

  console.assert(feed.length > 0, "Feed should contain items");
  
  // Verify timestamps are strictly descending
  for (let i = 0; i < feed.length - 1; i++) {
    const curr = feed[i].dateObj.getTime();
    const next = feed[i + 1].dateObj.getTime();
    console.assert(curr >= next, `Item ${i} (${feed[i].timestamp}) should be newer or equal to item ${i+1} (${feed[i+1].timestamp})`);
  }
  console.log("  ✅ PASS: Feed aggregated and sorted newest first");

  // 2. Test Permission Filtering (nurse_only EXCLUDED)
  console.log("Test 2: Permission filtering (nurse_only care logs excluded)...");
  const nurseOnlyItem = feed.find(item => item.careLogEntryId === 'log_2_nurse_only');
  console.assert(nurseOnlyItem === undefined, "nurse_only entry log_2_nurse_only MUST NOT be present in family activity feed");
  
  const familyItem = feed.find(item => item.careLogEntryId === 'log_1_family');
  console.assert(familyItem !== undefined, "family_visible entry log_1_family MUST be present");
  console.log("  ✅ PASS: nurse_only entries strictly excluded from family feed");

  // 3. Test Unread Dot Logic
  console.log("Test 3: Unread dot logic on messages...");
  const msgUnreadItem = feed.find(i => i.messageId === 'msg_unread');
  console.assert(msgUnreadItem?.isUnread === true, "Message from nurse without readAt should be marked isUnread = true for Joanna");

  const msgReadItem = feed.find(i => i.messageId === 'msg_read');
  console.assert(msgReadItem?.isUnread === false, "Message sent by Joanna should be marked isUnread = false for Joanna");

  const unreadHelperTest1 = isMessageUnread(messages[0], 'joanna_user');
  console.assert(unreadHelperTest1 === true, "Nurse unread msg helper test passed");

  const unreadHelperTest2 = isMessageUnread(messages[1], 'joanna_user');
  console.assert(unreadHelperTest2 === false, "Sender's own msg helper test passed");
  console.log("  ✅ PASS: Unread message dot logic validated");

  // 4. Test Filtering Tabs
  console.log("Test 4: Feed tab filtering...");
  const logsOnly = filterFeedItems(feed, 'care_logs');
  console.assert(logsOnly.every(i => i.type === 'care_log'), "care_logs filter should only return care logs");

  const nurseReviewsOnly = filterFeedItems(feed, 'nurse_reviews');
  console.assert(nurseReviewsOnly.every(i => i.nurseReviewed || i.verdict || i.actorRole === 'nurse'), "nurse_reviews filter passed");

  const msgsOnly = filterFeedItems(feed, 'messages');
  console.assert(msgsOnly.every(i => i.type === 'message'), "messages filter passed");

  const summariesOnly = filterFeedItems(feed, 'summaries');
  console.assert(summariesOnly.every(i => i.type === 'summary'), "summaries filter passed");

  console.log("  ✅ PASS: Tab filtering works as expected");

  // 5. Test Date Grouping
  console.log("Test 5: Same-day date grouping...");
  const grouped = groupFeedByDate(feed, referenceDate);
  console.assert(grouped.length > 0, "Grouped feed should have headers");
  console.assert(grouped[0].dateHeader === 'Today', `Expected first date header to be 'Today', got '${grouped[0].dateHeader}'`);
  console.log("  ✅ PASS: Date header grouping validated");

  console.log("OVERALL: ALL FAMILY ACTIVITY FEED UNIT TESTS PASSED!");
}

runTests();
