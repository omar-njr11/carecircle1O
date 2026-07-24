import { 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  onSnapshot, 
  deleteDoc, 
  query, 
  orderBy,
  serverTimestamp 
} from 'firebase/firestore';
import { db } from './firebase';
import { 
  CareProfile, 
  CareLogEntry, 
  MedicationReminder, 
  Message, 
  FamilyMember,
  CareChecklistTemplate,
  CareChecklistCompletion 
} from '../types';

// Helper to sanitize undefined values for Firestore
function cleanData<T extends object>(data: T): T {
  const sanitized = JSON.parse(JSON.stringify(data));
  return sanitized;
}

// ---------------- USER PROFILES ----------------
export function subscribeProfiles(userId: string, callback: (profiles: CareProfile[]) => void) {
  const colRef = collection(db, 'users', userId, 'profiles');
  return onSnapshot(colRef, (snapshot) => {
    const list: CareProfile[] = snapshot.docs.map(d => d.data() as CareProfile);
    callback(list);
  }, (err) => console.error('Error subscribing profiles:', err));
}

export async function saveProfileToFirestore(userId: string, profile: CareProfile) {
  if (!userId || !profile.patientId) return;
  const docRef = doc(db, 'users', userId, 'profiles', profile.patientId);
  await setDoc(docRef, cleanData(profile), { merge: true });
}

// ---------------- CARE LOGS ----------------
export function subscribeCareLogs(userId: string, callback: (logs: CareLogEntry[]) => void) {
  const colRef = collection(db, 'users', userId, 'careLogs');
  return onSnapshot(colRef, (snapshot) => {
    const list: CareLogEntry[] = snapshot.docs.map(d => d.data() as CareLogEntry);
    // Sort newest first
    list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    callback(list);
  }, (err) => console.error('Error subscribing care logs:', err));
}

export async function saveCareLogToFirestore(userId: string, entry: CareLogEntry) {
  if (!userId || !entry.id) return;
  const docRef = doc(db, 'users', userId, 'careLogs', entry.id);
  await setDoc(docRef, cleanData(entry), { merge: true });
}

export async function deleteCareLogFromFirestore(userId: string, logId: string) {
  if (!userId || !logId) return;
  const docRef = doc(db, 'users', userId, 'careLogs', logId);
  await deleteDoc(docRef);
}

// ---------------- REMINDERS ----------------
export function subscribeReminders(userId: string, callback: (reminders: MedicationReminder[]) => void) {
  const colRef = collection(db, 'users', userId, 'reminders');
  return onSnapshot(colRef, (snapshot) => {
    const list: MedicationReminder[] = snapshot.docs.map(d => d.data() as MedicationReminder);
    callback(list);
  }, (err) => console.error('Error subscribing reminders:', err));
}

export async function saveReminderToFirestore(userId: string, reminder: MedicationReminder) {
  if (!userId || !reminder.id) return;
  const docRef = doc(db, 'users', userId, 'reminders', reminder.id);
  await setDoc(docRef, cleanData(reminder), { merge: true });
}

export async function deleteReminderFromFirestore(userId: string, reminderId: string) {
  if (!userId || !reminderId) return;
  const docRef = doc(db, 'users', userId, 'reminders', reminderId);
  await deleteDoc(docRef);
}

// ---------------- MESSAGES ----------------
export function subscribeMessages(userId: string, callback: (messages: Message[]) => void) {
  const colRef = collection(db, 'users', userId, 'messages');
  return onSnapshot(colRef, (snapshot) => {
    const list: Message[] = snapshot.docs.map(d => d.data() as Message);
    callback(list);
  }, (err) => console.error('Error subscribing messages:', err));
}

export async function saveMessageToFirestore(userId: string, message: Message) {
  if (!userId || !message.id) return;
  const docRef = doc(db, 'users', userId, 'messages', message.id);
  await setDoc(docRef, cleanData(message), { merge: true });
}

