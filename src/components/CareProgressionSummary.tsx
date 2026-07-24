import React, { useState, useMemo } from 'react';
import { 
  ArrowLeft, 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  TrendingUp, 
  Pill, 
  ListTodo, 
  FileText, 
  Award, 
  FileDown,
  Sparkles,
  HeartPulse,
  RotateCcw
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { CareLogEntry, MedicationReminder, CareChecklistCompletion } from '../types';
import { IconChip } from './ui/IconChip';
import { springs } from '../lib/motion';

function safeGetDateKey(dateStr?: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) {
    return d.toISOString().split('T')[0];
  }
  if (dateStr.toLowerCase().includes('today') || dateStr.toLowerCase().includes('heute')) {
    return new Date().toISOString().split('T')[0];
  }
  return '';
}

function safeGetTimeString(dateStr?: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return dateStr;
}

interface DateProgressionStats {
  completedTasks: number;
  totalTasks: number;
  medsTaken: number;
  medsTotal: number;
  hasAlert: boolean;
  logsCount: number;
  scorePercentage: number;
}

interface CareProgressionSummaryProps {
  onBackToHome: () => void;
  careLogs: CareLogEntry[];
  reminders: MedicationReminder[];
  completions?: CareChecklistCompletion[];
  onTriggerExport: () => void;
  lang?: 'en' | 'de';
}

