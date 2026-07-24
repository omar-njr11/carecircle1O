import React, { useState } from 'react';
import { 
  Plus, 
  Clock, 
  CheckCircle2, 
  Calendar, 
  Smile, 
  Activity, 
  FileText, 
  User, 
  PlusCircle, 
  Sparkles,
  Download,
  Eye,
  BookOpen,
  Users,
  RotateCcw,
  Pill,
  X,
  ChevronDown,
  ChevronUp,
  Layers
} from 'lucide-react';
import { motion } from 'motion/react';
import { CareLogEntry, CareLogType, NurseNoteCategory } from '../types';
import NurseAcknowledgement from './NurseAcknowledgement';
import ExportButton from './ExportButton';
import { filterEntriesForCaregiver, CATEGORY_DEFINITIONS, formatReadableCareLogDate } from '../utils/privateNurseNotes';
import { CareLogStatusHeader } from './NurseConfidenceIndicator';
import { Button } from './ui/Button';
import { listContainer, listItem } from '../lib/motion';

interface CareLogProps {
  entries: CareLogEntry[];
  onAddEntry: (type: CareLogType, title: string, content: string, urgent: boolean) => void;
  onTriggerExport: () => void;
  onResetLogs?: () => void;
  lang?: 'en' | 'de';
}

interface LogGroup {
  id: string;
  isGroup: true;
  type: CareLogType;
  title: string;
  dateLabel?: string;
  count: number;
  entries: CareLogEntry[];
}

type DisplayTimelineItem = CareLogEntry | LogGroup;