// ---------------- FAMILY MEMBERS ----------------
export function subscribeFamilyMembers(userId: string, callback: (members: FamilyMember[]) => void) {
  const colRef = collection(db, 'users', userId, 'familyMembers');
  return onSnapshot(colRef, (snapshot) => {
    const list: FamilyMember[] = snapshot.docs.map(d => d.data() as FamilyMember);
    callback(list);
  }, (err) => console.error('Error subscribing family members:', err));
}

export async function saveFamilyMemberToFirestore(userId: string, member: FamilyMember) {
  if (!userId || !member.id) return;
  const docRef = doc(db, 'users', userId, 'familyMembers', member.id);
  await setDoc(docRef, cleanData(member), { merge: true });
}

// ---------------- CHECKLIST TEMPLATES & COMPLETIONS ----------------
export function subscribeChecklists(userId: string, callback: (templates: CareChecklistTemplate[]) => void) {
  const colRef = collection(db, 'users', userId, 'checklists');
  return onSnapshot(colRef, (snapshot) => {
    const list: CareChecklistTemplate[] = snapshot.docs.map(d => d.data() as CareChecklistTemplate);
    callback(list);
  }, (err) => console.error('Error subscribing checklists:', err));
}

export async function saveChecklistTemplateToFirestore(userId: string, template: CareChecklistTemplate) {
  if (!userId || !template.id) return;
  const docRef = doc(db, 'users', userId, 'checklists', template.id);
  await setDoc(docRef, cleanData(template), { merge: true });
}

export function subscribeCompletions(userId: string, callback: (completions: CareChecklistCompletion[]) => void) {
  const colRef = collection(db, 'users', userId, 'completions');
  return onSnapshot(colRef, (snapshot) => {
    const list: CareChecklistCompletion[] = snapshot.docs.map(d => d.data() as CareChecklistCompletion);
    callback(list);
  }, (err) => console.error('Error subscribing completions:', err));
}

export async function saveCompletionToFirestore(userId: string, completion: CareChecklistCompletion) {
  if (!userId || !completion.id) return;
  const docRef = doc(db, 'users', userId, 'completions', completion.id);
  await setDoc(docRef, cleanData(completion), { merge: true });
}

// ---------------- SEED INITIAL USER DATA IF NEW ----------------
export async function seedInitialFirestoreData(
  userId: string,
  initialProfiles: CareProfile[],
  initialReminders: MedicationReminder[],
  initialCareLogs: CareLogEntry[],
  initialMessages: Message[],
  initialFamilyMembers: FamilyMember[],
  initialChecklists: CareChecklistTemplate[]
) {
  if (!userId) return;

  const profilesSnap = await getDocs(collection(db, 'users', userId, 'profiles'));
  if (profilesSnap.empty) {
    for (const p of initialProfiles) {
      await saveProfileToFirestore(userId, p);
    }
  }

  const remindersSnap = await getDocs(collection(db, 'users', userId, 'reminders'));
  if (remindersSnap.empty) {
    for (const r of initialReminders) {
      await saveReminderToFirestore(userId, r);
    }
  }

  const logsSnap = await getDocs(collection(db, 'users', userId, 'careLogs'));
  if (logsSnap.empty) {
    for (const l of initialCareLogs) {
      await saveCareLogToFirestore(userId, l);
    }
  }

  const msgsSnap = await getDocs(collection(db, 'users', userId, 'messages'));
  if (msgsSnap.empty) {
    for (const m of initialMessages) {
      await saveMessageToFirestore(userId, m);
    }
  }

  const famSnap = await getDocs(collection(db, 'users', userId, 'familyMembers'));
  if (famSnap.empty) {
    for (const f of initialFamilyMembers) {
      await saveFamilyMemberToFirestore(userId, f);
    }
  }

  const chkSnap = await getDocs(collection(db, 'users', userId, 'checklists'));
  if (chkSnap.empty) {
    for (const c of initialChecklists) {
      await saveChecklistTemplateToFirestore(userId, c);
    }
  }
}