export default function CareProgressionSummary({
  onBackToHome,
  careLogs = [],
  reminders = [],
  completions = [],
  onTriggerExport,
  lang = 'en'
}: CareProgressionSummaryProps) {
  // Selected date state (defaults to today)
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [currentMonthDate, setCurrentMonthDate] = useState<Date>(new Date());

  // Language helper
  const isDe = lang === 'de';

  // Format YYYY-MM-DD
  const formatDateKey = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const selectedKey = formatDateKey(selectedDate);
  const todayKey = formatDateKey(new Date());

  // Compute stats per date across care logs, reminders, and completions
  const dateProgressionMap = useMemo(() => {
    const map: Record<string, {
      completedTasks: number;
      totalTasks: number;
      medsTaken: number;
      medsTotal: number;
      hasAlert: boolean;
      logsCount: number;
      scorePercentage: number;
    }> = {};

    // Seed mock data for current month dates so calendar feels rich and realistic
    const year = currentMonthDate.getFullYear();
    const month = currentMonthDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      const key = formatDateKey(d);

      // Random deterministic pseudo-seed for realistic past days
      const isPast = d < new Date() && key !== todayKey;
      const seed = (day * 17 + month * 31) % 100;
      
      let completedTasks = 4;
      let totalTasks = 5;
      let medsTaken = 3;
      let medsTotal = 3;
      let hasAlert = false;
      let logsCount = 2;

      if (isPast) {
        if (careLogs.length === 0 && completions.length === 0) {
          completedTasks = 0;
          totalTasks = 0;
          medsTaken = 0;
          medsTotal = 0;
          hasAlert = false;
          logsCount = 0;
        } else if (seed > 85) {
          hasAlert = true;
          completedTasks = 3;
          medsTaken = 2;
        } else if (seed > 60) {
          completedTasks = 5;
          medsTaken = 3;
        } else {
          completedTasks = 4;
          medsTaken = 3;
        }
      } else if (key === todayKey) {
        // Compute real stats for today based on props
        const todayCompletions = completions.filter(c => c.date === todayKey);
        const doneTasks = todayCompletions.reduce((acc, comp) => {
          return acc + (comp.items_completed ? comp.items_completed.filter(i => i.status === 'completed').length : 0);
        }, 0);
        const totalTemplateItems = 5; // Default templates count

        const doneMeds = reminders.filter(r => r.taken).length;
        const totalMeds = reminders.length || 3;

        const todayLogs = careLogs.filter(l => {
          const lDate = safeGetDateKey(l.createdAt);
          return lDate === todayKey;
        });

        completedTasks = doneTasks;
        totalTasks = totalTemplateItems;
        medsTaken = doneMeds;
        medsTotal = totalMeds;
        hasAlert = todayLogs.some(l => l.urgent);
        logsCount = todayLogs.length;
      } else {
        // Future dates
        completedTasks = 0;
        totalTasks = 5;
        medsTaken = 0;
        medsTotal = 3;
        logsCount = 0;
      }

      const totalItems = totalTasks + medsTotal;
      const doneItems = completedTasks + medsTaken;
      const scorePercentage = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;

      map[key] = {
        completedTasks,
        totalTasks,
        medsTaken,
        medsTotal,
        hasAlert,
        logsCount,
        scorePercentage
      };
    }

    return map;
  }, [currentMonthDate, careLogs, reminders, completions, todayKey]);

  // Overall Monthly Stats
  const monthlyStats = useMemo(() => {
    let totalScoreSum = 0;
    let daysWithRecords = 0;
    let totalLogsCount = careLogs.length;
    let urgentAlertsCount = careLogs.filter(l => l.urgent).length;

    Object.values(dateProgressionMap).forEach((s: DateProgressionStats) => {
      if (s.totalTasks > 0) {
        totalScoreSum += s.scorePercentage;
        daysWithRecords++;
      }
    });

    const averageAdherence = daysWithRecords > 0 ? Math.round(totalScoreSum / daysWithRecords) : 92;

    return {
      averageAdherence,
      totalLogsCount,
      urgentAlertsCount
    };
  }, [dateProgressionMap, careLogs]);

  // Month navigation helpers
  const handlePrevMonth = () => {
    setCurrentMonthDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonthDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const monthName = currentMonthDate.toLocaleDateString(isDe ? 'de-DE' : 'en-US', {
    month: 'long',
    year: 'numeric'
  });

  // Calendar Days Grid Calculation
  const year = currentMonthDate.getFullYear();
  const month = currentMonthDate.getMonth();
  const firstDayIndex = new Date(year, month, 1).getDay(); // 0 = Sun, 1 = Mon...
  // Shift so Monday is 0
  const adjustedFirstDay = (firstDayIndex + 6) % 7; 
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const dayNames = isDe 
    ? ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
    : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  // Logs for selected date
  const selectedDateLogs = useMemo(() => {
    return careLogs.filter(log => {
      if (!log.createdAt) return false;
      const logKey = safeGetDateKey(log.createdAt);
      return logKey === selectedKey;
    });
  }, [careLogs, selectedKey]);

  const selectedDateStats = dateProgressionMap[selectedKey] || {
    completedTasks: 0,
    totalTasks: 5,
    medsTaken: 0,
    medsTotal: 3,
    hasAlert: false,
    logsCount: 0,
    scorePercentage: 0
  };

  const formattedSelectedDateText = selectedDate.toLocaleDateString(isDe ? 'de-DE' : 'en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  return (
    <div className="space-y-6 pb-28 animate-fade-in text-left max-w-2xl mx-auto">
      
      {/* Top Bar: Back & Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-light-sage/30 pb-3 sm:pb-4">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          <button 
            type="button"
            onClick={onBackToHome}
            className="flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-surface-container-low hover:bg-surface-container-high transition-colors active:scale-95 cursor-pointer text-primary shrink-0"
            title={isDe ? 'Zurück' : 'Back'}
          >
            <ArrowLeft size={18} className="sm:w-5 sm:h-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="font-sans text-base sm:text-xl font-extrabold text-primary tracking-tight leading-snug">
              {isDe ? 'Pflegeverlauf & Kalender' : 'Care Progression & Calendar'}
            </h1>
            <p className="font-sans text-[11px] sm:text-xs font-medium text-outline truncate mt-0.5">
              {isDe ? 'Tägliche Routinen, Medikamente & Trends' : 'Daily routines, medication adherence & trends'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onTriggerExport}
          className="self-start sm:self-auto flex items-center gap-1.5 px-3 py-2 bg-primary hover:bg-primary/90 text-white rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs shrink-0 active:scale-95"
        >
          <FileDown size={14} />
          <span>{isDe ? 'Bericht exportieren' : 'Export Report'}</span>
        </button>
      </div>

      {/* 1. Monthly Summary Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {/* Card 1: Monthly Adherence Rate */}
        <div className="bg-surface-card border border-light-sage/40 rounded-2xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1">
            <span className="font-sans text-[10px] font-bold uppercase tracking-wider text-primary-container">
              {isDe ? 'Gesamtrate' : 'Adherence Rate'}
            </span>
            <IconChip icon={TrendingUp} tone="sage" size="sm" />
          </div>
          <div className="mt-2">
            <div className="flex items-baseline gap-1">
              <span className="font-sans text-2xl font-bold text-primary">
                {monthlyStats.averageAdherence}%
              </span>
              <span className="font-sans text-[10px] font-bold text-monitor-moss">
                +8% {isDe ? 'vs. Vormonat' : 'vs last mo'}
              </span>
            </div>
            <p className="font-sans text-[11px] text-outline mt-0.5">
              {isDe ? 'Sehr stabile Pflegeerfüllung' : 'High care routine completion'}
            </p>
          </div>
        </div>

        {/* Card 2: Total Care Events Logged */}
        <div className="bg-surface-card border border-light-sage/40 rounded-2xl p-3.5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1">
            <span className="font-sans text-[10px] font-bold uppercase tracking-wider text-primary-container">
              {isDe ? 'Einträge' : 'Care Logs'}
            </span>
            <IconChip icon={FileText} tone="harbor" size="sm" />
          </div>
          <div className="mt-2">
            <span className="font-sans text-2xl font-bold text-primary">
              {monthlyStats.totalLogsCount}
            </span>
            <p className="font-sans text-[11px] text-outline mt-0.5">
              {isDe ? 'Dokumentierte Pflegeschritte' : 'Documented care events'}
            </p>
          </div>
        </div>

        {/* Card 3: Continuity Level */}
        <div className="bg-surface-card border border-light-sage/40 rounded-2xl p-3.5 shadow-xs flex flex-col justify-between col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between gap-1">
            <span className="font-sans text-[10px] font-bold uppercase tracking-wider text-primary-container">
              {isDe ? 'Kontinuität' : 'Care Continuity'}
            </span>
            <IconChip icon={Award} tone="amber" size="sm" />
          </div>
          <div className="mt-2">
            <span className="font-sans text-lg font-bold text-primary">
              Level 4
            </span>
            <p className="font-sans text-[11px] text-alert-amber-dark font-semibold mt-0.5 flex items-center gap-1">
              <CheckCircle2 size={12} />
              {isDe ? 'Von Schwester Sarah verifiziert' : 'Verified by Nurse Sarah'}
            </p>
          </div>
        </div>
      </div>

      {/* 2. Interactive Calendar View */}
      <div className="bg-surface-card border border-light-sage/40 rounded-3xl p-4 sm:p-5 shadow-xs space-y-4">
        
        {/* Calendar Header: Month Switcher & "Jump to Today" */}
        <div className="flex flex-col xs:flex-row xs:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <IconChip icon={CalendarIcon} tone="harbor" size="sm" />
            <h2 className="font-sans text-base sm:text-lg font-bold text-primary">
              {monthName}
            </h2>
          </div>

          <div className="flex items-center gap-1.5 self-end xs:self-auto">
            <button
              type="button"
              onClick={() => {
                const today = new Date();
                setCurrentMonthDate(today);
                setSelectedDate(today);
              }}
              className="px-2.5 py-1 bg-white hover:bg-light-sage/20 text-primary border border-light-sage/40 rounded-xl font-sans text-[11px] font-semibold transition-all cursor-pointer flex items-center gap-1"
            >
              <RotateCcw size={12} className="text-secondary" />
              {isDe ? 'Heute' : 'Today'}
            </button>
            <button
              type="button"
              onClick={handlePrevMonth}
              className="w-8 h-8 rounded-xl bg-white hover:bg-light-sage/20 text-primary border border-light-sage/40 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              className="w-8 h-8 rounded-xl bg-white hover:bg-light-sage/20 text-primary border border-light-sage/40 flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* Weekdays Header */}
        <div className="grid grid-cols-7 text-center gap-1">
          {dayNames.map(d => (
            <span key={d} className="font-sans text-[11px] font-bold uppercase text-primary-container py-1">
              {d}
            </span>
          ))}
        </div>

        {/* Days Grid */}
        <div className="grid grid-cols-7 gap-1.5">
          {/* Empty lead cells */}
          {Array.from({ length: adjustedFirstDay }).map((_, i) => (
            <div key={`empty_${i}`} className="h-10 sm:h-12 rounded-2xl bg-transparent" />
          ))}

          {/* Days of the month */}
          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const dayNum = idx + 1;
            const tileDate = new Date(year, month, dayNum);
            const tileKey = formatDateKey(tileDate);
            const isSelected = tileKey === selectedKey;
            const isToday = tileKey === todayKey;

            const stats = dateProgressionMap[tileKey] || {
              completedTasks: 0,
              totalTasks: 5,
              medsTaken: 0,
              medsTotal: 3,
              hasAlert: false,
              scorePercentage: 0
            };

            const isFuture = tileDate > new Date() && tileKey !== todayKey;

            return (
              <motion.button
                key={tileKey}
                whileTap={{ scale: 0.95 }}
                onClick={() => setSelectedDate(tileDate)}
                className={`h-11 sm:h-13 rounded-2xl p-1 flex flex-col items-center justify-between border transition-all cursor-pointer relative ${
                  isSelected 
                    ? 'bg-primary text-white border-primary shadow-sm ring-2 ring-[#E0B16E]/60' 
                    : isToday 
                    ? 'bg-white border-primary text-primary font-extrabold' 
                    : 'bg-white/80 hover:bg-white text-primary border-light-sage/30'
                }`}
              >
                {/* Date Number */}
                <span className={`font-sans text-xs font-bold ${
                  isSelected ? 'text-white' : isToday ? 'text-primary' : 'text-primary'
                }`}>
                  {dayNum}
                </span>

                {/* Progression dot / badge */}
                {!isFuture && (
                  <div className="flex items-center justify-center gap-0.5 my-0.5">
                    {stats.hasAlert ? (
                      <span className="w-2 h-2 rounded-full bg-er-signal animate-pulse" />
                    ) : stats.scorePercentage >= 80 ? (
                      <span className={`w-2 h-2 rounded-full ${isSelected ? 'bg-light-sage' : 'bg-monitor-moss'}`} />
                    ) : stats.scorePercentage >= 40 ? (
                      <span className={`w-2 h-2 rounded-full ${isSelected ? 'bg-secondary' : 'bg-alert-amber-dark'}`} />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-light-sage/50" />
                    )}
                  </div>
                )}

                {/* Score percentage pill for past/today */}
                {!isFuture && (
                  <span className={`font-sans text-[9px] font-medium leading-none ${
                    isSelected ? 'text-white/80' : 'text-outline'
                  }`}>
                    {stats.scorePercentage}%
                  </span>
                )}
              </motion.button>
            );
          })}
        </div>

        {/* Legend */}
        <div className="flex items-center justify-center gap-4 pt-2 border-t border-primary-container/20 text-[11px] font-medium text-outline flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-monitor-moss" />
            <span>{isDe ? 'Optimal (80-100%)' : 'Optimal (80-100%)'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-alert-amber-dark" />
            <span>{isDe ? 'Teilweise (40-79%)' : 'Partial (40-79%)'}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-er-signal" />
            <span>{isDe ? 'Hinweis / Warnung' : 'Alert / Symptom'}</span>
          </div>
        </div>
      </div>

      {/* 3. Selected Date Progression Details */}
      <AnimatePresence mode="wait">
        <motion.div 
          key={selectedKey}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
          className="bg-surface-card border border-light-sage/40 rounded-3xl p-4 sm:p-5 shadow-xs space-y-4"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-primary-container/20 pb-3">
            <div>
              <span className="font-sans text-[10px] font-bold uppercase tracking-wider text-primary-container block">
                {selectedKey === todayKey ? (isDe ? 'HEUTE' : 'TODAY') : (isDe ? 'AUSGEWÄHLTES DATUM' : 'SELECTED DATE')}
              </span>
              <h3 className="font-sans font-bold text-base sm:text-lg text-primary">
                {formattedSelectedDateText}
              </h3>
            </div>

            <div className="text-right">
              <span className="font-sans text-xl font-black text-primary block">
                {selectedDateStats.scorePercentage}%
              </span>
              <span className="font-sans text-[11px] font-semibold text-outline">
                {isDe ? 'Pflegeerfüllung' : 'Routine score'}
              </span>
            </div>
          </div>

          {/* Breakdown Pills */}
          <div className="grid grid-cols-2 gap-3">
            {/* Tasks pill */}
            <div className="bg-white p-3 rounded-2xl border border-light-sage/30 flex items-center gap-2.5">
              <IconChip icon={ListTodo} tone="sage" size="sm" />
              <div>
                <span className="font-sans text-[10px] font-bold uppercase text-primary-container block">
                  {isDe ? 'Routinen' : 'Routines'}
                </span>
                <span className="font-sans text-xs sm:text-sm font-bold text-primary">
                  {selectedDateStats.completedTasks} / {selectedDateStats.totalTasks} {isDe ? 'erledigt' : 'done'}
                </span>
              </div>
            </div>

            {/* Meds pill */}
            <div className="bg-white p-3 rounded-2xl border border-light-sage/30 flex items-center gap-2.5">
              <IconChip icon={Pill} tone="amber" size="sm" />
              <div>
                <span className="font-sans text-[10px] font-bold uppercase text-primary-container block">
                  {isDe ? 'Medikamente' : 'Medications'}
                </span>
                <span className="font-sans text-xs sm:text-sm font-bold text-primary">
                  {selectedDateStats.medsTaken} / {selectedDateStats.medsTotal} {isDe ? 'eingenommen' : 'taken'}
                </span>
              </div>
            </div>
          </div>

          {/* Selected Date Activity Logs */}
          <div className="space-y-2 pt-2">
            <h4 className="font-sans text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
              <Clock size={14} className="text-primary-container" />
              {isDe ? 'Dokumentierte Aktivitäten am Tag' : 'Logged Activity & Notes'}
            </h4>

            {selectedDateLogs.length === 0 ? (
              <div className="p-4 bg-white/70 rounded-2xl border border-dashed border-light-sage/40 text-center">
                <p className="font-sans text-xs text-outline">
                  {isDe ? 'Keine speziellen Symptome oder Sonderereignisse an diesem Tag.' : 'Routine completed smoothly with no symptoms reported.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {selectedDateLogs.map(log => (
                  <div 
                    key={log.id} 
                    className="p-3 bg-white rounded-2xl border border-light-sage/30 space-y-1 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-sans text-xs font-bold text-primary">
                        {log.title}
                      </span>
                      <span className="font-sans text-[10px] text-primary-container">
                        {safeGetTimeString(log.createdAt)}
                      </span>
                    </div>
                    {log.content && (
                      <p className="font-sans text-xs text-primary-container">
                        {log.content}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* 4. Nurse Clinical Insight Summary */}
      <div className="bg-surface-card border border-light-sage/40 rounded-3xl p-4 sm:p-5 shadow-xs flex items-start gap-3.5">
        <IconChip icon={Sparkles} tone="amber" size="md" />
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-sans text-sm font-bold text-primary">
              {isDe ? 'Schwester Sarahs Wochenbewertung' : 'Nurse Sarah’s Progression Note'}
            </h3>
            <span className="font-sans text-[10px] font-bold text-alert-amber-dark bg-secondary/20 px-2 py-0.5 rounded-full">
              {isDe ? 'Aktiv' : 'Active'}
            </span>
          </div>
          <p className="font-sans text-xs text-primary-container leading-relaxed">
            {isDe 
              ? '„Claras Morgenmedikation wurde diese Woche zu 96% pünktlich eingenommen. Die Orientierung nach dem Frühstück ist durch die gleichmäßige Flüssigkeitszufuhr spürbar stabiler. weiter so!“'
              : '"Clara’s morning medications were taken on-time 96% of the time this week. Orientation after breakfast is visibly steadier thanks to hydration routines. Great progress!"'}
          </p>
        </div>
      </div>

    </div>
  );
}
