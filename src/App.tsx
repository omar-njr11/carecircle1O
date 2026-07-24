import React, { useState, useEffect, useRef } from 'react';
import { 
  Menu,
  Home, 
  History, 
  Users, 
  Settings, 
  LogOut,
  Stethoscope,
  Check,
  ListTodo,
  Trophy,
  User,
  Bell,
  Pill
} from 'lucide-react';
import { 
  CareLogEntry, 
  Message, 
  MedicationReminder, 
  FamilyMember, 
  CareProfile,
  CareChecklistTemplate,
  CareChecklistCompletion
} from './types';
import { createDefaultChecklistTemplates } from './data/defaultChecklists';
import { getTodayDateKey } from './utils/checklistEngine';
import { recalculateAllSmartReminders } from './utils/medicationSmartEngine';
import { syncChecklistTemplatesWithReminders, syncReminderToChecklist } from './utils/medicationSync';
import Login from './components/Login';
import HomeDashboard from './components/HomeDashboard';
import SymptomTriage from './components/SymptomTriage';
import CareLog from './components/CareLog';
import PatientProfile from './components/PatientProfile';
import CareProgressionSummary from './components/CareProgressionSummary';
import NursePortal from './components/NursePortal';
import ExportReport from './components/ExportReport';
import SettingsTab from './components/SettingsTab';
import DailyCareChecklist from './components/DailyCareChecklist';
import NurseWorkloadDashboard from './components/NurseWorkloadDashboard';
import NurseProfile from './components/NurseProfile';
import CareJourneyView, { MilestoneCelebrationModal } from './components/CareJourneyView';
import UserProfile from './components/UserProfile';
import HamburgerDrawer from './components/HamburgerDrawer';
import MedicationTracker from './components/MedicationTracker';
import { CareCircleLogo, translations } from './lib/constants';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './lib/firebase';
import {
  subscribeProfiles,
  saveProfileToFirestore,
  subscribeCareLogs,
  saveCareLogToFirestore,
  subscribeReminders,
  saveReminderToFirestore,
  subscribeMessages,
  saveMessageToFirestore,
  subscribeFamilyMembers,
  saveFamilyMemberToFirestore,
  subscribeChecklists,
  saveChecklistTemplateToFirestore,
  subscribeCompletions,
  saveCompletionToFirestore,
  seedInitialFirestoreData
} from './lib/firestoreService';

// Initial Mock Seed Data
const initialProfile: CareProfile = {
  patientId: 'patient_1',
  familyId: 'johnes_family',
  patientName: 'Clara Johnes',
  patientAge: 78,
  chronicConditions: ['Mild-to-Moderate Dementia', 'Hypertension (Stable)', 'Osteoarthritis'],
  allergies: ['Penicillin', 'Sulfa Drugs'],
  medications: [
    { name: 'Donepezil', dose: '5mg', frequency: 'Once daily (morning)' },
    { name: 'Amlodipine', dose: '5mg', frequency: 'Once daily (evening)' },
    { name: 'Calcium + D3', dose: '600mg', frequency: 'Once daily' }
  ],
  medicalFiles: [
    { id: 'f_1', name: 'Brain MRI Scan - Neurologist Berlin.pdf', date: '14.01.2026', type: 'MRI Scan' },
    { id: 'f_2', name: 'Thyroid Blood Panel Results.pdf', date: '05.05.2026', type: 'Lab Report' },
    { id: 'f_3', name: 'GP Cardiology Discharger Letter.pdf', date: '22.06.2026', type: 'Clinical Letter' }
  ]
};

const todayIsoDate = new Date().toISOString().split('T')[0];
const takenTimeSeed = new Date();
takenTimeSeed.setHours(8, 22, 0, 0);

const initialRemindersRaw: MedicationReminder[] = [
  { 
    id: 'rem_1', 
    familyId: 'johnes_family', 
    medName: 'Donepezil', 
    dose: '5mg', 
    timeOfDay: '08:15', 
    scheduledDate: todayIsoDate,
    status: 'upcoming',
    taken: false,
    takenAt: null,
    contextNote: 'Take with morning breakfast',
    active: true
  },
  { 
    id: 'rem_2', 
    familyId: 'johnes_family', 
    medName: 'Metformin', 
    dose: '500mg', 
    timeOfDay: '12:30', 
    scheduledDate: todayIsoDate,
    status: 'due',
    taken: false,
    takenAt: null,
    contextNote: 'Take midday with lunch',
    active: true
  },
  { 
    id: 'rem_3', 
    familyId: 'johnes_family', 
    medName: 'Ramipril', 
    dose: '2.5mg', 
    timeOfDay: '17:00', 
    scheduledDate: todayIsoDate,
    status: 'upcoming',
    taken: false,
    takenAt: null,
    contextNote: 'Take in late afternoon',
    active: true
  },
  { 
    id: 'rem_4', 
    familyId: 'johnes_family', 
    medName: 'Amlodipine', 
    dose: '5mg', 
    timeOfDay: '19:00', 
    scheduledDate: todayIsoDate,
    status: 'upcoming',
    taken: false,
    takenAt: null,
    contextNote: 'Take with evening dinner',
    active: true
  }
];

// Helper to generate 14 days of realistic historical medication log entries
const generateSeedMedicationLogs = (): CareLogEntry[] => {
  const logs: CareLogEntry[] = [];
  const now = new Date();

  for (let i = 1; i <= 12; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    d.setHours(8, 15, 0, 0); // 08:15 AM
    logs.push({
      id: `log_seed_med_${i}`,
      familyId: 'johnes_family',
      caregiverId: 'joanna_user',
      caregiverName: 'Joanna (Primary)',
      entryType: 'medication',
      title: 'Medication: Donepezil',
      content: 'Donepezil 5mg taken',
      createdAt: d.toISOString()
    });
  }

  for (let i = 1; i <= 8; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    d.setHours(19, 0, 0, 0); // 19:00 PM
    logs.push({
      id: `log_seed_aml_${i}`,
      familyId: 'johnes_family',
      caregiverId: 'joanna_user',
      caregiverName: 'Joanna (Primary)',
      entryType: 'medication',
      title: 'Medication: Amlodipine',
      content: 'Amlodipine 5mg taken',
      createdAt: d.toISOString()
    });
  }

  return logs;
};

const initialLogs: CareLogEntry[] = [
  ...generateSeedMedicationLogs(),
  {
    id: 'log_1',
    familyId: 'johnes_family',
    caregiverId: 'joanna_user',
    caregiverName: 'Joanna (Primary)',
    entryType: 'routine',
    title: 'Morning Routine Complete',
    content: 'Mom woke up in a pleasant mood. Assisted her with light stretching and walking to the dining table. Vital signs recorded as stable.',
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    acknowledgedByNurseId: 'sarah_nurse',
    acknowledgedAt: '08:45 AM'
  },
  {
    id: 'log_2',
    familyId: 'johnes_family',
    caregiverId: 'joanna_user',
    caregiverName: 'Joanna (Primary)',
    entryType: 'symptom',
    title: 'Mild Disorientation observed',
    content: 'Mom had a brief moment of disorientation asking if her sister Clara was visiting today. Resolved after gentle redirection and some sips of water.',
    createdAt: new Date(Date.now() - 1800000).toISOString(),
    urgent: true
  },
  {
    id: 'log_weber_1',
    familyId: 'weber_family',
    caregiverId: 'markus_weber',
    caregiverName: 'Markus Weber',
    entryType: 'symptom',
    title: 'Blood Sugar Stable',
    content: 'Heinrich blood sugar recorded at 110 mg/dL post breakfast. Fluid intake target on track.',
    createdAt: new Date(Date.now() - 7200000).toISOString()
  },
  {
    id: 'log_schmidt_1',
    familyId: 'schmidt_family',
    caregiverId: 'elena_schmidt',
    caregiverName: 'Elena Schmidt',
    entryType: 'symptom',
    title: 'Confusion on Medication Lock',
    content: 'Martha attempted to access memantine early. Smart strip lock secured dose safely.',
    createdAt: new Date(Date.now() - 9000000).toISOString(),
    urgent: true
  }
];

