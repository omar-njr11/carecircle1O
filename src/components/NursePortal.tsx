import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CareCircleLogo } from '../lib/constants';
import { 
  Users, 
  CheckCircle, 
  Clock, 
  ShieldCheck, 
  Send, 
  MessageSquare, 
  Check, 
  Award,
  BookOpen,
  FolderLock,
  Image as ImageIcon,
  Paperclip,
  Mic,
  Play,
  Pause,
  ArrowLeft,
  ChevronRight,
  ChevronDown,
  Sparkles,
  FileText,
  Plus,
  Search,
  Filter,
  Eye,
  Calendar,
  Lock,
  Edit2,
  X,
  Tag,
  AlertTriangle,
  FileDown,
  Bell
} from 'lucide-react';
import { CareLogEntry, Message, Role, NoteVisibility, NurseNoteCategory, AuditLogEntry } from '../types';
import ContinuityTracker from './ContinuityTracker';
import { NurseConfidenceSelector } from './NurseConfidenceIndicator';
import { NurseMilestonesSummary } from './NurseMilestonesSummary';
import { 
  filterEntriesForNurse, 
  CATEGORY_DEFINITIONS, 
  createAuditLogEntry,
  formatReadableCareLogDate
} from '../utils/privateNurseNotes';

import ChatBubble from './chat/ChatBubble';
import ChatInput from './chat/ChatInput';
import LightboxModal from './chat/LightboxModal';

interface NursePortalProps {
  entries: CareLogEntry[];
  onAcknowledgeEntry: (
    id: string, 
    assessmentIndicator?: 'looks_okay' | 'monitor_closely' | 'please_contact',
    nurseNote?: string
  ) => void;
  onSaveNurseNote?: (entry: CareLogEntry, auditLog: AuditLogEntry) => void;
  messages: Message[];
  onSendMessage: (
    text: string, 
    attachmentType?: 'photo' | 'file' | 'voice', 
    attachmentName?: string,
    voiceDuration?: number,
    extraData?: any
  ) => void;
  onLogout: () => void;
  notifications?: any[];
  onClearNotification?: (id: string) => void;
  lang?: 'en' | 'de';
  nursePhotoUrl?: string;
  onUpdateNursePhoto?: (newPhotoUrl: string) => void;
}