export default function CareLog({ entries, onAddEntry, onTriggerExport, onResetLogs, lang = 'en' }: CareLogProps) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [logType, setLogType] = useState<CareLogType>('symptom');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isUrgent, setIsUrgent] = useState(false);
  const [activeTooltipId, setActiveTooltipId] = useState<string | null>(null);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  // Requirement 4: Nurse-only entries and routine checklist tasks are COMPLETELY HIDDEN from caregiver care log view
  const visibleEntries = filterEntriesForCaregiver(entries).filter(e => e.entryType !== 'routine');

  const toggleGroup = (groupId: string) => {
    setExpandedGroups(prev => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  // Group ALL medication entries taken on the same day into a single daily medication dropdown group
  const displayTimelineItems = React.useMemo(() => {
    const items: DisplayTimelineItem[] = [];
    const processedMedKeys = new Set<string>();

    const getEntryDateKey = (createdAt: any) => {
      const d = new Date(createdAt);
      if (isNaN(d.getTime())) return 'unknown-date';
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    const getReadableDateLabel = (createdAt: any) => {
      const d = new Date(createdAt);
      if (isNaN(d.getTime())) return '';
      const now = new Date();
      const isToday = d.toDateString() === now.toDateString();
      const yesterday = new Date();
      yesterday.setDate(now.getDate() - 1);
      const isYesterday = d.toDateString() === yesterday.toDateString();

      if (isToday) return lang === 'en' ? 'Today' : 'Heute';
      if (isYesterday) return lang === 'en' ? 'Yesterday' : 'Gestern';
      
      return d.toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-US', {
        month: 'short',
        day: 'numeric'
      });
    };

    for (let i = 0; i < visibleEntries.length; i++) {
      const current = visibleEntries[i];
      const isMed = current.entryType === 'medication' || (current as any).nurse_note_type === 'medication';

      if (isMed) {
        const dateKey = getEntryDateKey(current.createdAt);

        if (processedMedKeys.has(dateKey)) {
          continue;
        }

        const matchingEntries = visibleEntries.filter(e => {
          const eIsMed = e.entryType === 'medication' || (e as any).nurse_note_type === 'medication';
          const eDateKey = getEntryDateKey(e.createdAt);
          return eIsMed && eDateKey === dateKey;
        });

        processedMedKeys.add(dateKey);

        const dateLabel = getReadableDateLabel(current.createdAt);
        const groupTitle = lang === 'en' ? 'Medication Log' : 'Medikationsprotokoll';

        items.push({
          id: `med-group-daily-${dateKey}`,
          isGroup: true,
          type: 'medication',
          title: groupTitle,
          dateLabel,
          count: matchingEntries.length,
          entries: matchingEntries
        });
      } else {
        items.push(current);
      }
    }

    return items;
  }, [visibleEntries, lang]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    onAddEntry(logType, title, content, isUrgent);
    
    // Reset form
    setTitle('');
    setContent('');
    setIsUrgent(false);
    setShowAddModal(false);
  };

  const handleResetClick = () => {
    if (window.confirm(lang === 'en' ? 'Are you sure you want to reset all care logs?' : 'Möchten Sie wirklich alle Pflege-Protokolle zurücksetzen?')) {
      if (onResetLogs) {
        onResetLogs();
      }
    }
  };

  const getTypeIcon = (type: CareLogType) => {
    switch (type) {
      case 'medication':
        return <Pill size={14} className="text-primary" />;
      case 'mood':
        return <Smile size={14} className="text-secondary" />;
      case 'symptom':
        return <Activity size={14} className="text-er-signal" />;
      case 'appointment':
        return <Calendar size={14} className="text-primary" />;
      default:
        return <FileText size={14} className="text-outline" />;
    }
  };

  const getCategoryIcon = (category: NurseNoteCategory) => {
    switch (category) {
      case 'observation':
        return <Eye size={16} className="text-primary-container" />;
      case 'follow_up':
        return <Calendar size={16} className="text-primary-container" />;
      case 'education_needed':
        return <BookOpen size={16} className="text-primary-container" />;
      case 'family_dynamic':
        return <Users size={16} className="text-primary-container" />;
      default:
        return <Eye size={16} className="text-primary-container" />;
    }
  };

  return (
    <div className="space-y-6 pb-28 animate-fade-in text-left">
      {/* Header with Repositioned Refresh Button */}
      <div className="flex justify-between items-center gap-2">
        <div>
          <h2 className="font-sans text-xl sm:text-2xl font-extrabold text-primary dark:text-on-surface">Care Log</h2>
          <p className="font-sans text-[11px] sm:text-xs text-primary-container dark:text-outline">Traceable record of daily care activities</p>
        </div>
        <div className="flex items-center gap-2">
          {onResetLogs && visibleEntries.length > 0 && (
            <Button 
              variant="tonal"
              onClick={handleResetClick}
              className="!min-h-[40px] sm:!min-h-[48px] !px-2.5 sm:!px-3 !py-2 sm:!py-2.5 !text-xs"
              title={lang === 'en' ? 'Reset Care Logs' : 'Logs zurücksetzen'}
            >
              <RotateCcw size={14} className="text-primary" />
              <span className="hidden sm:inline font-sans font-bold">{lang === 'en' ? 'Reset' : 'Zurücksetzen'}</span>
            </Button>
          )}
          <Button 
            variant="filled"
            onClick={() => setShowAddModal(true)}
            icon={<Plus size={15} strokeWidth={2.5} className="sm:w-4 sm:h-4" />}
            className="!min-h-[40px] sm:!min-h-[48px] !px-3 sm:!px-4 !py-2 sm:!py-2.5 !text-xs sm:!text-sm"
          >
            Log Activity
          </Button>
        </div>
      </div>

      {/* Status shown in care log header */}
      <CareLogStatusHeader familyId="johnes_family" nurseName="Nurse Sarah Meyer" />

      {/* Requirement 5: Export Button at the TOP of Care Log (below header, above timeline) with Raised Elevation */}
      <div className="pt-1">
        <ExportButton lang={lang} onClick={onTriggerExport} />
      </div>

      {/* Timeline List / Empty State */}
      {visibleEntries.length === 0 ? (
        <div className="bg-surface-container-lowest dark:bg-surface-container p-8 rounded-3xl border border-outline-variant/30 text-center space-y-3 shadow-cc-resting my-4 animate-fade-in">
          <div className="w-16 h-16 bg-surface-container text-primary rounded-full flex items-center justify-center mx-auto">
            <FileText size={32} />
          </div>
          <h3 className="font-sans text-base font-bold text-primary dark:text-on-surface">
            {lang === 'en' ? 'No entries yet' : 'Noch keine Einträge'}
          </h3>
          <p className="font-sans text-xs text-primary-container dark:text-outline max-w-xs mx-auto leading-relaxed">
            {lang === 'en' ? 'No entries yet. Log your first care note.' : 'Noch keine Einträge. Loggen Sie Ihre erste Pflege-Notiz.'}
          </p>
          <button
            onClick={() => setShowAddModal(true)}
            className="cc-btn-primary !min-h-[44px] !px-4 !py-2 !text-xs"
          >
            <Plus size={14} strokeWidth={2.5} />
            {lang === 'en' ? 'Log your first care note' : 'Erste Pflege-Notiz erstellen'}
          </button>
        </div>
      ) : (
        /* Timeline line connector with dot markers */
        <motion.div variants={listContainer} initial="initial" animate="animate" className="relative border-l-2 border-primary-container/30 pl-5 sm:pl-6 ml-2 sm:ml-3 space-y-3.5 sm:space-y-4">
          {displayTimelineItems.map((item) => {
            if ('isGroup' in item && item.isGroup) {
              const group = item;
              const isExpanded = expandedGroups[group.id] !== undefined ? expandedGroups[group.id] : true;

              return (
                <motion.div key={group.id} variants={listItem} className="relative group">
                  {/* Timeline dot marker */}
                  <div className="absolute -left-[31px] sm:-left-[35px] top-3 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-surface-container-lowest dark:bg-surface-container border-2 border-primary flex items-center justify-center text-primary shadow-cc-resting">
                    <Layers size={12} />
                  </div>

                  {/* Group Card with Resting Elevation */}
                  <div className="bg-surface-container-lowest dark:bg-surface-container p-3 sm:p-4 rounded-2xl border border-outline-variant/30 shadow-cc-resting hover:shadow-cc-raised transition-all space-y-2">
                    <div 
                      onClick={() => toggleGroup(group.id)}
                      className="flex items-center justify-between gap-2 cursor-pointer select-none"
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <div className="p-1.5 rounded-xl bg-primary/10 text-primary shrink-0">
                          <Pill size={16} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-sans text-xs sm:text-sm font-bold text-primary dark:text-on-surface truncate">
                              {group.title}
                            </h4>
                            {group.dateLabel && (
                              <span className="font-sans text-[10px] font-bold text-primary-container bg-surface-container px-2 py-0.5 rounded-md border border-outline-variant/30">
                                {group.dateLabel}
                              </span>
                            )}
                            <span className="font-sans text-[10px] font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full border border-primary/20">
                              {group.count} {lang === 'en' ? (group.count === 1 ? 'dose logged' : 'doses logged') : (group.count === 1 ? 'Dosis erfasst' : 'Dosen erfasst')}
                            </span>
                          </div>
                          <p className="font-sans text-[10px] sm:text-[11px] text-primary-container dark:text-outline mt-0.5">
                            {lang === 'en' ? 'Most recent:' : 'Zuletzt:'} {formatReadableCareLogDate(group.entries[0].createdAt, lang)}
                          </p>
                        </div>
                      </div>
                      <button className="p-1 rounded-full hover:bg-surface-container transition-colors text-outline">
                        {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                      </button>
                    </div>

                    {/* Expanded individual child entries */}
                    {isExpanded && (
                      <div className="pt-2 border-t border-outline-variant/15 space-y-2 pl-2 border-l-2 border-primary/20 mt-2 animate-fade-in">
                        {group.entries.map((entry) => (
                          <div key={entry.id} className="p-2.5 bg-surface-container-low rounded-xl border border-outline-variant/15 space-y-1">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="font-sans text-xs font-bold text-primary dark:text-on-surface">
                                {entry.title}
                              </span>
                              <span className="font-mono text-[9px] text-primary-container bg-surface px-1.5 py-0.5 rounded border border-outline-variant/20 font-medium shrink-0">
                                {formatReadableCareLogDate(entry.createdAt, lang)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              {entry.content && entry.content !== entry.title && (
                                <p className="font-sans text-[10px] text-primary-container dark:text-outline leading-snug">
                                  {entry.content}
                                </p>
                              )}
                              <span className="font-sans text-[9px] font-semibold text-primary-container shrink-0">
                                {entry.caregiverName ? `By ${entry.caregiverName}` : 'Auto-synced'}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>
              );
            }

            const entry = item as CareLogEntry;
            const category = entry.nurse_note_type ?? entry.nurseNoteType;
            const categoryMeta = category ? CATEGORY_DEFINITIONS[category] : null;
            const isMedication = entry.entryType === 'medication' || (entry as any).nurse_note_type === 'medication';

            if (isMedication) {
              return (
                <motion.div key={entry.id} variants={listItem} className="relative group">
                  {/* Compact medication dot */}
                  <div className="absolute -left-[31px] sm:-left-[35px] top-2.5 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-surface-container-lowest dark:bg-surface-container border-2 border-primary-container flex items-center justify-center text-primary shadow-cc-resting">
                    <Pill size={12} />
                  </div>

                  {/* Medication entry box with Resting Elevation */}
                  <div className="bg-surface-container-lowest dark:bg-surface-container p-3 sm:p-3.5 rounded-2xl border border-outline-variant/30 shadow-cc-resting hover:shadow-cc-raised transition-all space-y-1 max-w-full overflow-hidden">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                        <span className="font-mono text-[9px] sm:text-[10px] text-primary-container bg-surface px-1.5 sm:px-2 py-0.5 rounded-md border border-outline-variant/20 font-medium shrink-0">
                          {formatReadableCareLogDate(entry.createdAt, lang)}
                        </span>
                        <span className="font-sans text-[11px] sm:text-xs font-bold text-primary dark:text-on-surface break-words">
                          {entry.title}
                        </span>
                      </div>
                      <span className="font-sans text-[9px] sm:text-[10px] font-semibold text-primary-container shrink-0 bg-surface px-1.5 sm:px-2 py-0.5 rounded-full border border-outline-variant/20">
                        {entry.caregiverName ? `By ${entry.caregiverName}` : 'Auto-synced'}
                      </span>
                    </div>
                    {entry.content && entry.content !== entry.title && (
                      <p className="font-sans text-[10px] sm:text-[11px] text-primary-container dark:text-outline leading-relaxed break-words">
                        {entry.content}
                      </p>
                    )}
                  </div>
                </motion.div>
              );
            }

            return (
              <motion.div key={entry.id} variants={listItem} className="relative group">
                {/* Timeline dot marker */}
                <div className="absolute -left-[31px] sm:-left-[35px] top-2.5 w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-surface-container-lowest dark:bg-surface-container border-2 border-primary-container flex items-center justify-center text-primary shadow-cc-resting">
                  {getTypeIcon(entry.entryType)}
                </div>

                {/* Entry Card with Resting Elevation */}
                <div className="bg-surface-container-lowest dark:bg-surface-container p-3 sm:p-4 rounded-2xl border border-outline-variant/30 shadow-cc-resting hover:shadow-cc-raised transition-all space-y-1.5 sm:space-y-2">
                  <div className="flex justify-between items-start gap-3 sm:gap-4">
                    <div>
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <span className="font-mono text-[9px] sm:text-[10px] text-on-surface-variant bg-surface-container px-2 py-0.5 rounded-full font-medium">
                          {formatReadableCareLogDate(entry.createdAt, lang)}
                        </span>
                        {category && categoryMeta && (
                          <div className="relative inline-block">
                            <button
                              type="button"
                              onClick={() => setActiveTooltipId(activeTooltipId === entry.id ? null : entry.id)}
                              onMouseEnter={() => setActiveTooltipId(entry.id)}
                              onMouseLeave={() => setActiveTooltipId(null)}
                              className="p-1 rounded-full hover:bg-light-sage/20 transition-colors cursor-pointer flex items-center gap-1"
                              title={`Nurse noted: ${categoryMeta.label}`}
                            >
                              {getCategoryIcon(category)}
                            </button>
                            {activeTooltipId === entry.id && (
                              <div className="absolute left-0 bottom-full mb-1 z-30 bg-primary text-white text-[10px] sm:text-[11px] font-sans font-bold px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl shadow-elevation-3 whitespace-nowrap animate-fade-in flex items-center gap-1">
                                <span className="text-light-sage">Nurse noted:</span> {categoryMeta.label}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      <h4 className="font-sans text-xs sm:text-sm font-extrabold text-primary dark:text-on-surface mt-1">
                        {entry.title}
                      </h4>
                    </div>

                    {entry.urgent && (
                      <span className="bg-er-signal/10 text-er-signal text-[8px] sm:text-[9px] font-bold uppercase tracking-wider px-1.5 sm:px-2 py-0.5 rounded-full border border-er-signal/20 flex-shrink-0 animate-pulse">
                        Alert
                      </span>
                    )}
                  </div>

                  <p className="font-sans text-[11px] sm:text-xs text-on-surface-variant leading-relaxed">
                    {entry.content}
                  </p>

                  {/* Verified Badge ("Seen by Nurse") */}
                  <div className="pt-1.5 sm:pt-2 border-t border-outline-variant/15 space-y-1.5 sm:space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="font-sans text-[9px] sm:text-[10px] text-outline font-bold uppercase tracking-wider">
                        Logged by {entry.caregiverName}
                      </span>
                    </div>
                    
                    <NurseAcknowledgement entry={entry} lang={lang} />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      {/* Add Entry Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 animate-fade-in">
          <motion.div 
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 350, damping: 25 }}
            className="bg-surface-container-lowest dark:bg-surface-container rounded-3xl p-6 max-w-sm w-full border border-outline-variant/30 shadow-elevation-5 space-y-4 text-left"
          >
            <div className="flex justify-between items-center border-b border-outline-variant/20 pb-3">
              <h3 className="font-sans text-lg font-bold text-primary dark:text-on-surface flex items-center gap-2">
                <PlusCircle className="text-secondary" size={20} />
                Log Activity
              </h3>
              <button 
                onClick={() => setShowAddModal(false)}
                className="cc-btn-text !p-1 !min-h-[36px] text-outline hover:text-on-surface"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Type Select */}
              <div className="space-y-1">
                <label className="font-sans text-xs font-semibold text-on-surface-variant block">Activity Type</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['medication', 'mood', 'symptom', 'appointment'] as CareLogType[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setLogType(t)}
                      className={`py-2 rounded-xl font-sans text-[11px] font-bold border transition-all cursor-pointer ${
                        logType === t 
                          ? 'bg-primary border-primary text-white shadow-cc-resting' 
                          : 'border-outline-variant/40 hover:bg-surface text-on-surface-variant'
                      }`}
                    >
                      {t.charAt(0).toUpperCase() + t.slice(1)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Title Input */}
              <div className="space-y-1">
                <label className="font-sans text-xs font-semibold text-on-surface-variant block">Headline</label>
                <input 
                  type="text" 
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Logged Afternoon Donepezil"
                  className="cc-input"
                />
              </div>

              {/* Content Input */}
              <div className="space-y-1">
                <label className="font-sans text-xs font-semibold text-on-surface-variant block">Details / Notes</label>
                <textarea 
                  required
                  rows={3}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="e.g., Mom took medication with fruit puree. Swallowed without issues."
                  className="cc-input !min-h-[80px]"
                />
              </div>

              {/* Urgent Flag Toggle */}
              <div className="flex items-center justify-between py-2 bg-surface-container-low px-3 rounded-xl border border-outline-variant/15">
                <span className="font-sans text-xs text-on-surface font-semibold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-er-signal animate-pulse"></span>
                  Flag as Urgent Nurse Alert
                </span>
                <input 
                  type="checkbox"
                  checked={isUrgent}
                  onChange={(e) => setIsUrgent(e.target.checked)}
                  className="rounded text-primary focus:ring-primary border-outline-variant h-5 w-5 cursor-pointer"
                />
              </div>

              {/* Form buttons */}
              <div className="flex gap-2.5 pt-2">
                <Button 
                  variant="outlined"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 !min-h-[48px]"
                >
                  Cancel
                </Button>
                <Button 
                  variant="filled"
                  type="submit"
                  icon={<Sparkles size={14} />}
                  className="flex-grow !min-h-[48px]"
                >
                  Publish Entry
                </Button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </div>
  );
}