const initialReminders: MedicationReminder[] = recalculateAllSmartReminders(initialRemindersRaw, initialLogs);

const initialMessages: Message[] = [
  {
    id: 'msg_1',
    familyId: 'johnes_family',
    senderId: 'joanna_user',
    senderName: 'Joanna',
    senderRole: 'caregiver',
    type: 'text',
    content: 'Hi Nurse Sarah, Clara slept well last night and took her morning breakfast.',
    createdAt: 'Today, 08:35 AM'
  },
  {
    id: 'msg_voice_caregiver',
    familyId: 'johnes_family',
    senderId: 'joanna_user',
    senderName: 'Joanna',
    senderRole: 'caregiver',
    type: 'voice',
    content: 'Voice message: Morning vitals and hydration update',
    mediaUrl: 'data:audio/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwEAAAAAABy4AJ1mA2fssC64AJuCAU30gU21gU24AE24AJe3gQF13AG3ABy4AJ1mA2fssA==',
    duration: 7,
    voiceDuration: 7,
    waveform: [40, 65, 90, 75, 50, 80, 95, 60, 40, 70, 55, 85, 45, 65],
    attachmentType: 'voice',
    createdAt: 'Today, 08:37 AM'
  },
  {
    id: 'msg_photo_nurse',
    familyId: 'johnes_family',
    senderId: 'sarah_nurse',
    senderName: 'Nurse Sarah',
    senderRole: 'nurse',
    type: 'photo',
    content: 'Updated medication schedule chart for Clara this week.',
    caption: 'Updated medication schedule chart for Clara this week.',
    mediaUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&q=80&w=600',
    attachmentType: 'photo',
    attachmentUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&q=80&w=600',
    createdAt: 'Today, 08:40 AM'
  },
  {
    id: 'msg_text_caregiver',
    familyId: 'johnes_family',
    senderId: 'joanna_user',
    senderName: 'Joanna',
    senderRole: 'caregiver',
    type: 'text',
    content: 'Thank you Nurse Sarah, Clara is feeling much better after taking her medication.',
    createdAt: 'Today, 08:42 AM'
  },
  {
    id: 'msg_2',
    familyId: 'johnes_family',
    senderId: 'sarah_nurse',
    senderName: 'Nurse Sarah',
    senderRole: 'nurse',
    type: 'text',
    content: "Good morning Joanna! That's wonderful news. Keep an eye on her hydration today, as dehydration is a common trigger for morning fatigue.",
    createdAt: 'Today, 08:45 AM',
    readAt: 'Today, 08:47 AM'
  },
  {
    id: 'msg_weber_1',
    familyId: 'weber_family',
    senderId: 'markus_weber',
    senderName: 'Markus Weber',
    senderRole: 'caregiver',
    type: 'text',
    content: "Good morning Nurse Sarah, Heinrich's blood sugar this morning was 110 mg/dL. He took his morning Torsemide.",
    createdAt: 'Today, 08:10 AM'
  },
  {
    id: 'msg_weber_2',
    familyId: 'weber_family',
    senderId: 'sarah_nurse',
    senderName: 'Nurse Sarah',
    senderRole: 'nurse',
    type: 'text',
    content: "Excellent readings Markus! Thanks for keeping his daily logs updated. Let me know if his evening weight fluctuates.",
    createdAt: 'Today, 08:25 AM'
  },
  {
    id: 'msg_schmidt_1',
    familyId: 'schmidt_family',
    senderId: 'elena_schmidt',
    senderName: 'Elena Schmidt',
    senderRole: 'caregiver',
    type: 'text',
    content: "Hello Nurse Sarah, Martha seemed a bit confused this morning regarding her memantine dosage. I used the smart medication strip lock.",
    createdAt: 'Today, 07:50 AM'
  },
  {
    id: 'msg_schmidt_2',
    familyId: 'schmidt_family',
    senderId: 'sarah_nurse',
    senderName: 'Nurse Sarah',
    senderRole: 'nurse',
    type: 'text',
    content: "Good job utilizing the smart lock Elena. Please keep monitoring her closely and reach out if she shows any increased agitation.",
    createdAt: 'Today, 08:15 AM'
  }
];

const initialFamily: FamilyMember[] = [
  { id: 'fam_1', name: 'Joanna Johnes', relationship: 'Daughter (Primary)', email: 'joanna@carecircle.com', role: 'primary', status: 'active' },
  { id: 'fam_2', name: 'David Johnes', relationship: 'Son (Sibling)', email: 'david@carecircle.com', role: 'secondary', status: 'active' },
  { id: 'fam_3', name: 'Clara Miller', relationship: 'Sister (Aunt)', email: 'clara@carecircle.com', role: 'secondary', status: 'invited' }
];

