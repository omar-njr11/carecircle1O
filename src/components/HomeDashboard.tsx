import React from 'react';
import { 
  Stethoscope,
  ChevronRight
} from 'lucide-react';
import { motion } from 'motion/react';
import { MedicationReminder, CareLogEntry } from '../types';
import { translations } from '../lib/constants';
import SmartMedicationStrip from './SmartMedicationStrip';
import { AttentionBanner } from './NurseConfidenceIndicator';
import { springs } from '../lib/motion';

interface HomeDashboardProps {
  onStartTriage: () => void;
  onNavigateToTab: (tab: string) => void;
  reminders: MedicationReminder[];
  onUpdateReminders: (updatedReminders: MedicationReminder[]) => void;
  onTakeMedication: (id: string) => void;
  lastSeenText: string;
  lang: 'en' | 'de';
  careLogs: CareLogEntry[];
  onAddCareLogEntry: (entry: CareLogEntry) => void;
  userName?: string;
}

export default function HomeDashboard({
  onStartTriage,
  onNavigateToTab,
  reminders,
  onUpdateReminders,
  onTakeMedication,
  lastSeenText,
  lang,
  careLogs,
  onAddCareLogEntry,
  userName = 'Joanna'
}: HomeDashboardProps) {
  const t = translations[lang];

  const [nurseStats, setNurseStats] = React.useState<{ avgResponseTimeMinutes: number; formatted: string }>({
    avgResponseTimeMinutes: 83,
    formatted: '1h 23m'
  });

  React.useEffect(() => {
    let isMounted = true;
    const fetchStats = async () => {
      try {
        const res = await fetch('/api/nurses/response-time?nurseId=sarah_nurse');
        if (res.ok) {
          const data = await res.json();
          if (isMounted && data.formatted) {
            setNurseStats(data);
          }
        }
      } catch (e) {}
    };

    fetchStats();
    const interval = setInterval(fetchStats, 5000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="flex flex-col justify-between space-y-4 sm:space-y-6 pb-20 animate-fade-in text-left max-w-xl mx-auto">
      
      {/* Top Header & Greeting */}
      <div className="space-y-3 sm:space-y-4">
        {/* Persistent Attention Notification Banner */}
        <AttentionBanner familyId="johnes_family" nurseName="Nurse Sarah Meyer" />

        {/* Greeting — compact */}
        <div className="px-1">
          <h1 className="text-xl sm:text-2xl font-light text-primary dark:text-on-surface">
            {lang === 'en' ? `Good morning, ${userName}` : `Guten Morgen, ${userName}`}
          </h1>
          <div className="flex items-center gap-2 mt-1">
            <div className="w-2 h-2 rounded-full bg-monitor-moss animate-pulse" />
            <p className="text-xs font-medium text-primary-container dark:text-outline">
              {lang === 'en' ? 'All care vitals steady' : 'Alle Pflegewerte stabil'}
            </p>
          </div>
        </div>

        {/* Medication strip — slim, if active */}
        <div>
          <SmartMedicationStrip
            reminders={reminders}
            careLogs={careLogs}
            familyId="johnes_family"
            caregiverId="joanna_user"
            caregiverName="Joanna (Primary)"
            onUpdateReminders={onUpdateReminders}
            onTakeMedication={onTakeMedication}
            onAddCareLogEntry={onAddCareLogEntry}
            lang={lang}
          />
        </div>
      </div>

      {/* PRIMARY CTA — COMPACT BUT STILL DOMINANT (HIG Spring Motion + M3 Level 3 Elevation) */}
      <div className="px-1 py-1">
        <motion.button 
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          transition={springs.snappy}
          onClick={onStartTriage}
          className="w-full py-5 cc-btn-primary cc-light-wash cc-grain-fine cc-squircle flex flex-col items-center justify-center gap-1.5 cursor-pointer border border-primary/20 relative overflow-hidden group min-h-[96px]"
          style={{ boxShadow: 'var(--shadow-elevation-3)' }}
        >
          <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center group-hover:scale-105 transition-transform duration-200">
            <Stethoscope className="w-6 h-6 text-white" strokeWidth={2} />
          </div>
          <span className="text-white font-semibold text-lg sm:text-xl tracking-tight">
            {t.whatsWrong || "What's wrong?"}
          </span>
          <span className="text-white/80 text-xs font-medium">
            {lang === 'en' ? 'Start a symptom check' : 'Symptom-Prüfung starten'}
          </span>
        </motion.button>
      </div>

      {/* Nurse chip — resting card elevation */}
      <div className="px-1 pb-2">
        <motion.div 
          whileHover={{ scale: 1.005 }}
          whileTap={{ scale: 0.99 }}
          transition={springs.snappy}
          onClick={() => {
            if (typeof window !== 'undefined' && window.history) {
              try { window.history.pushState(null, '', '/app/nurse-profile'); } catch (e) {}
            }
            onNavigateToTab('nurse_profile');
          }}
          className="flex items-center justify-between gap-3 p-4 bg-surface-container-lowest dark:bg-surface-container rounded-2xl transition-all cursor-pointer border border-outline-variant/30 group min-h-[56px]"
          style={{ boxShadow: 'var(--shadow-elevation-1)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative flex-shrink-0">
              <div className="w-10 h-10 rounded-full overflow-hidden border border-outline-variant/40">
                <img 
                  src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=200" 
                  alt="Nurse Sarah Meyer" 
                  className="w-full h-full object-cover" 
                />
              </div>
              <div 
                className="absolute -inset-1 rounded-full border-2 border-secondary" 
                style={{ boxShadow: '0 0 8px rgba(224,177,110,0.4)' }} 
              />
            </div>
            <div className="flex-1 min-w-0 text-left">
              <p className="font-sans font-bold text-xs text-primary dark:text-on-surface truncate">
                Your nurse: Nurse Sarah Meyer
              </p>
              <p className="font-sans text-[11px] text-primary-container dark:text-outline truncate mt-0.5">
                Usually replies within {nurseStats.formatted || '1h 23m'} • Active
              </p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-primary-container dark:text-outline group-hover:translate-x-0.5 transition-transform flex-shrink-0" />
        </motion.div>
      </div>

    </div>
  );
}