export default function NursePortal({
  entries,
  onAcknowledgeEntry,
  onSaveNurseNote,
  messages,
  onSendMessage,
  onLogout,
  notifications = [],
  onClearNotification = () => {},
  lang = 'en',
  nursePhotoUrl = "https://lh3.googleusercontent.com/aida-public/AB6AXuBJNjRpfhxMuP0qnfT3byPe9EWqbuT5e1q0GWbxx2S2JyGjc0tXG8OdDCOIsjspd_Ez7r4ifPtQvxCmK4s7dYLM6R2SbLMDVPKDjR0L2rmCBk8munNOr2OrbLGYeT6-OnYkTjL6BEuA1TqQU5n35ghUVmproOAJr-vwrrOTqui9qTVROowmU17QtUewo32lvhf2r0veo5mJellVQClzSx8AZM4wL1BWX4P-u6SHfXDjKHIMsQscJHely23hFm7fLmajcGncfelzjA",
  onUpdateNursePhoto
}: NursePortalProps) {
  const [selectedFamily, setSelectedFamily] = useState('johnes_family');
  const [isPatientDetailsExpanded, setIsPatientDetailsExpanded] = useState(false);

  // Adjustable column widths
  const [queueWidth, setQueueWidth] = useState(280);
  const [chatWidth, setChatWidth] = useState(480);
  const [mobileTab, setMobileTab] = useState<'queue' | 'carelog' | 'chat'>('carelog');

  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [showNursePhotoModal, setShowNursePhotoModal] = useState(false);
  const [customPhotoInput, setCustomPhotoInput] = useState('');
  const photoFileInputRef = useRef<HTMLInputElement | null>(null);

  // Notifications Popover State
  const [showNotifPopover, setShowNotifPopover] = useState(false);
  const nurseNotifRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (nurseNotifRef.current && !nurseNotifRef.current.contains(e.target as Node)) {
        setShowNotifPopover(false);
      }
    };
    if (showNotifPopover) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showNotifPopover]);

  const unreadCount = notifications.filter(n => !n.read).length;

  // Review inputs for unacknowledged entries
  const [reviewAssessments, setReviewAssessments] = useState<Record<string, 'looks_okay' | 'monitor_closely' | 'please_contact'>>({});
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  // Private Nurse Notes: Search & Filtering state
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'nurse_only' | 'family_visible'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | NurseNoteCategory>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [dateRange, setDateRange] = useState<'all' | 'today' | '7d' | '30d'>('all');

  // Add/Edit Note Modal
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteCategory, setNoteCategory] = useState<NurseNoteCategory>('observation');
  const [visibleToFamily, setVisibleToFamily] = useState(false);

  // Column Resizing Handler
  const startResize = (e: React.MouseEvent, panel: 'queue' | 'chat') => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = panel === 'queue' ? queueWidth : chatWidth;

    const handleMove = (moveEvent: MouseEvent) => {
      const delta = panel === 'queue' 
        ? moveEvent.clientX - startX 
        : startX - moveEvent.clientX;
      const newWidth = panel === 'queue'
        ? Math.max(180, Math.min(450, startWidth + delta))
        : Math.max(300, Math.min(650, startWidth + delta));

      if (panel === 'queue') setQueueWidth(newWidth);
      else setChatWidth(newWidth);
    };

    const handleUp = () => {
      document.removeEventListener('mousemove', handleMove);
      document.removeEventListener('mouseup', handleUp);
      document.body.style.cursor = 'default';
      document.body.style.userSelect = '';
    };

    document.addEventListener('mousemove', handleMove);
    document.addEventListener('mouseup', handleUp);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  // Filter nurse entries
  const filteredEntries = filterEntriesForNurse(entries, {
    visibilityFilter,
    categoryFilter,
    searchQuery,
    dateRange
  });

  // CRITICAL RULE: Medication entries and routine checklist tasks filtered OUT of nurse care log review!
  const careLogEntries = filteredEntries.filter(entry => 
    entry.entryType !== 'medication' && 
    entry.entryType !== 'routine' &&
    (!entry.familyId || entry.familyId === selectedFamily)
  );

  const unacknowledgedCount = entries.filter(e => !e.acknowledgedByNurseId).length;

  const defaultFamilies = [
    {
      id: 'johnes_family',
      familyId: 'johnes_family',
      patientName: 'Clara Johnes',
      patientPhoto: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=200',
      patientAge: 78,
      gender: 'Female',
      bloodType: 'A+',
      weight: '62 kg',
      caregiverName: 'Joanna Johnes',
      chronicConditions: ['Hypertension', 'Osteoarthritis', 'Type 2 Diabetes'],
      allergies: 'Penicillin, Sulfa drugs',
      status: 'attention' as const,
      lastIssue: 'Symptom report: Increased fatigue & dizziness',
      unacknowledged: unacknowledgedCount,
      slaMinutes: 18,
      medications: [
        { id: 'm1', name: 'Donepezil', dose: '5mg', frequency: 'Daily at 08:00' },
        { id: 'm2', name: 'Metformin', dose: '500mg', frequency: 'Twice daily with meals' },
        { id: 'm3', name: 'Ramipril', dose: '2.5mg', frequency: 'Daily morning' }
      ],
      emergencyContact: {
        name: 'Joanna Johnes',
        relationship: 'Daughter / Primary Caregiver',
        phone: '+49 171 5550192'
      },
      careNotes: 'Patient experiences occasional morning dizziness. Preferred routine includes mild garden walking before noon. High fall prevention priority.'
    },
    {
      id: 'weber_family',
      familyId: 'weber_family',
      patientName: 'Heinrich Weber',
      patientPhoto: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200',
      patientAge: 82,
      gender: 'Male',
      bloodType: 'O-',
      weight: '74 kg',
      caregiverName: 'Markus Weber',
      chronicConditions: ['Type 2 Diabetes (Stable)', 'Heart Failure (Stage II)'],
      allergies: 'Aspirin, Iodine Contrast',
      status: 'stable' as const,
      lastIssue: 'Daily routine checklist completed',
      unacknowledged: 0,
      slaMinutes: 42,
      medications: [
        { id: 'm4', name: 'Insulin Glargine', dose: '14 units', frequency: 'Bedtime' },
        { id: 'm5', name: 'Torsemide', dose: '10mg', frequency: 'Daily morning' }
      ],
      emergencyContact: {
        name: 'Markus Weber',
        relationship: 'Son',
        phone: '+49 172 5550881'
      },
      careNotes: 'Daily fluid intake and weight checks are logged by Markus every evening.'
    },
    {
      id: 'schmidt_family',
      familyId: 'schmidt_family',
      patientName: 'Martha Schmidt',
      patientPhoto: 'https://images.unsplash.com/photo-1566616213894-2d4e1baee5d8?auto=format&fit=crop&q=80&w=200',
      patientAge: 75,
      gender: 'Female',
      bloodType: 'B+',
      weight: '58 kg',
      caregiverName: 'Elena Schmidt',
      chronicConditions: ['Dementia (Early Stage)', 'Osteoporosis'],
      allergies: 'Latex',
      status: 'urgent' as const,
      lastIssue: 'Medication double dose alert',
      unacknowledged: 2,
      slaMinutes: 8,
      medications: [
        { id: 'm6', name: 'Memantine', dose: '10mg', frequency: 'Twice daily' },
        { id: 'm7', name: 'Alendronate', dose: '70mg', frequency: 'Weekly on Sunday' }
      ],
      emergencyContact: {
        name: 'Elena Schmidt',
        relationship: 'Niece',
        phone: '+49 173 5550334'
      },
      careNotes: 'Requires smart medication strip lock. High risk of confusion during medication dosing.'
    }
  ];

  const [assignedFamilies, setAssignedFamilies] = useState<any[]>(defaultFamilies);
  const [chatMessages, setChatMessages] = useState<Message[]>(() => 
    messages.filter(m => !m.familyId || m.familyId === selectedFamily)
  );

  // Poll for assigned families from backend and local custom accounts
  useEffect(() => {
    let isMounted = true;
    const fetchFamilies = async () => {
      try {
        let apiFamilies: any[] = [];
        const res = await fetch('/api/nurse/families');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data)) apiFamilies = data;
        }

        // Merge custom profiles created during user signup
        const customProfilesRaw = localStorage.getItem('carecircle_custom_profiles');
        let customFamilies: any[] = [];
        if (customProfilesRaw) {
          try {
            const parsed = JSON.parse(customProfilesRaw);
            if (Array.isArray(parsed)) {
              customFamilies = parsed.map((cp: any) => {
                const famId = cp.familyId || cp.patientId || 'fam_custom';
                return {
                  id: famId,
                  familyId: famId,
                  patientName: cp.patientName || 'New Patient',
                  patientPhoto: cp.patientAvatarUrl || cp.patientPhotoUrl || '',
                  patientAge: cp.patientAge || 75,
                  gender: cp.gender || 'Female',
                  bloodType: cp.bloodType || 'A+',
                  weight: cp.weight ? (typeof cp.weight === 'string' ? cp.weight : `${cp.weight} kg`) : '65 kg',
                  caregiverName: cp.caregiverName || cp.emergencyContacts?.[0]?.name || 'Caregiver',
                  chronicConditions: Array.isArray(cp.chronicConditions) ? cp.chronicConditions : (cp.chronicConditions ? [cp.chronicConditions] : ['Care monitoring']),
                  allergies: Array.isArray(cp.allergies) ? cp.allergies.join(', ') : (cp.allergies || 'None reported'),
                  status: cp.status || 'stable',
                  lastIssue: 'New account onboarded',
                  unacknowledged: 0,
                  slaMinutes: 15,
                  medications: cp.medications || [],
                  medicalFiles: cp.medicalFiles || cp.reports || [],
                  emergencyContact: cp.emergencyContacts?.[0] || { name: 'Emergency Contact', relationship: 'Family', phone: '+49 171 000000' },
                  careNotes: 'Newly registered family account added to nurse queue.',
                  assignedAt: cp.assignedAt || cp.createdAt || new Date().toISOString()
                };
              });
            }
          } catch (e) {}
        }

        if (isMounted) {
          const combined = [...customFamilies, ...(apiFamilies.length > 0 ? apiFamilies : defaultFamilies)];
          const uniqueMap = new Map<string, any>();

          combined.forEach(f => {
            const fId = f.familyId || f.id;
            const pName = (f.patientName || '').trim().toLowerCase();
            const cName = (f.caregiverName || '').trim().toLowerCase();

            // Check if this family already exists by familyId/id OR by matching patientName
            const existingKey = Array.from(uniqueMap.keys()).find(k => {
              const item = uniqueMap.get(k);
              if (!item) return false;
              const itemFid = item.familyId || item.id;
              if (fId && itemFid && fId === itemFid) return true;

              const itemPName = (item.patientName || '').trim().toLowerCase();
              if (pName && itemPName && pName === itemPName && pName.length > 1) {
                return true;
              }
              return false;
            });

            if (existingKey) {
              const existingItem = uniqueMap.get(existingKey)!;
              if (Array.isArray(f.medicalFiles) && f.medicalFiles.length > (existingItem.medicalFiles?.length || 0)) {
                existingItem.medicalFiles = f.medicalFiles;
              }
              if (Array.isArray(f.medications) && f.medications.length > (existingItem.medications?.length || 0)) {
                existingItem.medications = f.medications;
              }
            } else {
              uniqueMap.set(fId || `${pName}_${cName}` || Math.random().toString(), f);
            }
          });

          const list = Array.from(uniqueMap.values());
          if (list.length > 0) {
            setAssignedFamilies(list);
          }
        }
      } catch (e) {}
    };

    fetchFamilies();
    const interval = setInterval(fetchFamilies, 3000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // Auto-select active family or newest registered family in Nurse Console
  useEffect(() => {
    if (assignedFamilies.length > 0) {
      const activeFamId = localStorage.getItem('carecircle_family_id');
      const activeMatch = activeFamId && assignedFamilies.find(f => (f.id === activeFamId || f.familyId === activeFamId));
      const selectedMatch = assignedFamilies.find(f => (f.id === selectedFamily || f.familyId === selectedFamily));

      if (activeMatch && selectedFamily === 'johnes_family') {
        setSelectedFamily(activeMatch.id || activeMatch.familyId);
      } else if (!selectedMatch) {
        setSelectedFamily(assignedFamilies[0].id || assignedFamilies[0].familyId);
      }
    }
  }, [assignedFamilies]);

  // Poll for chat messages of the selected family
  useEffect(() => {
    let isMounted = true;
    const fetchFamilyMessages = async () => {
      if (!selectedFamily) return;
      try {
        const res = await fetch(`/api/messages?familyId=${selectedFamily}`);
        if (res.ok) {
          const apiMsgs = await res.json();
          if (isMounted && Array.isArray(apiMsgs)) {
            setChatMessages(apiMsgs);
          }
        }
      } catch (e) {}
    };

    fetchFamilyMessages();
    const interval = setInterval(fetchFamilyMessages, 3000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [selectedFamily]);

  const currentFamilyObj = assignedFamilies.find(f => f.id === selectedFamily || f.familyId === selectedFamily) || assignedFamilies[0] || defaultFamilies[0];

  const handleOpenAddNote = () => {
    setEditingEntryId(null);
    setNoteTitle('');
    setNoteContent('');
    setNoteCategory('observation');
    setVisibleToFamily(false);
    setIsNoteModalOpen(true);
  };

  const handleOpenEditNote = (entry: CareLogEntry) => {
    setEditingEntryId(entry.id);
    setNoteTitle(entry.title || '');
    setNoteContent(entry.content || '');
    const category = entry.nurse_note_type ?? entry.nurseNoteType ?? 'observation';
    setNoteCategory(category);
    setVisibleToFamily(entry.visibility === 'family_visible');
    setIsNoteModalOpen(true);
  };

  const handleSaveNoteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;

    const categoryDef = CATEGORY_DEFINITIONS[noteCategory];
    const visibility: NoteVisibility = visibleToFamily ? 'family_visible' : 'nurse_only';
    
    const entryId = editingEntryId || `nurse_note_${Date.now()}`;
    const newEntry: CareLogEntry = {
      id: entryId,
      familyId: selectedFamily,
      caregiverId: 'sarah_nurse',
      caregiverName: 'Sarah Meyer, RN',
      entryType: 'note',
      title: noteTitle.trim() || `Nurse Note: ${categoryDef.label}`,
      content: noteContent.trim(),
      createdAt: 'Today, ' + new Date().toLocaleTimeString(lang === 'en' ? 'en-US' : 'de-DE', { hour: '2-digit', minute: '2-digit' }),
      acknowledgedByNurseId: 'sarah_nurse',
      visibility,
      nurse_note_type: noteCategory,
      nurseNoteType: noteCategory
    };

    const auditLog = createAuditLogEntry({
      userId: 'sarah_nurse',
      userRole: 'nurse',
      action: editingEntryId ? 'NURSE_NOTE_EDITED' : 'NURSE_NOTE_CREATED',
      entityId: entryId,
      details: {
        category: noteCategory,
        visibility,
        title: newEntry.title
      }
    });

    if (onSaveNurseNote) {
      onSaveNurseNote(newEntry, auditLog);
    }

    setIsNoteModalOpen(false);
  };

  const handleChatSend = async (
    text: string, 
    type: 'text' | 'photo' | 'voice' | 'file', 
    mediaUrl?: string, 
    extraData?: any
  ) => {
    const extraWithFamily = {
      ...extraData,
      familyId: selectedFamily
    };

    const newOptimisticMsg: Message = {
      id: `msg_${Date.now()}`,
      familyId: selectedFamily,
      senderId: 'sarah_nurse',
      senderName: 'Nurse Sarah Meyer',
      senderRole: 'nurse',
      content: text || (type === 'photo' ? 'Photo attachment' : type === 'voice' ? 'Voice message' : 'File attachment'),
      type: type,
      mediaUrl: mediaUrl || extraData?.mediaUrl,
      duration: extraData?.duration,
      voiceDuration: extraData?.duration,
      fileName: extraData?.fileName,
      fileSize: extraData?.fileSize,
      waveform: extraData?.waveform,
      createdAt: 'Today, ' + new Date().toLocaleTimeString(lang === 'en' ? 'en-US' : 'de-DE', { hour: '2-digit', minute: '2-digit' })
    };

    setChatMessages(prev => [...prev, newOptimisticMsg]);

    // Trigger parent callback (which updates state and persists to /api/messages)
    onSendMessage(
      text, 
      type === 'text' ? undefined : type, 
      mediaUrl, 
      extraData?.duration, 
      extraWithFamily
    );
  };

  // Sort assigned families by status urgency (urgent > attention > stable) and SLA minutes ascending
  const sortedAssignedFamilies = [...assignedFamilies].sort((a, b) => {
    const statusRank: Record<string, number> = { urgent: 1, attention: 2, stable: 3 };
    const rankA = statusRank[a.status] || 4;
    const rankB = statusRank[b.status] || 4;
    if (rankA !== rankB) return rankA - rankB;
    return (a.slaMinutes ?? 999) - (b.slaMinutes ?? 999);
  });

  return (
    <div className="h-full w-full max-w-full flex flex-col bg-surface-container-low text-left overflow-x-hidden font-sans fixed inset-0 z-40">
      
      {/* Lightbox Modal */}
      <LightboxModal imageUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />

      {/* Top Console Bar */}
      <header className="bg-primary text-white px-3 sm:px-5 py-2 sm:py-2.5 flex items-center justify-between flex-shrink-0 z-30 shadow-md border-b border-primary-container/50 max-w-full !overflow-visible relative">
        <div className="flex items-center gap-2 sm:gap-3.5 min-w-0 pr-1">
          <CareCircleLogo className="h-8 w-8 rounded-full bg-white/15 p-1 sm:p-1.5 flex-shrink-0 shadow-xs" />
          
          {/* Nurse Profile Picture with Edit trigger */}
          <button 
            type="button"
            onClick={() => setShowNursePhotoModal(true)}
            className="relative group cursor-pointer flex-shrink-0 focus:outline-none"
            title="Change profile picture"
          >
            <img 
              src={nursePhotoUrl} 
              alt="Nurse Sarah" 
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-full object-cover border-2 border-secondary shadow-sm group-hover:opacity-90 transition-opacity"
            />
            <div className="absolute inset-0 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <Edit2 size={12} className="text-white" />
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 sm:w-4 sm:h-4 bg-secondary rounded-full border border-primary flex items-center justify-center shadow-xs">
              <Edit2 size={8} className="text-primary sm:w-2.2 sm:h-2.2" />
            </span>
          </button>

          <div className="min-w-0 flex-1">
            <h1 className="text-xs sm:text-base font-extrabold leading-tight flex items-center gap-1.5 sm:gap-2 text-white min-w-0">
              <span className="tracking-tight truncate hidden xs:inline">CareCircle Console</span>
              <span className="text-[10px] sm:text-xs bg-secondary text-primary px-2 sm:px-2.5 py-0.5 rounded-md font-black shadow-2xs border border-secondary inline-flex items-center shrink-0">
                Sarah Meyer, RN
              </span>
            </h1>
            <p className="text-[11px] text-light-sage font-medium font-mono hidden sm:block truncate mt-0.5">
              Berlin Pflegedienst Nord-West · Active Duty
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Notification Bell Button */}
          <div className="relative z-50" ref={nurseNotifRef}>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowNotifPopover(prev => !prev);
              }}
              className="p-1.5 sm:p-2 rounded-full bg-white/15 hover:bg-white/25 active:scale-95 text-white transition-all cursor-pointer relative flex items-center justify-center border border-white/20"
              title="Console Notifications"
              aria-label="Console Notifications"
            >
              <Bell size={16} className="sm:w-4.5 sm:h-4.5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 w-3.5 h-3.5 sm:w-4 sm:h-4 bg-er-signal text-white text-[9px] sm:text-[10px] font-bold rounded-full flex items-center justify-center shadow-2xs pointer-events-none">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* Notification Dropdown */}
            {showNotifPopover && (
              <div 
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 top-11 w-72 sm:w-80 max-w-[85vw] bg-surface rounded-2xl shadow-2xl border border-outline-variant/30 z-50 max-h-96 overflow-y-auto text-on-surface text-left animate-fade-in"
              >
                <div className="p-3 border-b border-outline-variant/20 flex items-center justify-between bg-surface-container-low rounded-t-2xl">
                  <h3 className="font-sans text-xs font-bold text-primary flex items-center gap-1.5">
                    <span>Nurse Alerts & Updates</span>
                    {unreadCount > 0 && (
                      <span className="px-1.5 py-0.2 bg-er-signal/15 text-er-signal text-[10px] font-bold rounded-md">
                        {unreadCount} new
                      </span>
                    )}
                  </h3>
                </div>
                {notifications.length === 0 ? (
                  <div className="p-6 text-center space-y-1">
                    <Bell size={20} className="mx-auto text-outline/50 mb-1" />
                    <p className="text-xs font-semibold text-primary">No new alerts</p>
                    <p className="text-[11px] text-primary-container">Care circle console is up to date.</p>
                  </div>
                ) : (
                  notifications.map(n => (
                    <div 
                      key={n.id} 
                      onClick={() => {
                        if (onClearNotification) onClearNotification(n.id);
                        setShowNotifPopover(false);
                        if (n.patientId || n.familyId) {
                          setSelectedFamily(n.familyId || n.patientId || 'johnes_family');
                        }
                      }}
                      className={`p-3 border-b border-outline-variant/15 hover:bg-surface-container-low cursor-pointer transition-colors ${!n.read ? 'bg-secondary/15' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-sans font-bold text-xs text-primary">{n.patientName || 'Care Alert'}</p>
                        {!n.read && <span className="w-2 h-2 rounded-full bg-er-signal shrink-0" />}
                      </div>
                      <p className="font-sans text-xs text-primary-container mt-0.5 leading-snug">{n.message}</p>
                      <p className="font-sans text-[10px] text-outline mt-1 font-mono">{n.timestamp || 'Just now'}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          <button 
            onClick={onLogout}
            className="bg-white/15 hover:bg-white/25 active:scale-95 text-white font-extrabold text-[11px] sm:text-xs px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl border border-white/20 transition-all cursor-pointer flex-shrink-0 shadow-xs"
          >
            Sign Out
          </button>
        </div>
      </header>

      {/* Mobile Navigation Tab Bar (<1024px) */}
      <div className="flex lg:hidden bg-primary text-white p-1.5 border-b border-white/15 gap-1.5 text-xs flex-shrink-0 z-20 shadow-md max-w-full overflow-x-hidden">
        <button 
          onClick={() => setMobileTab('queue')}
          className={`flex-1 min-w-0 py-2 rounded-xl font-extrabold transition-all text-center flex items-center justify-center gap-1.5 text-[11px] sm:text-xs ${
            mobileTab === 'queue' ? 'bg-secondary text-primary shadow-sm' : 'text-white/90 hover:bg-white/10'
          }`}
        >
          <Users size={14} className="shrink-0" />
          <span className="truncate">Queue ({assignedFamilies.length})</span>
        </button>
        <button 
          onClick={() => setMobileTab('carelog')}
          className={`flex-1 min-w-0 py-2 rounded-xl font-extrabold transition-all text-center flex items-center justify-center gap-1.5 text-[11px] sm:text-xs ${
            mobileTab === 'carelog' ? 'bg-secondary text-primary shadow-sm' : 'text-white/90 hover:bg-white/10'
          }`}
        >
          <FileText size={14} className="shrink-0" />
          <span className="truncate">Care Log</span>
        </button>
        <button 
          onClick={() => setMobileTab('chat')}
          className={`flex-1 min-w-0 py-2 rounded-xl font-extrabold transition-all text-center flex items-center justify-center gap-1.5 relative text-[11px] sm:text-xs ${
            mobileTab === 'chat' ? 'bg-secondary text-primary shadow-sm' : 'text-white/90 hover:bg-white/10'
          }`}
        >
          <MessageSquare size={14} className="shrink-0" />
          <span className="truncate">Chat</span>
          <span className="w-2 h-2 rounded-full bg-monitor-moss animate-pulse border border-primary shrink-0" />
        </button>
      </div>

      {/* 3-COLUMN DESKTOP / TABBED MOBILE BODY */}
      <div className="flex-1 flex overflow-hidden relative max-w-full w-full" id="nurse-dashboard">
        
        {/* COLUMN 1: QUEUE (left) */}
        <div 
          id="queue-panel"
          className={`h-full flex-col bg-surface-container-lowest dark:bg-surface-container border-r border-outline-variant/30 flex-shrink-0 max-w-full ${
            mobileTab === 'queue' ? 'flex w-full min-w-0' : 'hidden lg:flex'
          }`}
          style={{ 
            width: typeof window !== 'undefined' && window.innerWidth >= 1024 ? queueWidth : '100%', 
            minWidth: typeof window !== 'undefined' && window.innerWidth >= 1024 ? 180 : '100%', 
            maxWidth: typeof window !== 'undefined' && window.innerWidth >= 1024 ? 450 : '100%' 
          }}
        >
          <div className="p-3 sm:p-4 border-b border-outline-variant/30 bg-surface-container-low dark:bg-surface-container-high">
            <h2 className="text-sm sm:text-base font-bold text-primary dark:text-on-surface">Priority Care Queue</h2>
            <p className="text-xs text-primary-container dark:text-outline">{assignedFamilies.length} assigned families</p>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-outline-variant/20">
            {/* Care Queue List */}
            {sortedAssignedFamilies.map((family, idx) => (
              <div 
                key={family.id || family.familyId || `fam_${idx}`}
                onClick={() => {
                  setSelectedFamily(family.id || family.familyId);
                  setMobileTab('carelog');
                }}
                className={`p-3.5 sm:p-4 cursor-pointer hover:bg-surface-container-low transition-colors relative ${
                  selectedFamily === family.id ? 'bg-surface-container-low dark:bg-surface-container-high border-l-4 border-l-secondary' : ''
                }`}
              >
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-bold text-sm text-primary dark:text-on-surface">{family.patientName}</p>
                    <p className="text-xs text-primary-container dark:text-outline">Caregiver: {family.caregiverName}</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    family.status === 'urgent' ? 'bg-er-signal/15 text-er-signal border border-er-signal/30' :
                    family.status === 'attention' ? 'bg-alert-amber-dark/15 text-alert-amber-dark border border-alert-amber-dark/30' :
                    'bg-monitor-moss/15 text-monitor-moss border border-monitor-moss/30'
                  }`}>
                    {family.status}
                  </span>
                </div>

                <p className="text-xs text-primary-container dark:text-outline mt-1 line-clamp-1">{family.lastIssue}</p>

                <div className="flex items-center justify-between mt-2 pt-2 border-t border-outline-variant/15">
                  <div className="flex items-center gap-1.5">
                    {family.unacknowledged > 0 && (
                      <span className="px-2 py-0.5 bg-er-signal text-white text-[10px] rounded-full font-bold animate-pulse">
                        {family.unacknowledged} New
                      </span>
                    )}
                  </div>
                  <span className={`text-[11px] font-mono font-bold flex items-center gap-1 ${
                    family.slaMinutes < 30 ? 'text-er-signal' : family.slaMinutes < 60 ? 'text-alert-amber-dark' : 'text-primary-container dark:text-outline'
                  }`}>
                    <Clock size={11} /> {family.slaMinutes}m SLA
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* RESIZER 1 (Desktop only) */}
        <div 
          className="hidden lg:block w-1 bg-outline-variant/40 hover:bg-secondary cursor-col-resize transition-colors relative z-20 flex-shrink-0"
          onMouseDown={(e) => startResize(e, 'queue')}
        />

        {/* COLUMN 2: CARE LOG & PATIENT INFO (center) */}
        <div className={`flex-1 flex-col min-w-0 max-w-full overflow-y-auto bg-surface-container-lowest dark:bg-surface-container ${
          mobileTab === 'carelog' ? 'flex w-full' : 'hidden lg:flex'
        }`}>
          
          {/* Extendable Patient Details Capsule */}
          <div className="sticky top-0 bg-surface-container-lowest dark:bg-surface-container border-b border-outline-variant/30 p-2.5 sm:p-3 z-10 flex-shrink-0 shadow-elevation-1">
            <motion.div 
              layout
              onClick={() => setIsPatientDetailsExpanded(!isPatientDetailsExpanded)}
              className="w-full bg-surface-container-low dark:bg-surface-container-high border border-outline-variant/30 rounded-2xl p-3 sm:p-3.5 transition-colors cursor-pointer shadow-2xs hover:border-primary/40 overflow-hidden"
            >
              {/* Capsule Header Row */}
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full overflow-hidden bg-surface-container border border-outline-variant/40 flex-shrink-0 flex items-center justify-center font-bold text-xs text-primary">
                    {currentFamilyObj.patientPhoto ? (
                      <img src={currentFamilyObj.patientPhoto} alt={currentFamilyObj.patientName} className="w-full h-full object-cover" />
                    ) : (
                      <span className="uppercase">{currentFamilyObj.patientName ? currentFamilyObj.patientName.slice(0, 2) : 'PT'}</span>
                    )}
                  </div>
                  <div className="min-w-0 text-left">
                    <div className="flex items-center gap-2">
                      <h2 className="text-xs sm:text-sm font-bold text-primary dark:text-on-surface truncate">
                        {currentFamilyObj.patientName}
                      </h2>
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider shrink-0 ${
                        currentFamilyObj.status === 'stable' ? 'bg-monitor-moss/15 text-monitor-moss border border-monitor-moss/30' :
                        currentFamilyObj.status === 'attention' ? 'bg-alert-amber-dark/15 text-alert-amber-dark border border-alert-amber-dark/30' :
                        'bg-er-signal/15 text-er-signal border border-er-signal/30'
                      }`}>
                        {currentFamilyObj.status}
                      </span>
                    </div>
                    <p className="text-[10px] sm:text-[11px] text-primary-container dark:text-outline truncate">
                      {currentFamilyObj.patientAge}y · {currentFamilyObj.gender} · ID: {currentFamilyObj.id}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[11px] font-bold text-primary dark:text-on-surface bg-surface-container-lowest dark:bg-surface-container px-2.5 py-1 rounded-full border border-outline-variant/20 flex items-center gap-1.5 shadow-2xs">
                    <span>{isPatientDetailsExpanded ? 'Collapse' : 'Details'}</span>
                    <motion.div animate={{ rotate: isPatientDetailsExpanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
                      <ChevronDown className="w-3.5 h-3.5 text-primary-container" />
                    </motion.div>
                  </span>
                </div>
              </div>

              {/* Expanded Details Body */}
              <AnimatePresence>
                {isPatientDetailsExpanded && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0, marginTop: 0 }}
                    animate={{ opacity: 1, height: 'auto', marginTop: 12 }}
                    exit={{ opacity: 0, height: 0, marginTop: 0 }}
                    transition={{ duration: 0.25, ease: "easeInOut" }}
                    className="overflow-hidden pt-3 border-t border-outline-variant/20 space-y-3 text-xs text-left cursor-default" 
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Quick Vitals / Info grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      <div className="p-2 bg-surface-container-lowest dark:bg-surface-container rounded-xl border border-outline-variant/20">
                        <p className="text-[10px] text-primary-container dark:text-outline font-medium">Blood Type</p>
                        <p className="text-xs font-bold text-primary dark:text-on-surface">{currentFamilyObj.bloodType || 'Unknown'}</p>
                      </div>
                      <div className="p-2 bg-surface-container-lowest dark:bg-surface-container rounded-xl border border-outline-variant/20">
                        <p className="text-[10px] text-primary-container dark:text-outline font-medium">Weight</p>
                        <p className="text-xs font-bold text-primary dark:text-on-surface">{currentFamilyObj.weight || '—'}</p>
                      </div>
                      <div className="p-2 bg-surface-container-lowest dark:bg-surface-container rounded-xl border border-outline-variant/20 col-span-2 sm:col-span-1">
                        <p className="text-[10px] text-primary-container dark:text-outline font-medium">Caregiver</p>
                        <p className="text-xs font-bold text-primary dark:text-on-surface truncate">{currentFamilyObj.caregiverName}</p>
                      </div>
                    </div>

                    {/* Allergies if present */}
                    {currentFamilyObj.allergies && (
                      <div className="p-2 bg-er-signal/10 border border-er-signal/20 rounded-xl flex items-center gap-2">
                        <AlertTriangle className="text-er-signal flex-shrink-0" size={15} />
                        <p className="text-[11px] text-er-signal font-semibold">
                          Allergies: {Array.isArray(currentFamilyObj.allergies) ? (currentFamilyObj.allergies as string[]).join(', ') : String(currentFamilyObj.allergies)}
                        </p>
                      </div>
                    )}

                    {/* Detailed Sections */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                      <div className="p-2.5 bg-surface-container-lowest dark:bg-surface-container rounded-xl border border-outline-variant/20">
                        <p className="font-bold text-primary dark:text-on-surface text-[11px] mb-0.5">Chronic Conditions</p>
                        <p className="text-primary-container dark:text-outline text-[11px]">
                          {Array.isArray(currentFamilyObj.chronicConditions) 
                            ? currentFamilyObj.chronicConditions.join(', ') 
                            : currentFamilyObj.chronicConditions || 'None recorded'}
                        </p>
                      </div>

                      <div className="p-2.5 bg-surface-container-lowest dark:bg-surface-container rounded-xl border border-outline-variant/20">
                        <p className="font-bold text-primary dark:text-on-surface text-[11px] mb-0.5">Current Medications</p>
                        <ul className="list-disc list-inside text-primary-container dark:text-outline text-[11px] space-y-0.5">
                          {currentFamilyObj.medications && currentFamilyObj.medications.length > 0 ? (
                            currentFamilyObj.medications.map((med: any, idx: number) => (
                              <li key={med.id || `med_${idx}`}>
                                {typeof med === 'string' ? med : `${med.name || ''} ${med.dose || ''} ${med.frequency ? `(${med.frequency})` : ''}`.trim()}
                              </li>
                            ))
                          ) : (
                            <li>None recorded</li>
                          )}
                        </ul>
                      </div>

                      <div className="p-2.5 bg-surface-container-lowest dark:bg-surface-container rounded-xl border border-outline-variant/20">
                        <p className="font-bold text-primary dark:text-on-surface text-[11px] mb-0.5">Emergency Contact</p>
                        <p className="text-primary-container dark:text-outline text-[11px]">
                          {currentFamilyObj.emergencyContact?.name} ({currentFamilyObj.emergencyContact?.relationship})<br/>
                          <span className="font-mono text-[10px] text-primary dark:text-on-surface font-semibold">{currentFamilyObj.emergencyContact?.phone}</span>
                        </p>
                      </div>

                      <div className="p-2.5 bg-surface-container-lowest dark:bg-surface-container rounded-xl border border-outline-variant/20 col-span-1 sm:col-span-2">
                        <div className="flex items-center justify-between mb-1.5">
                          <p className="font-bold text-primary dark:text-on-surface text-[11px] flex items-center gap-1.5">
                            <FileText size={14} className="text-primary-container" />
                            Reports & Clinical Files
                          </p>
                          <span className="text-[10px] bg-primary-container/10 text-primary-container font-bold px-2 py-0.5 rounded-full">
                            {currentFamilyObj.medicalFiles?.length || 0} Files
                          </span>
                        </div>
                        {(!currentFamilyObj.medicalFiles || currentFamilyObj.medicalFiles.length === 0) ? (
                          <p className="text-primary-container dark:text-outline text-[11px] italic">No lab reports or medical files uploaded yet.</p>
                        ) : (
                          <div className="space-y-1.5">
                            {currentFamilyObj.medicalFiles.map((file: any, idx: number) => (
                              <div key={file.id || `file_${idx}`} className="flex items-center justify-between p-2 bg-surface-container-low dark:bg-surface-container-high rounded-lg border border-outline-variant/15 text-[11px]">
                                <div className="flex items-center gap-2 min-w-0 pr-2">
                                  <FileText size={15} className="text-primary flex-shrink-0" />
                                  <div className="min-w-0">
                                    <p className="font-bold text-primary dark:text-on-surface truncate">{file.name}</p>
                                    <p className="text-[9px] text-outline">{file.date} {file.type ? `· ${file.type}` : ''} {file.size ? `· ${file.size}` : ''}</p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (file.fileUrl) {
                                      const a = document.createElement('a');
                                      a.href = file.fileUrl;
                                      a.download = file.name;
                                      document.body.appendChild(a);
                                      a.click();
                                      document.body.removeChild(a);
                                    } else {
                                      const blob = new Blob([`Report Document: ${file.name}\nDate: ${file.date}\nPatient: ${currentFamilyObj.patientName}`], { type: 'text/plain' });
                                      const url = URL.createObjectURL(blob);
                                      const a = document.createElement('a');
                                      a.href = url;
                                      a.download = file.name.endsWith('.pdf') ? file.name.replace('.pdf', '.txt') : file.name;
                                      document.body.appendChild(a);
                                      a.click();
                                      document.body.removeChild(a);
                                      URL.revokeObjectURL(url);
                                    }
                                  }}
                                  className="px-2 py-1 bg-primary hover:bg-primary/90 text-white font-bold text-[10px] rounded-md flex items-center gap-1 flex-shrink-0 cursor-pointer shadow-2xs"
                                >
                                  <FileDown size={12} />
                                  <span>Download</span>
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </div>

          {/* Care Log & Clinical Tools Scroll Area */}
          <div className="p-3 sm:p-4 space-y-5 sm:space-y-6">
            
            {/* Continuity Tracker Header */}
            <ContinuityTracker
              assignedAt={currentFamilyObj?.assignedAt || (currentFamilyObj?.familyId === 'johnes_family' ? '2026-01-22T08:00:00Z' : new Date().toISOString())}
              nurseName="Nurse Sarah Meyer"
              variant="nurse_portal_header"
            />

            {/* Confidence Status Selector */}
            <NurseConfidenceSelector
              familyId={selectedFamily}
              assignedNurseId="sarah_nurse"
              nurseId="sarah_nurse"
              nurseName="Nurse Sarah Meyer"
              nurseRole="nurse"
            />

            {/* Care Log Timeline Block */}
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-outline-variant/20 pb-3">
                <div>
                  <h3 className="text-base font-bold text-primary dark:text-on-surface">Patient Care Logs</h3>
                  <p className="text-xs text-primary-container dark:text-outline">
                    Review symptom reports and record private nurse observations ({careLogEntries.length} entries)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleOpenAddNote}
                  className="cc-btn-primary !min-h-[44px] !px-3.5 !py-2 !text-xs"
                >
                  <Plus size={16} /> Add Private Note
                </button>
              </div>

              {/* Search & Filters */}
              <div className="bg-surface-container-low dark:bg-surface-container-high p-3 rounded-2xl border border-outline-variant/30 space-y-2">
                <div className="flex gap-2 items-center">
                  <div className="relative flex-1">
                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-primary-container dark:text-outline" />
                    <input 
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search log or nurse note..."
                      className="cc-input !py-1.5 !pl-8"
                    />
                  </div>
                  <select
                    value={visibilityFilter}
                    onChange={(e) => setVisibilityFilter(e.target.value as any)}
                    className="bg-surface-container-lowest dark:bg-surface-container border border-outline-variant/40 rounded-xl px-2.5 py-1.5 text-xs text-primary dark:text-on-surface font-bold"
                  >
                    <option value="all">All Notes</option>
                    <option value="nurse_only">🔒 Staff Only</option>
                    <option value="family_visible">👁 Family Visible</option>
                  </select>
                </div>
              </div>

              {/* Care Log List (MEDICATION ENTRIES EXCLUDED) */}
              {careLogEntries.length === 0 ? (
                <div className="bg-surface-container-low dark:bg-surface-container p-8 rounded-2xl text-center text-xs text-primary-container dark:text-outline border border-outline-variant/20 italic">
                  No care log entries match the current filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {careLogEntries.map((entry, idx) => {
                    const isUnack = !entry.acknowledgedByNurseId;
                    const isNurseNote = entry.entryType === 'note';

                    return (
                      <div 
                        key={entry.id || `care_log_${idx}`} 
                        className={`p-4 rounded-2xl border transition-all ${
                          isNurseNote 
                            ? 'bg-light-sage/20 border-light-sage/40' 
                            : isUnack 
                            ? 'bg-surface-container-lowest dark:bg-surface-container border-secondary shadow-elevation-1' 
                            : 'bg-surface-container-lowest dark:bg-surface-container border-outline-variant/30'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-xs text-primary dark:text-on-surface">{entry.title}</span>
                              <span className="text-[10px] font-mono text-primary-container dark:text-outline">{formatReadableCareLogDate(entry.createdAt, lang)}</span>
                              {entry.visibility === 'nurse_only' && (
                                <span className="bg-primary text-white text-[9px] px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                                  <Lock size={9} /> Staff Only
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-primary dark:text-on-surface mt-1 leading-relaxed">{entry.content}</p>
                            <p className="text-[10px] text-primary-container dark:text-outline mt-1">Logged by {entry.caregiverName}</p>
                          </div>

                          {/* Acknowledge Button or Status */}
                          {isUnack && !isNurseNote ? (
                            <button 
                              type="button"
                              onClick={() => onAcknowledgeEntry(entry.id, 'looks_okay', 'Reviewed by nurse')}
                              className="cc-btn-primary !min-h-[36px] !px-3 !py-1.5 !text-xs shrink-0"
                            >
                              Acknowledge
                            </button>
                          ) : (
                            <div className="flex items-center gap-1.5 text-[11px] text-monitor-moss font-bold flex-shrink-0">
                              <CheckCircle size={14} /> Seen
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

            </div>
          </div>
        </div>

        {/* RESIZER 2 (Desktop only) */}
        <div 
          className="hidden lg:block w-1 bg-outline-variant/40 hover:bg-secondary cursor-col-resize transition-colors relative z-20 flex-shrink-0"
          onMouseDown={(e) => startResize(e, 'chat')}
        />

        {/* COLUMN 3: CHAT (right) */}
        <div 
          id="chat-panel"
          className={`h-full flex-col bg-surface-container-lowest dark:bg-surface-container border-l border-outline-variant/30 flex-shrink-0 min-h-0 min-w-0 max-w-full ${
            mobileTab === 'chat' ? 'flex w-full flex-1' : 'hidden lg:flex'
          }`}
          style={{ 
            width: typeof window !== 'undefined' && window.innerWidth >= 1024 ? chatWidth : '100%', 
            minWidth: typeof window !== 'undefined' && window.innerWidth >= 1024 ? 320 : '100%', 
            maxWidth: typeof window !== 'undefined' && window.innerWidth >= 1024 ? 650 : '100%' 
          }}
        >
          {/* Header */}
          <div className="p-3 sm:p-4 border-b border-outline-variant/30 bg-surface-container-low dark:bg-surface-container-high flex items-center justify-between flex-shrink-0">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-primary dark:text-on-surface">{currentFamilyObj.patientName} Chat</h2>
              <p className="text-xs text-primary-container dark:text-outline">Caregiver: {currentFamilyObj.caregiverName}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] bg-monitor-moss/15 text-monitor-moss px-2 py-0.5 rounded-full font-bold">Live Thread</span>
              <span className="w-2.5 h-2.5 rounded-full bg-monitor-moss animate-pulse" title="Live thread" />
            </div>
          </div>

          {/* Messages Thread */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-3 bg-surface-container-lowest/50 dark:bg-surface-container/50">
            {chatMessages.length === 0 ? (
              <div className="text-center py-12 text-primary-container dark:text-outline text-xs italic">
                No past chat history with {currentFamilyObj.caregiverName}. Start typing below.
              </div>
            ) : (
              chatMessages.map((msg, idx) => (
                <ChatBubble 
                  key={msg.id || `chat_msg_${idx}`} 
                  message={msg} 
                  isNurse={true} 
                  onOpenLightbox={(url) => setLightboxUrl(url)} 
                />
              ))
            )}
          </div>

          {/* Chat Input Footer */}
          <div className="p-2.5 sm:p-3 border-t border-light-sage/30 bg-white flex-shrink-0">
            <ChatInput 
              onSend={handleChatSend} 
              familyId={selectedFamily} 
              placeholder={`Message ${currentFamilyObj.caregiverName}...`} 
            />
          </div>
        </div>

      </div>

      {/* PRIVATE NURSE NOTE MODAL */}
      {isNoteModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-light-sage/30">
            <div className="flex justify-between items-center border-b border-light-sage/20 pb-3">
              <h3 className="font-bold text-base text-primary">
                {editingEntryId ? 'Edit Private Nurse Note' : 'Add Private Nurse Note'}
              </h3>
              <button onClick={() => setIsNoteModalOpen(false)} className="text-primary-container hover:text-primary">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveNoteSubmit} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-primary block mb-1">Category</label>
                <select 
                  value={noteCategory} 
                  onChange={(e) => setNoteCategory(e.target.value as any)}
                  className="w-full bg-surface-container-low border border-light-sage/40 rounded-xl p-2.5 text-xs text-primary font-bold"
                >
                  <option value="observation">Observation</option>
                  <option value="follow_up">Follow-up needed</option>
                  <option value="education_needed">Education needed</option>
                  <option value="family_dynamic">Family dynamic</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-primary block mb-1">Note Title</label>
                <input 
                  type="text"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="e.g. Dizziness observation & hydration advice"
                  className="w-full bg-surface-container-low border border-light-sage/40 rounded-xl p-2.5 text-xs text-primary"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-primary block mb-1">Clinical Details</label>
                <textarea 
                  required
                  rows={4}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder="Enter confidential observation details..."
                  className="w-full bg-surface-container-low border border-light-sage/40 rounded-xl p-2.5 text-xs text-primary resize-none"
                />
              </div>

              <div className="flex items-center justify-between p-3 bg-surface-container-low rounded-xl border border-light-sage/20">
                <span className="text-xs font-bold text-primary">Visible to family</span>
                <button 
                  type="button" 
                  onClick={() => setVisibleToFamily(!visibleToFamily)}
                  className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer ${
                    visibleToFamily ? 'bg-primary' : 'bg-light-sage'
                  }`}
                >
                  <div className={`w-4 h-4 rounded-full bg-white transition-transform absolute top-1 ${
                    visibleToFamily ? 'translate-x-6' : 'translate-x-1'
                  }`} />
                </button>
              </div>

              <button 
                type="submit"
                className="w-full py-3 bg-primary hover:bg-primary/90 text-white font-bold text-sm rounded-xl cursor-pointer"
              >
                Save Note
              </button>
            </form>
          </div>
        </div>
      )}

      {/* NURSE PROFILE PICTURE EDIT MODAL */}
      {showNursePhotoModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl border border-light-sage/30 text-left animate-fade-in">
            <div className="flex justify-between items-center border-b border-light-sage/20 pb-3">
              <div>
                <h3 className="font-bold text-base text-primary">
                  Nurse Profile Picture
                </h3>
                <p className="text-xs text-primary-container">
                  Update Nurse Sarah's profile photo
                </p>
              </div>
              <button onClick={() => setShowNursePhotoModal(false)} className="text-primary-container hover:text-primary cursor-pointer">
                <X size={20} />
              </button>
            </div>

            {/* Current photo preview */}
            <div className="flex flex-col items-center justify-center py-2 space-y-2">
              <div className="w-24 h-24 rounded-full p-1 border-2 border-secondary shadow-md bg-white">
                <img 
                  src={nursePhotoUrl} 
                  alt="Current Sarah Meyer photo" 
                  className="w-full h-full object-cover rounded-full"
                />
              </div>
            </div>

            {/* File Upload Option */}
            <div className="space-y-2 pt-2">
              <input 
                type="file" 
                ref={photoFileInputRef} 
                accept="image/*" 
                className="hidden" 
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = (evt) => {
                    const result = evt.target?.result as string;
                    if (result && onUpdateNursePhoto) {
                      onUpdateNursePhoto(result);
                      setShowNursePhotoModal(false);
                    }
                  };
                  reader.readAsDataURL(file);
                }}
              />
              <button
                type="button"
                onClick={() => photoFileInputRef.current?.click()}
                className="w-full py-3 bg-primary hover:bg-primary/90 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm"
              >
                <Edit2 size={16} />
                <span>Upload photo from device / camera</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      <LightboxModal imageUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />

    </div>
  );
}