export default function App() {
  // Authentication State
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [userEmail, setUserEmail] = useState<string>('');
  const [currentUid, setCurrentUid] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<any>(() => {
    const saved = localStorage.getItem('carecircle_current_user');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return {
      name: 'Joanna Johnes',
      email: 'joanna@carecircle.com',
      photoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200'
    };
  });

  // Preference Settings States
  const [lang, setLang] = useState<'en' | 'de'>('en');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  const [nursePhotoUrl, setNursePhotoUrl] = useState<string>(() => {
    return localStorage.getItem('carecircle_nurse_photo_url') || 'https://lh3.googleusercontent.com/aida-public/AB6AXuBJNjRpfhxMuP0qnfT3byPe9EWqbuT5e1q0GWbxx2S2JyGjc0tXG8OdDCOIsjspd_Ez7r4ifPtQvxCmK4s7dYLM6R2SbLMDVPKDjR0L2rmCBk8munNOr2OrbLGYeT6-OnYkTjL6BEuA1TqQU5n35ghUVmproOAJr-vwrrOTqui9qTVROowmU17QtUewo32lvhf2r0veo5mJellVQClzSx8AZM4wL1BWX4P-u6SHfXDjKHIMsQscJHely23hFm7fLmajcGncfelzjA';
  });

  const handleUpdateNursePhoto = (newPhotoUrl: string) => {
    setNursePhotoUrl(newPhotoUrl);
    localStorage.setItem('carecircle_nurse_photo_url', newPhotoUrl);
  };

  // Navigation / Views states
  const [currentViewMode, setCurrentViewMode] = useState<'caregiver' | 'nurse_portal' | 'workload_dashboard'>('caregiver');
  const [activeTab, setActiveTab] = useState<string>('home');
  const [isTriaging, setIsTriaging] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [showProfile, setShowProfile] = useState<boolean>(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [showNotifications, setShowNotifications] = useState<boolean>(false);
  const [initialNurseMessage, setInitialNurseMessage] = useState<string>('');

  // App-wide Mock Data States with Multi-Patient Support
  const [profiles, setProfiles] = useState<CareProfile[]>([
    { ...initialProfile, patientId: 'patient_1' },
    {
      familyId: 'johnes_family',
      patientId: 'patient_2',
      patientName: 'Heinrich Johnes',
      patientAge: 82,
      patientAvatarUrl: 'https://lh3.googleusercontent.com/aida-public/AB6AXuDQq0nK8pP74D4T4M9H9N9P9Q9R9S9T9U9V9W9X9Y9Z',
      chronicConditions: ['Type 2 Diabetes (Stable)', 'Mild Heart Failure (NYHA Class I)'],
      allergies: ['Aspirin', 'Iodine Contrast'],
      medications: [
        { name: 'Metformin', dose: '1000mg', frequency: 'Twice daily with meals' },
        { name: 'Ramipril', dose: '2.5mg', frequency: 'Once daily (evening)' }
      ],
      medicalFiles: []
    }
  ]);
  const [activePatientId, setActivePatientId] = useState<string>('patient_1');
  const careProfile = profiles.find(p => p.patientId === activePatientId) || profiles[0];

  useEffect(() => {
    localStorage.setItem('carecircle_custom_profiles', JSON.stringify(profiles));
  }, [profiles]);

  const [reminders, setReminders] = useState<MedicationReminder[]>(initialReminders);
  const [careLogs, setCareLogs] = useState<CareLogEntry[]>(initialLogs);
  const [messages, setMessages] = useState<Message[]>(() => {
    const saved = localStorage.getItem('chat_backup_johnes_family');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const hasPhoto = parsed.some(m => m.type === 'photo' || m.attachmentType === 'photo');
          if (hasPhoto) return parsed;
        }
      } catch (e) {}
    }
    return initialMessages;
  });

  useEffect(() => {
    localStorage.setItem('chat_backup_johnes_family', JSON.stringify(messages));
  }, [messages]);

  useEffect(() => {
    const fetchMessages = async () => {
      try {
        const activeFamilyId = careProfile?.familyId || localStorage.getItem('carecircle_family_id') || 'johnes_family';
        const res = await fetch(`/api/messages?familyId=${activeFamilyId}`);
        if (res.ok) {
          const apiMsgs = await res.json();
          if (Array.isArray(apiMsgs) && apiMsgs.length > 0) {
            setMessages(apiMsgs);
          }
        }
      } catch (e) {}
    };

    fetchMessages();
    const interval = setInterval(fetchMessages, 3000);
    return () => clearInterval(interval);
  }, [activePatientId, careProfile?.familyId]);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>(initialFamily);

  // Daily Care Checklist State & Persistence
  const [checklistTemplates, setChecklistTemplates] = useState<CareChecklistTemplate[]>(() => {
    const defaultTpls = createDefaultChecklistTemplates('johnes_family');
    const saved = localStorage.getItem('carecircle_checklist_templates');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return syncChecklistTemplatesWithReminders(parsed, initialReminders);
      } catch (e) {}
    }
    return syncChecklistTemplatesWithReminders(defaultTpls, initialReminders);
  });

  const [checklistCompletions, setChecklistCompletions] = useState<CareChecklistCompletion[]>(() => {
    // Reset completions on sync update so checklist starts completely clean
    localStorage.removeItem('carecircle_checklist_completions');
    return [];
  });

  // Keep checklist templates synced whenever medication reminders change
  useEffect(() => {
    setChecklistTemplates(prev => syncChecklistTemplatesWithReminders(prev, reminders));
  }, [reminders]);

  useEffect(() => {
    localStorage.setItem('carecircle_checklist_templates', JSON.stringify(checklistTemplates));
  }, [checklistTemplates]);

  useEffect(() => {
    localStorage.setItem('carecircle_checklist_completions', JSON.stringify(checklistCompletions));
  }, [checklistCompletions]);

  // Real-time Nurse Notifications State
  const [nurseNotifications, setNurseNotifications] = useState<any[]>([
    {
      id: 'n_1',
      patientId: 'patient_1',
      patientName: 'Clara Johnes',
      message: 'Caregiver connected. Active care circle is live.',
      timestamp: 'Today, 08:30 AM',
      read: false
    }
  ]);

  // Caregiver Notifications State & Persistence (Requirement A)
  const [caregiverNotifications, setCaregiverNotifications] = useState<any[]>(() => {
    const saved = localStorage.getItem('carecircle_caregiver_notifications');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [
      {
        id: 'cg_notif_1',
        title: 'Medication due',
        message: 'Donepezil 5mg is due now',
        createdAt: 'Today, 08:15 AM',
        read: false,
        type: 'medication'
      },
      {
        id: 'cg_notif_2',
        title: 'Nurse acknowledged',
        message: 'Nurse Sarah Meyer reviewed your care log entry',
        createdAt: 'Today, 08:45 AM',
        read: false,
        type: 'nurse_ack'
      },
      {
        id: 'cg_notif_3',
        title: 'Status update',
        message: "Your family's status changed to Monitoring",
        createdAt: 'Yesterday, 04:30 PM',
        read: true,
        type: 'status_update'
      },
      {
        id: 'cg_notif_4',
        title: 'Weekly summary',
        message: 'Your weekly summary is ready',
        createdAt: '3 days ago',
        read: true,
        type: 'summary'
      }
    ];
  });

  useEffect(() => {
    localStorage.setItem('carecircle_caregiver_notifications', JSON.stringify(caregiverNotifications));
  }, [caregiverNotifications]);

  // Firebase Auth & Firestore Subscription Listener
  useEffect(() => {
    let unsubs: (() => void)[] = [];

    const unsubscribeAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        setCurrentUid(fbUser.uid);
        setIsLoggedIn(true);
        setUserEmail(fbUser.email || '');

        // Seed initial data to Firestore if user collections are empty
        await seedInitialFirestoreData(
          fbUser.uid,
          profiles,
          initialReminders,
          initialLogs,
          initialMessages,
          initialFamily,
          checklistTemplates
        );

        // Clear previous subscriptions
        unsubs.forEach(u => u());
        unsubs = [];

        // Real-time Firestore subscriptions
        unsubs.push(subscribeProfiles(fbUser.uid, (data) => {
          if (data && data.length > 0) setProfiles(data);
        }));
        unsubs.push(subscribeCareLogs(fbUser.uid, (data) => {
          if (data && data.length > 0) setCareLogs(data);
        }));
        unsubs.push(subscribeReminders(fbUser.uid, (data) => {
          if (data && data.length > 0) setReminders(data);
        }));
        unsubs.push(subscribeMessages(fbUser.uid, (data) => {
          if (data && data.length > 0) setMessages(data);
        }));
        unsubs.push(subscribeFamilyMembers(fbUser.uid, (data) => {
          if (data && data.length > 0) setFamilyMembers(data);
        }));
        unsubs.push(subscribeChecklists(fbUser.uid, (data) => {
          if (data && data.length > 0) setChecklistTemplates(data);
        }));
        unsubs.push(subscribeCompletions(fbUser.uid, (data) => {
          if (data && data.length > 0) setChecklistCompletions(data);
        }));
      } else {
        setCurrentUid(null);
      }
    });

    return () => {
      unsubscribeAuth();
      unsubs.forEach(u => u());
    };
  }, []);

  const notifDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };
    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showNotifications]);

  const unreadCount = caregiverNotifications.filter(n => !n.read).length;

  const markAllRead = () => {
    setCaregiverNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const clearAllNotifications = () => {
    setCaregiverNotifications([]);
  };

  const markNotificationRead = (id: string) => {
    setCaregiverNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
  };

  const handleNotificationClick = (n: any) => {
    markNotificationRead(n.id);
    setShowNotifications(false);
    if (n.type === 'medication' || n.title?.toLowerCase().includes('medication')) {
      setActiveTab('checklist');
    } else if (n.type === 'nurse_ack' || n.type === 'chat' || n.title?.toLowerCase().includes('nurse')) {
      setActiveTab('chat');
    } else if (n.type === 'summary' || n.type === 'status_update' || n.type === 'progression') {
      setActiveTab('progression');
    } else {
      setActiveTab('home');
    }
    setIsTriaging(false);
  };

  const t = translations[lang];

  // Helper: Trigger notification to assigned nurse
  const notifyNurse = (messageText: string) => {
    const newNotif = {
      id: `notif_${Date.now()}`,
      patientId: careProfile.patientId,
      patientName: careProfile.patientName,
      message: messageText,
      timestamp: 'Today, ' + new Date().toLocaleTimeString(lang === 'en' ? 'en-US' : 'de-DE', { hour: '2-digit', minute: '2-digit' }),
      read: false
    };
    setNurseNotifications(prev => [newNotif, ...prev]);
  };

  // Apply dark/light theme classes to document root
  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Synchronize initial URL path to direct nurse portal routing or checklist path
  useEffect(() => {
    const path = window.location.pathname;
    if (path.startsWith('/partner') || path.startsWith('/ops')) {
      setCurrentViewMode('workload_dashboard');
      setIsLoggedIn(true);
      setActiveTab('workload_dashboard');
    } else if (path.startsWith('/nurse')) {
      // Auto-log in as Nurse Sarah for a frictionless developer/user experience!
      setUserEmail('sarah.meyer@berlin-care.de');
      setCurrentViewMode('nurse_portal');
      setIsLoggedIn(true);
      setActiveTab('nurse_portal');
    } else if (path.includes('/nurse-profile') || path.includes('/app/nurse-profile')) {
      setCurrentViewMode('caregiver');
      setIsLoggedIn(true);
      setActiveTab('nurse_profile');
    } else if (path.includes('/checklist')) {
      setActiveTab('checklist');
    }
  }, []);

  // Handler: Handle login event
  const handleLogin = (
    role: 'caregiver' | 'nurse_portal' | 'workload_dashboard', 
    email: string, 
    name?: string, 
    extraData?: any
  ) => {
    setUserEmail(email);
    setCurrentViewMode(role);
    setIsLoggedIn(true);

    // If logging in as the demo caregiver Joanna Johnes, switch back to Eleanor Johnes demo account
    if (email === 'joanna@carecircle.com') {
      const joannaUser = {
        name: 'Joanna Johnes',
        email: 'joanna@carecircle.com',
        phone: '+49 170 1234567',
        photoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200'
      };
      setCurrentUser(joannaUser);
      localStorage.setItem('carecircle_current_user', JSON.stringify(joannaUser));
      setActivePatientId('patient_1');
      localStorage.setItem('carecircle_active_patient_id', 'patient_1');
      localStorage.setItem('carecircle_family_id', 'johnes_family');
    } else if (extraData?.caregiver) {
      const updatedUser = {
        name: extraData.caregiver.name || name || 'Joanna Johnes',
        email: extraData.caregiver.email || email,
        phone: extraData.caregiver.phone || '',
        photoUrl: extraData.caregiver.photoUrl || ''
      };
      setCurrentUser(updatedUser);
      localStorage.setItem('carecircle_current_user', JSON.stringify(updatedUser));
    } else if (name) {
      const updatedUser = { ...currentUser, name, email };
      setCurrentUser(updatedUser);
      localStorage.setItem('carecircle_current_user', JSON.stringify(updatedUser));
    }

    // Refresh custom patient profiles from localStorage if available
    const customProfilesRaw = localStorage.getItem('carecircle_custom_profiles');
    if (customProfilesRaw) {
      try {
        const customProfiles = JSON.parse(customProfilesRaw);
        if (Array.isArray(customProfiles) && customProfiles.length > 0) {
          setProfiles(prev => {
            const merged = [...prev];
            customProfiles.forEach(cp => {
              const idx = merged.findIndex(p => p.patientId === cp.patientId);
              if (idx >= 0) merged[idx] = cp;
              else merged.unshift(cp);
            });
            return merged;
          });
          if (email !== 'joanna@carecircle.com') {
            const activeId = localStorage.getItem('carecircle_active_patient_id') || customProfiles[0].patientId;
            setActivePatientId(activeId);
          }
        }
      } catch (e) {}
    }

    // If this is a new user signup, reset care logs, milestones, checklist calendar, and care progression data for this session
    if (extraData?.isNewUser) {
      const newFamId = extraData.familyId || `family_${Date.now()}`;
      const newPatId = extraData.familyId || `patient_${Date.now()}`;
      const nowIso = new Date().toISOString();
      localStorage.setItem('carecircle_family_created_at', nowIso);

      // Construct clean profile for new user
      const newProfile: CareProfile = {
        familyId: newFamId,
        patientId: newPatId,
        patientName: extraData.patient?.name || name || 'New Patient',
        caregiverName: extraData.caregiver?.name || name || 'Caregiver',
        patientAge: extraData.patient?.dob ? Math.max(1, new Date().getFullYear() - new Date(extraData.patient.dob).getFullYear()) : 75,
        patientDob: extraData.patient?.dob || '',
        gender: extraData.patient?.gender || 'Female',
        bloodType: extraData.patient?.bloodType || 'A+',
        weight: extraData.patient?.weight ? `${extraData.patient.weight} kg` : '65 kg',
        patientAvatarUrl: extraData.patient?.photoUrl || '',
        patientPhotoUrl: extraData.patient?.photoUrl || '',
        chronicConditions: extraData.patient?.conditions ? extraData.patient.conditions.split('\n').filter(Boolean) : ['Care monitoring'],
        allergies: extraData.patient?.allergies ? extraData.patient.allergies.split(/,|\n/).map((s: string) => s.trim()).filter(Boolean) : ['None reported'],
        medications: extraData.patient?.medications ? [{ name: extraData.patient.medications, dose: 'Standard', frequency: 'Daily' }] : [],
        medicalFiles: [],
        emergencyContacts: extraData.emergency ? [{ name: extraData.emergency.name, relationship: extraData.emergency.relationship, phone: extraData.emergency.phone }] : [],
        assignedAt: nowIso
      };

      setProfiles(prev => [newProfile, ...prev.filter(p => p.familyId !== newFamId && p.patientName.trim().toLowerCase() !== newProfile.patientName.trim().toLowerCase())]);
      setActivePatientId(newPatId);

      const existingCustomRaw = localStorage.getItem('carecircle_custom_profiles');
      let existingCustom: any[] = [];
      if (existingCustomRaw) {
        try { existingCustom = JSON.parse(existingCustomRaw); } catch (e) {}
      }
      const filteredCustom = existingCustom.filter((p: any) => 
        p.familyId !== newFamId && 
        (!p.patientName || p.patientName.trim().toLowerCase() !== newProfile.patientName.trim().toLowerCase())
      );
      localStorage.setItem('carecircle_custom_profiles', JSON.stringify([newProfile, ...filteredCustom]));
      localStorage.setItem('carecircle_active_patient_id', newPatId);

      // Clean wipe of all past logs, completions, reminders, and notifications
      setCareLogs([]);
      setChecklistCompletions([]);
      setCaregiverNotifications([]);
      localStorage.removeItem('carecircle_care_logs');
      localStorage.removeItem('carecircle_checklist_completions');
      localStorage.removeItem('carecircle_caregiver_notifications');

      // Create initial reminder if medication provided during signup
      if (extraData.patient?.medications) {
        const newRem: MedicationReminder = {
          id: `rem_${Date.now()}`,
          familyId: newFamId,
          medName: extraData.patient.medications,
          dose: 'Standard dose',
          timeOfDay: 'Morning',
          status: 'due'
        };
        setReminders([newRem]);
      } else {
        setReminders([]);
      }

      // Welcome message in nurse chat for the new family
      const welcomeMsg: Message = {
        id: `msg_welcome_${Date.now()}`,
        familyId: newFamId,
        senderId: 'sarah_nurse',
        senderName: 'Nurse Sarah Meyer',
        senderRole: 'nurse',
        type: 'text',
        content: `Hello ${extraData.caregiver?.name || name || 'Caregiver'}! I am Nurse Sarah Meyer, your primary assigned nurse for ${extraData.patient?.name || 'your family member'}. Welcome to CareCircle! I am here to monitor daily logs and answer any care questions.`,
        createdAt: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
      };
      setMessages([welcomeMsg]);

      // Persist welcome message to server for cross-role visibility
      fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(welcomeMsg)
      }).catch(() => {});

      // Prompt patient profile modal immediately so new user can review/edit details & upload reports
      setShowProfile(true);
    }

    // Route to appropriate initial screen
    if (role === 'nurse_portal') {
      setActiveTab('nurse_portal');
    } else if (role === 'workload_dashboard') {
      setActiveTab('workload_dashboard');
    } else {
      setActiveTab('home');
    }
  };

  const handleUpdateCaregiverPhoto = (newPhotoUrl: string) => {
    const updated = { ...currentUser, photoUrl: newPhotoUrl };
    setCurrentUser(updated);
    localStorage.setItem('carecircle_current_user', JSON.stringify(updated));
  };

  // Handler: Handle logout event
  const handleLogout = () => {
    signOut(auth).catch(console.warn);
    setIsLoggedIn(false);
    setUserEmail('');
    setCurrentUid(null);
    setIsTriaging(false);
    setIsExporting(false);
    setShowProfile(false);
  };

  // Handler: Caregiver logs medication alert (with bidirectional checklist sync)
  const handleTakeMedication = (id: string) => {
    const targetRem = reminders.find(r => r.id === id);
    const timeNowStr = 'Today, ' + new Date().toLocaleTimeString(lang === 'en' ? 'en-US' : 'de-DE', { hour: '2-digit', minute: '2-digit' });

    setReminders(prev => prev.map(r => r.id === id ? { ...r, status: 'done', taken: true, loggedAt: timeNowStr, lastTakenAt: new Date().toISOString() } : r));

    if (targetRem) {
      const updatedReminder: MedicationReminder = {
        ...targetRem,
        status: 'done',
        taken: true,
        loggedAt: timeNowStr,
        lastTakenAt: new Date().toISOString()
      };

      // Bidirectional sync: mark matching item in Daily Care Checklist as complete
      const newCompletions = syncReminderToChecklist(
        updatedReminder,
        checklistTemplates,
        checklistCompletions,
        getTodayDateKey(),
        'johnes_family',
        'joanna_user'
      );
      setChecklistCompletions(newCompletions);

      // Auto-create log entry of type 'medication'
      const newEntry: CareLogEntry = {
        id: `log_med_${Date.now()}`,
        familyId: 'johnes_family',
        caregiverId: 'joanna_user',
        caregiverName: 'Joanna (Primary)',
        entryType: 'medication',
        title: lang === 'en' ? `Logged Medication: ${targetRem.medName}` : `Medikament protokolliert: ${targetRem.medName}`,
        content: lang === 'en' 
          ? `Administered daily scheduled dose of ${targetRem.medName} (${targetRem.dose}) to Clara Johnes. Swallowed successfully.`
          : `Tägliche geplante Dosis von ${targetRem.medName} (${targetRem.dose}) an Clara Johnes verabreicht. Erfolgreich eingenommen.`,
        createdAt: timeNowStr
      };
      setCareLogs(prev => [newEntry, ...prev]);

      if (currentUid) {
        saveReminderToFirestore(currentUid, updatedReminder).catch(console.warn);
        saveCareLogToFirestore(currentUid, newEntry).catch(console.warn);
      }
    }
  };

  // Handler: Caregiver manual log activity
  const handleAddCareLogEntry = (
    type: 'medication' | 'mood' | 'symptom' | 'appointment' | 'routine', 
    title: string, 
    content: string, 
    urgent: boolean
  ) => {
    const newEntry: CareLogEntry = {
      id: `log_custom_${Date.now()}`,
      familyId: 'johnes_family',
      caregiverId: 'joanna_user',
      caregiverName: 'Joanna (Primary)',
      entryType: type,
      title: title,
      content: content,
      createdAt: 'Today, ' + new Date().toLocaleTimeString(lang === 'en' ? 'en-US' : 'de-DE', { hour: '2-digit', minute: '2-digit' }),
      urgent: urgent
    };
    setCareLogs(prev => [newEntry, ...prev]);

    if (currentUid) {
      saveCareLogToFirestore(currentUid, newEntry).catch(console.warn);
    }
  };

  // Handler: Nurse acknowledges caregiver care log
  const handleAcknowledgeEntry = (
    id: string, 
    assessmentIndicator?: 'looks_okay' | 'monitor_closely' | 'please_contact',
    nurseNote?: string
  ) => {
    setCareLogs(prev => prev.map(log => {
      if (log.id === id) {
        return {
          ...log,
          acknowledgedByNurseId: 'sarah_nurse',
          acknowledgedAt: 'Today, ' + new Date().toLocaleTimeString(lang === 'en' ? 'en-US' : 'de-DE', { hour: '2-digit', minute: '2-digit' }),
          nurseName: 'Sarah Meyer, RN',
          nursePhoto: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=200',
          assessmentIndicator: assessmentIndicator || 'looks_okay',
          nurseNote: nurseNote
        };
      }
      return log;
    }));

    // Write the acknowledgement as an AuditLogEntry with action='NURSE_ACKNOWLEDGED'
    const savedAuditLogs = localStorage.getItem('carecircle_audit_logs');
    let currentLogs = [];
    if (savedAuditLogs) {
      try {
        currentLogs = JSON.parse(savedAuditLogs);
      } catch (e) {}
    }
    const targetEntry = careLogs.find(l => l.id === id);
    const newAuditLog = {
      id: `audit_${Date.now()}`,
      familyId: targetEntry?.familyId || 'johnes_family',
      action: 'NURSE_ACKNOWLEDGED',
      description: `Nurse Sarah reviewed log entry "${targetEntry?.title || 'Care Log'}" and set signal to [${assessmentIndicator || 'looks_okay'}]. Note: ${nurseNote || 'None'}.`,
      timestamp: new Date().toLocaleString(),
      nurseName: 'Sarah Meyer, RN',
      assessmentIndicator: assessmentIndicator || 'looks_okay'
    };
    currentLogs.unshift(newAuditLog);
    localStorage.setItem('carecircle_audit_logs', JSON.stringify(currentLogs));
  };

  // Handler: Save or edit private nurse note and record audit log entry
  const handleSaveNurseNote = (entry: CareLogEntry, auditLog: any) => {
    setCareLogs(prev => {
      const existingIdx = prev.findIndex(e => e.id === entry.id);
      if (existingIdx >= 0) {
        const updated = [...prev];
        updated[existingIdx] = entry;
        return updated;
      }
      return [entry, ...prev];
    });

    const savedAuditLogs = localStorage.getItem('carecircle_audit_logs');
    let currentLogs = [];
    if (savedAuditLogs) {
      try {
        currentLogs = JSON.parse(savedAuditLogs);
      } catch (e) {}
    }
    currentLogs.unshift(auditLog);
    localStorage.setItem('carecircle_audit_logs', JSON.stringify(currentLogs));
  };

  // Handler: Send direct chat message with full attachment, media, and triage compatibility
  const handleSendMessage = (
    text: string, 
    typeOrAttachmentType?: any, 
    mediaUrlOrAttachmentName?: string,
    voiceDuration?: number,
    extraData?: any
  ) => {
    let msgType: 'text' | 'photo' | 'voice' | 'file' = 'text';
    if (typeOrAttachmentType === 'photo' || typeOrAttachmentType === 'voice' || typeOrAttachmentType === 'file') {
      msgType = typeOrAttachmentType;
    }

    const mediaUrl = typeof mediaUrlOrAttachmentName === 'string' && (mediaUrlOrAttachmentName.startsWith('data:') || mediaUrlOrAttachmentName.startsWith('http') || mediaUrlOrAttachmentName.startsWith('blob:'))
      ? mediaUrlOrAttachmentName
      : extraData?.mediaUrl;

    const currentFamilyId = extraData?.familyId || careProfile?.familyId || localStorage.getItem('carecircle_family_id') || 'johnes_family';

    const newMsg: Message = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      familyId: currentFamilyId,
      senderId: currentViewMode === 'caregiver' ? 'joanna_user' : 'sarah_nurse',
      senderName: currentViewMode === 'caregiver' ? (currentUser?.name ? currentUser.name.trim() : 'Caregiver') : 'Nurse Sarah Meyer',
      senderRole: currentViewMode === 'caregiver' ? 'caregiver' : 'nurse',
      content: text || (msgType === 'photo' ? 'Photo attachment' : msgType === 'voice' ? 'Voice message' : 'File attachment'),
      type: msgType,
      mediaUrl: mediaUrl,
      attachmentType: msgType === 'text' ? undefined : msgType,
      attachmentUrl: mediaUrl,
      attachmentName: extraData?.fileName || (typeof mediaUrlOrAttachmentName === 'string' && !mediaUrl ? mediaUrlOrAttachmentName : undefined),
      fileName: extraData?.fileName || (typeof mediaUrlOrAttachmentName === 'string' && !mediaUrl ? mediaUrlOrAttachmentName : undefined),
      fileSize: extraData?.fileSize,
      duration: voiceDuration || extraData?.duration,
      voiceDuration: voiceDuration || extraData?.duration,
      waveform: extraData?.waveform,
      triageVerdict: extraData?.triageVerdict,
      triageExplanation: extraData?.triageExplanation,
      createdAt: new Date().toLocaleTimeString(lang === 'en' ? 'en-US' : 'de-DE', { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => {
      if (prev.some(m => m.id === newMsg.id)) return prev;
      return [...prev, newMsg];
    });

    if (currentUid) {
      saveMessageToFirestore(currentUid, newMsg).catch(console.warn);
    }

    // Send to backend endpoint for persistence and cross-tab/role sync
    fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newMsg)
    }).catch(() => {});

    // Integrate direct logging into Care logs for urgent symptoms or clinical assets!
    if (currentViewMode === 'caregiver') {
      const lower = text.toLowerCase();
      const isUrgent = lower.includes('pain') || lower.includes('fall') || lower.includes('fever') || lower.includes('headache') || lower.includes('confusion') || lower.includes('sturz') || lower.includes('schmerz');
      
      if (isUrgent || msgType !== 'text') {
        const titleText = msgType !== 'text'
          ? (lang === 'en' ? `Symptom Attachment: ${msgType}` : `Symptom-Anhang: ${msgType}`)
          : (lang === 'en' ? `Symptom: ${text.substring(0, 30)}...` : `Symptom: ${text.substring(0, 30)}...`);

        const newEntry: CareLogEntry = {
          id: `log_symptom_${Date.now()}`,
          familyId: currentFamilyId,
          caregiverId: 'joanna_user',
          caregiverName: 'Joanna (Primary)',
          entryType: 'symptom',
          title: titleText,
          content: text || `Attached ${msgType}`,
          createdAt: 'Today, ' + new Date().toLocaleTimeString(lang === 'en' ? 'en-US' : 'de-DE', { hour: '2-digit', minute: '2-digit' }),
          urgent: isUrgent
        };
        setCareLogs(prev => [newEntry, ...prev]);
        if (currentUid) {
          saveCareLogToFirestore(currentUid, newEntry).catch(console.warn);
        }
      }
    }
  };

  // Handler: Invite sibling
  const handleInviteMember = (name: string, email: string, relationship: string) => {
    const newMember: FamilyMember = {
      id: `fam_${Date.now()}`,
      name: name,
      email: email,
      relationship: `${relationship} (${t.invited})`,
      role: 'secondary',
      status: 'invited'
    };
    setFamilyMembers(prev => [...prev, newMember]);
    if (currentUid) {
      saveFamilyMemberToFirestore(currentUid, newMember).catch(console.warn);
    }
  };

  // Handler: Update an existing patient profile
  const handleUpdateProfile = (updated: CareProfile) => {
    let changeMsg = `Edited medical details for ${updated.patientName}`;
    const old = profiles.find(p => p.patientId === updated.patientId);
    if (old) {
      if (old.patientName !== updated.patientName) {
        changeMsg = `Patient name changed from ${old.patientName} to ${updated.patientName}.`;
      } else if ((old.medicalFiles?.length || 0) !== (updated.medicalFiles?.length || 0)) {
        const addedFile = updated.medicalFiles?.[0];
        changeMsg = `Uploaded document: "${addedFile?.name || 'New file'}" (${addedFile?.type || 'General Document'})`;
      } else if (old.chronicConditions.length !== updated.chronicConditions.length) {
        changeMsg = `Medical history & conditions updated for ${updated.patientName}`;
      } else if (old.allergies.length !== updated.allergies.length) {
        changeMsg = `Allergy entries modified for ${updated.patientName}`;
      }
    }
    setProfiles(prev => prev.map(p => p.patientId === updated.patientId ? updated : p));
    if (currentUid) {
      saveProfileToFirestore(currentUid, updated).catch(console.warn);
    }
    notifyNurse(changeMsg);
  };

  // Handler: Add a brand new patient profile
  const handleAddPatientProfile = (newProfile: CareProfile) => {
    setProfiles(prev => [...prev, newProfile]);
    setActivePatientId(newProfile.patientId);
    
    // Add custom seed reminder for the new patient to prevent blank screens
    const newRem: MedicationReminder = {
      id: `rem_${Date.now()}`,
      familyId: 'johnes_family',
      medName: 'Multivitamin',
      dose: '1 tab',
      timeOfDay: 'Morning',
      status: 'due'
    };
    setReminders(prev => [newRem, ...prev]);

    if (currentUid) {
      saveProfileToFirestore(currentUid, newProfile).catch(console.warn);
      saveReminderToFirestore(currentUid, newRem).catch(console.warn);
    }

    // Send immediate alert notification to nurse console
    const newNotif = {
      id: `notif_${Date.now()}`,
      patientId: newProfile.patientId,
      patientName: newProfile.patientName,
      message: `Created new patient profile: ${newProfile.patientName}`,
      timestamp: 'Today, ' + new Date().toLocaleTimeString(lang === 'en' ? 'en-US' : 'de-DE', { hour: '2-digit', minute: '2-digit' }),
      read: false
    };
    setNurseNotifications(prev => [newNotif, ...prev]);
  };

  // Handler: Add new medication reminder
  const handleAddReminder = (reminder: Omit<MedicationReminder, 'id' | 'familyId' | 'status'>) => {
    const newReminder: MedicationReminder = {
      ...reminder,
      id: `rem_${Date.now()}`,
      familyId: 'johnes_family',
      status: 'due'
    };
    setReminders(prev => [newReminder, ...prev]);

    // Sync medicine list on care profile
    const updatedMeds = [...careProfile.medications, { name: reminder.medName, dose: reminder.dose, frequency: reminder.timeOfDay }];
    const updatedProfile = { ...careProfile, medications: updatedMeds };
    setProfiles(prev => prev.map(p => p.patientId === careProfile.patientId ? updatedProfile : p));

    if (currentUid) {
      saveReminderToFirestore(currentUid, newReminder).catch(console.warn);
      saveProfileToFirestore(currentUid, updatedProfile).catch(console.warn);
    }

    notifyNurse(`Added medication reminder: ${reminder.medName} (${reminder.dose})`);
  };

  // Text computed for active seen badge
  const unacknowledgedLogs = careLogs.filter(e => !e.acknowledgedByNurseId);
  const lastSeenText = unacknowledgedLogs.length > 0 
    ? (lang === 'en' 
        ? `Last seen by Nurse Sarah 10m ago • ${unacknowledgedLogs.length} updates pending`
        : `Zuletzt online Schwester Sarah vor 10m • ${unacknowledgedLogs.length} offen`)
    : (lang === 'en'
        ? `Last seen by Nurse Sarah 10m ago • All logs acknowledged`
        : `Zuletzt online Schwester Sarah vor 10m • Alle geprüft`);

  // Unauthenticated Flow
  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-background text-on-surface flex flex-col items-center justify-center">
        <Login onLogin={handleLogin} lang={lang} />
      </div>
    );
  }

  // Authenticated Flow: Standalone Nurse Workload Dashboard
  if (currentViewMode === 'workload_dashboard') {
    return (
      <NurseWorkloadDashboard
        careLogs={careLogs}
        messages={messages}
        lang={lang}
        onLogout={handleLogout}
      />
    );
  }

  // Authenticated Flow: Standalone Nurse Dashboard Web Page (Bypasses the Mobile Wrapper)
  if (currentViewMode === 'nurse_portal') {
    return (
      <div className="min-h-screen w-full bg-surface-container-lowest text-on-surface select-none antialiased flex flex-col">
        <NursePortal 
          entries={careLogs} 
          onAcknowledgeEntry={handleAcknowledgeEntry}
          onSaveNurseNote={handleSaveNurseNote}
          messages={messages}
          onSendMessage={handleSendMessage}
          onLogout={handleLogout}
          notifications={nurseNotifications}
          onClearNotification={(id) => setNurseNotifications(prev => prev.filter(n => n.id !== id))}
          lang={lang}
          nursePhotoUrl={nursePhotoUrl}
          onUpdateNursePhoto={handleUpdateNursePhoto}
        />
      </div>
    );
  }

  const dueMedsCount = reminders.filter(r => r.active !== false && (r.status === 'due' || r.status === 'overdue')).length;

  // Authenticated Flow: Sleek Caregiver Mobile Application Layout
  return (
    <div className="min-h-screen bg-background text-on-surface font-sans flex flex-col items-center select-none antialiased">
      
      {/* Sleek Mobile Device Wrapper */}
      <div className="w-full max-w-lg min-h-screen flex flex-col bg-surface shadow-2xl relative border-x border-outline-variant/10">
        
        {/* Top AppBar */}
        {currentViewMode === 'caregiver' && !isTriaging && !isExporting && (
          <header className="sticky top-0 w-full z-40 flex items-center justify-between px-4 sm:px-5 h-13 cc-glass-deep border-b border-outline-variant/10 shrink-0 !overflow-visible">
            {/* Left: Hamburger menu icon (3 lines) */}
            <button 
              onClick={() => setIsDrawerOpen(true)}
              className="text-primary hover:text-primary-container p-2 rounded-full hover:bg-surface-container-high transition-colors cursor-pointer active:scale-95 flex items-center justify-center"
              title="Open Navigation Menu"
            >
              <Menu size={22} />
            </button>

            {/* Center: CareCircle lockup logo (small) */}
            <div 
              className="flex items-center gap-1.5 cursor-pointer" 
              onClick={() => { setActiveTab('home'); setIsTriaging(false); }}
            >
              <CareCircleLogo className="h-8 w-8" />
              <span className="font-sans text-lg font-black text-primary tracking-tight">
                {t.appName}
              </span>
            </div>

            {/* Right: Notification bell button with unread count badge */}
            <div className="relative z-50" ref={notifDropdownRef}>
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  setShowNotifications(prev => !prev);
                }}
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-light-sage/20 transition-colors cursor-pointer active:scale-95 text-primary relative"
                title="Notifications"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5 text-primary" />
                {unreadCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 w-4 h-4 bg-er-signal text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-2xs pointer-events-none">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {/* Notification dropdown */}
              {showNotifications && (
                <div 
                  onClick={(e) => e.stopPropagation()}
                  className="absolute right-0 top-11 w-80 max-w-[85vw] sm:max-w-xs bg-white dark:bg-surface-container rounded-2xl shadow-2xl border border-light-sage/40 dark:border-outline-variant/30 z-50 max-h-96 overflow-y-auto animate-fade-in text-left"
                >
                  <div className="p-3 border-b border-light-sage/20 flex items-center justify-between bg-surface-container-low rounded-t-2xl">
                    <h3 className="font-sans text-xs font-bold text-primary flex items-center gap-1.5">
                      <span>Notifications</span>
                      {unreadCount > 0 && (
                        <span className="px-1.5 py-0.2 bg-er-signal/15 text-er-signal text-[10px] font-bold rounded-md">
                          {unreadCount} new
                        </span>
                      )}
                    </h3>
                    <div className="flex items-center gap-2">
                      {unreadCount > 0 && (
                        <button 
                          onClick={markAllRead} 
                          className="text-[11px] font-semibold text-primary underline hover:text-primary-container cursor-pointer"
                        >
                          Mark read
                        </button>
                      )}
                      {caregiverNotifications.length > 0 && (
                        <button 
                          onClick={clearAllNotifications} 
                          className="text-[11px] font-semibold text-outline hover:text-er-signal cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                  {caregiverNotifications.length === 0 ? (
                    <div className="p-6 text-center space-y-1">
                      <Bell size={20} className="mx-auto text-outline/50 mb-1" />
                      <p className="text-xs font-semibold text-primary">All caught up!</p>
                      <p className="text-[11px] text-primary-container">No pending care notifications.</p>
                    </div>
                  ) : (
                    caregiverNotifications.map(n => (
                      <div 
                        key={n.id} 
                        onClick={() => handleNotificationClick(n)}
                        className={`p-3 border-b border-light-sage/15 hover:bg-surface-container-low cursor-pointer transition-colors ${!n.read ? 'bg-secondary/15' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-sans font-bold text-xs text-primary">{n.title}</p>
                          {!n.read && <span className="w-2 h-2 rounded-full bg-er-signal shrink-0" />}
                        </div>
                        <p className="font-sans text-xs text-primary-container mt-0.5 leading-snug">{n.message}</p>
                        <p className="font-sans text-[10px] text-outline mt-1 font-mono">{n.createdAt}</p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </header>
        )}

        {/* Hamburger Slide-out Drawer */}
        <HamburgerDrawer 
          isOpen={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          onNavigate={(tab) => {
            setActiveTab(tab);
            setIsTriaging(false);
          }}
          onTriggerExport={() => setIsExporting(true)}
          onLogout={handleLogout}
          userEmail={currentUser.email || userEmail || 'joanna@carecircle.com'}
          userName={currentUser.name || 'Joanna Johnes'}
          userAvatarUrl={currentUser.photoUrl}
          onUpdateCaregiverPhoto={handleUpdateCaregiverPhoto}
          onOpenPatientProfile={() => setShowProfile(true)}
          lang={lang}
        />

        {/* Content Area */}
        <main className={`flex-grow ${isTriaging ? 'px-2 sm:px-4 py-2 h-[calc(100dvh-10px)] flex flex-col min-h-0 overflow-hidden' : 'px-3 sm:px-6 pt-2 sm:pt-4 pb-28'}`}>
          
          {/* Simulated EHR Export Sheet Overlay */}
          {isExporting ? (
            <ExportReport 
              onClose={() => setIsExporting(false)} 
              careProfile={careProfile} 
              entries={careLogs}
              lang={lang}
            />
          ) : isTriaging ? (
            /* Symptom Triage Assessment View Mode - Unified Chat and Triage Media Room */
            <SymptomTriage 
              onBackToHome={() => setIsTriaging(false)}
              messages={messages}
              onSendMessage={handleSendMessage}
              lang={lang}
              theme={theme}
              onTriggerExport={() => setIsExporting(true)}
              nursePhotoUrl={nursePhotoUrl}
            />
          ) : (
            /* Caregiver Tab Navigation routing */
            <>
              {activeTab === 'home' && (
                <HomeDashboard 
                  onStartTriage={() => setIsTriaging(true)}
                  onNavigateToTab={(tab) => setActiveTab(tab)}
                  reminders={reminders}
                  onUpdateReminders={setReminders}
                  onTakeMedication={handleTakeMedication}
                  lastSeenText={lastSeenText}
                  lang={lang}
                  careLogs={careLogs}
                  onAddCareLogEntry={(entry) => setCareLogs(prev => [entry, ...prev])}
                  userName={currentUser?.name ? currentUser.name.split(' ')[0] : 'Caregiver'}
                />
              )}

              {activeTab === 'checklist' && (
                <DailyCareChecklist 
                  familyId="johnes_family"
                  caregiverId="joanna_user"
                  caregiverName="Joanna (Primary)"
                  templates={checklistTemplates}
                  onUpdateTemplates={setChecklistTemplates}
                  completions={checklistCompletions}
                  onUpdateCompletions={setChecklistCompletions}
                  onAddCareLogEntry={(entry) => setCareLogs(prev => [entry, ...prev])}
                  onRemoveCareLogEntry={(logId) => setCareLogs(prev => prev.filter(l => l.id !== logId))}
                  onNavigateToCareLog={() => setActiveTab('log')}
                  reminders={reminders}
                  onUpdateReminders={setReminders}
                  lang={lang}
                />
              )}

              {activeTab === 'log' && (
                <CareLog 
                  entries={careLogs} 
                  onAddEntry={handleAddCareLogEntry}
                  onTriggerExport={() => setIsExporting(true)}
                  onResetLogs={() => setCareLogs([])}
                  lang={lang}
                />
              )}

              {activeTab === 'medication' && (
                <MedicationTracker 
                  reminders={reminders}
                  careLogs={careLogs}
                  familyId="johnes_family"
                  caregiverId="joanna_user"
                  caregiverName="Joanna (Primary)"
                  onUpdateReminders={setReminders}
                  onTakeMedication={handleTakeMedication}
                  templates={checklistTemplates}
                  completions={checklistCompletions}
                  onUpdateCompletions={setChecklistCompletions}
                  lang={lang}
                />
              )}

              {(activeTab === 'progression' || activeTab === 'journey' || activeTab === 'family') && (
                <CareProgressionSummary 
                  onBackToHome={() => setActiveTab('home')}
                  careLogs={careLogs}
                  reminders={reminders}
                  completions={checklistCompletions}
                  onTriggerExport={() => setIsExporting(true)}
                  lang={lang}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsTab 
                  lang={lang}
                  setLang={setLang}
                  theme={theme}
                  setTheme={setTheme}
                  onLogout={handleLogout}
                />
              )}

              {activeTab === 'nurse_profile' && (
                <NurseProfile 
                  onBackToHome={() => setActiveTab('home')}
                  messages={messages}
                  onSendMessage={handleSendMessage}
                  initialMessageText={initialNurseMessage}
                  onClearInitialMessage={() => setInitialNurseMessage('')}
                  nursePhotoUrl={nursePhotoUrl}
                  onUpdateNursePhoto={handleUpdateNursePhoto}
                />
              )}

              {(activeTab === 'profile' || activeTab === 'help') && (
                <UserProfile 
                  onBackToHome={() => setActiveTab('home')}
                  messages={messages}
                  onSendMessage={handleSendMessage}
                  careLogs={careLogs}
                  triageSessions={[]}
                  familyMembers={familyMembers}
                  onTriggerExport={() => setIsExporting(true)}
                  lang={lang}
                  onToggleLang={() => setLang(l => l === 'en' ? 'de' : 'en')}
                />
              )}
            </>
          )}
        </main>

        {/* Patient Profile Overlay Drawer */}
        {showProfile && (
          <PatientProfile 
            onClose={() => setShowProfile(false)}
            profiles={profiles}
            activePatientId={activePatientId}
            onSetActivePatientId={setActivePatientId}
            onAddPatientProfile={handleAddPatientProfile}
            onUpdateProfile={handleUpdateProfile}
            onAddReminder={handleAddReminder}
            lang={lang}
          />
        )}

        {/* Fixed Bottom Navigation Ribbon: Order = Clara | Home | Checklist | Care Log | Medication */}
        {currentViewMode === 'caregiver' && !isTriaging && !isExporting && (
          <nav className="fixed bottom-0 w-full max-w-lg z-40 flex justify-around items-center px-3 py-2.5 bg-surface/95 backdrop-blur-md rounded-t-3xl shadow-lg border-t border-outline-variant/15 min-h-[56px] pb-safe">
            {/* 1. Clara Avatar Button (Far Left) */}
            <button 
              onClick={() => setShowProfile(true)}
              className="flex flex-col items-center justify-center transition-all duration-200 cursor-pointer text-outline hover:text-primary active:scale-95 min-h-[48px] px-1"
              title={lang === 'en' ? 'Patient Profile & Files' : 'Patientenakte & Dateien'}
            >
              <div className="w-8 h-8 rounded-full overflow-hidden border-2 border-primary/35 hover:border-primary transition-all shadow-inner bg-surface-container-high">
                <img 
                  className="w-full h-full object-cover animate-pulse-subtle" 
                  src={careProfile.patientAvatarUrl || "https://lh3.googleusercontent.com/aida-public/AB6AXuBPN52kn35YyMyWcsoOHmZS6zXYRPmfxTo06ZDbcBitsODhQgdhxjV86sleckPw8zPb-P1nH58WTSjciz7qFkFM_O5caC46xEe4gDGAuCIrRl_BwfOhNYVAUN_wqZuAcR_avoFu72onv7txJFo_bGOwi5H-X63HgJp14RSvLEYg4FDw2nn_JBT_yYnOcoVQN76-anDcNvnIzc27FzYFevuDAQB_4IjZl1u4GtSFvIG-ny4ELyrTgSUOdzh3us3bsyJ2jlUgueLKqA"}
                  alt={careProfile.patientName} 
                />
              </div>
              <span className="font-sans text-[10px] font-bold text-primary max-w-[56px] truncate mt-0.5">
                {careProfile.patientName.split(' ')[0]}
              </span>
            </button>

            {/* 2. Home Tab */}
            <button 
              onClick={() => {
                setActiveTab('home');
                setIsTriaging(false);
              }}
              className={`flex flex-col items-center justify-center transition-all duration-200 cursor-pointer min-h-[48px] ${
                activeTab === 'home' 
                  ? 'bg-primary text-white font-bold px-3.5 py-1.5 rounded-2xl' 
                  : 'text-primary-container hover:text-primary p-2'
              }`}
            >
              <Home size={18} className={activeTab === 'home' ? 'text-white' : ''} />
              <span className="font-sans text-[10px] mt-0.5">{t.home || 'Home'}</span>
            </button>

            {/* 3. Checklist Tab */}
            <button 
              onClick={() => {
                setActiveTab('checklist');
                setIsTriaging(false);
              }}
              className={`flex flex-col items-center justify-center transition-all duration-200 cursor-pointer min-h-[48px] ${
                activeTab === 'checklist' 
                  ? 'bg-primary text-white font-bold px-3.5 py-1.5 rounded-2xl' 
                  : 'text-primary-container hover:text-primary p-2'
              }`}
            >
              <ListTodo size={18} className={activeTab === 'checklist' ? 'text-white' : ''} />
              <span className="font-sans text-[10px] mt-0.5">{lang === 'de' ? 'Checkliste' : 'Checklist'}</span>
            </button>

            {/* 4. Care Log Tab */}
            <button 
              onClick={() => {
                setActiveTab('log');
                setIsTriaging(false);
              }}
              className={`flex flex-col items-center justify-center transition-all duration-200 cursor-pointer min-h-[48px] ${
                activeTab === 'log' 
                  ? 'bg-primary text-white font-bold px-3.5 py-1.5 rounded-2xl' 
                  : 'text-primary-container hover:text-primary p-2'
              }`}
            >
              <History size={18} className={activeTab === 'log' ? 'text-white' : ''} />
              <span className="font-sans text-[10px] mt-0.5">{t.careLog}</span>
            </button>

            {/* 5. Medication Tab */}
            <button 
              onClick={() => {
                setActiveTab('medication');
                setIsTriaging(false);
              }}
              className={`flex flex-col items-center justify-center transition-all duration-200 cursor-pointer relative min-h-[48px] ${
                activeTab === 'medication' 
                  ? 'bg-primary text-white font-bold px-3.5 py-1.5 rounded-2xl' 
                  : 'text-primary-container hover:text-primary p-2'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <Pill size={18} className={activeTab === 'medication' ? 'text-white' : ''} />
                {dueMedsCount > 0 && (
                  <span className="absolute -top-1.5 -right-2 bg-er-signal text-white font-extrabold text-[9px] w-4 h-4 rounded-full flex items-center justify-center border border-white shadow-xs">
                    {dueMedsCount}
                  </span>
                )}
              </div>
              <span className="font-sans text-[10px] mt-0.5">Medication</span>
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
