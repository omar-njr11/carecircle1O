import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Info, 
  ChevronDown, 
  ChevronUp, 
  X,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  MessageSquare
} from 'lucide-react';
import { CareLogEntry } from '../types';

interface NurseAcknowledgementProps {
  entry: CareLogEntry;
  lang?: 'en' | 'de';
}

export function PresenceRingAvatar({ 
  src, 
  name, 
  size = 'md' 
}: { 
  src?: string; 
  name: string; 
  size?: 'sm' | 'md' | 'lg' 
}) {
  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-14 h-14'
  };

  const ringPadding = {
    sm: 'p-[2px]',
    md: 'p-[4px]',
    lg: 'p-[6px]'
  };

  return (
    <motion.div
      initial={{ scale: 1.0 }}
      animate={{ scale: [1.0, 1.06, 1.0] }}
      transition={{ duration: 0.4, ease: 'easeOut', repeat: 0 }}
      className="relative inline-block"
      style={{ isolation: 'isolate' }}
    >
      {/* 3px Amber stroke, offset, 8px glow at 30% opacity */}
      <div 
        className="absolute inset-0 rounded-full border-[3px] border-secondary animate-pulse-subtle"
        style={{
          margin: '-4px',
          boxShadow: '0 0 8px rgba(224, 177, 110, 0.3)',
          pointerEvents: 'none'
        }}
      />
      
      {/* Avatar Container */}
      <div className={`${sizeClasses[size]} rounded-full overflow-hidden border-2 border-white bg-surface-container-high flex items-center justify-center`}>
        {src ? (
          <img 
            src={src} 
            alt={name} 
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          <span className="font-sans font-bold text-primary text-sm">
            {name.charAt(0)}
          </span>
        )}
      </div>
    </motion.div>
  );
}

export default function NurseAcknowledgement({ entry, lang = 'en' }: NurseAcknowledgementProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);

  // Translations object
  const t = {
    en: {
      withNurse: 'With nurse...',
      reviewedBy: 'Reviewed by',
      at: 'at',
      guidanceSignal: 'This is a care guidance signal, not a medical diagnosis.',
      learnMore: 'Learn what this means',
      looksOkay: 'Looks okay',
      monitorClosely: 'Monitor closely',
      pleaseContact: 'Please contact me',
      explanationTitle: 'Clinical Guidance Signals',
      explanationSub: 'What do these signals mean?',
      close: 'Close',
      looksOkayDesc: 'The nurse has reviewed your entry and sees no immediate concerns. Reassurance without diagnosis.',
      monitorCloselyDesc: 'The nurse wants you to keep watching this area and suggestions vigilance, not alarm.',
      pleaseContactDesc: 'The nurse would like to discuss this entry further. Follow-up is requested (not emergency).',
      medicalDisclaimer: 'Always contact emergency services immediately if you suspect a critical medical situation.',
      nurseNoteTitle: 'Clinical Guidance Note:'
    },
    de: {
      withNurse: 'In Prüfung...',
      reviewedBy: 'Geprüft von',
      at: 'um',
      guidanceSignal: 'Dies ist ein Pflegesignal zur Orientierung, keine medizinische Diagnose.',
      learnMore: 'Erfahren Sie, was das bedeutet',
      looksOkay: 'Sieht gut aus',
      monitorClosely: 'Genau beobachten',
      pleaseContact: 'Bitte kontaktieren',
      explanationTitle: 'Pflegerische Orientierungssignale',
      explanationSub: 'Was bedeuten diese Signale?',
      close: 'Schließen',
      looksOkayDesc: 'Die Pflegefachkraft hat Ihren Eintrag geprüft und sieht keinen unmittelbaren Handlungsbedarf. Beruhigung ohne Diagnose.',
      monitorCloselyDesc: 'Die Pflegefachkraft empfiehlt Ihnen, diesen Bereich im Auge zu behalten. Zeigt Wachsamkeit, keine Panik.',
      pleaseContactDesc: 'Die Pflegefachkraft möchte diesen Eintrag mit Ihnen besprechen. Ein Austausch wird empfohlen (kein Notfall).',
      medicalDisclaimer: 'Rufen Sie bei einem akuten medizinischen Notfall immer sofort den Rettungsdienst (112).',
      nurseNoteTitle: 'Pflegehinweis:'
    }
  }[lang];

  const assessmentConfig = {
    looks_okay: {
      color: '#3E6B44', // Moss Green
      bg: 'bg-monitor-moss/5',
      border: 'border-monitor-moss/15',
      label: t.looksOkay,
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-monitor-moss" />
    },
    monitor_closely: {
      color: '#A8650F', // Amber Alert
      bg: 'bg-alert-amber-dark/5',
      border: 'border-alert-amber-dark/15',
      label: t.monitorClosely,
      icon: <AlertCircle className="w-3.5 h-3.5 text-alert-amber-dark" />
    },
    please_contact: {
      color: '#A5342A', // Signal Red
      bg: 'bg-er-signal/5',
      border: 'border-er-signal/15',
      label: t.pleaseContact,
      icon: <HelpCircle className="w-3.5 h-3.5 text-er-signal" />
    }
  };

  const isAcknowledged = !!entry.acknowledgedByNurseId;
  const nurseName = entry.nurseName || 'Sarah Meyer, RN';
  const nursePhoto = entry.nursePhoto || 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=200';
  const assessment = entry.assessmentIndicator || 'looks_okay';
  const config = assessmentConfig[assessment];

  return (
    <div className="w-full">
      {/* 1. BEFORE ACKNOWLEDGEMENT STATE */}
      {!isAcknowledged ? (
        <div className="flex items-center gap-3.5 py-1 pt-2 border-t border-light-sage/15 mt-2">
          {/* Plain Slate Teal (#7FAAA2) avatar outline */}
          <div className="w-7 h-7 rounded-full border-2 border-primary-container bg-transparent flex items-center justify-center flex-shrink-0">
            <span className="font-sans font-black text-xs text-primary-container">N</span>
          </div>
          <div className="flex-1 flex items-center justify-between">
            <span className="font-sans text-xs text-primary-container font-semibold animate-pulse">
              {t.withNurse}
            </span>
          </div>
        </div>
      ) : (
        /* 2. AFTER ACKNOWLEDGEMENT STATE */
        <div className="space-y-3.5 pt-3 border-t border-light-sage/20 mt-2">
          
          <div className="flex items-start gap-4">
            {/* The Presence Ring Avatar */}
            <div className="pt-1 flex-shrink-0">
              <PresenceRingAvatar src={nursePhoto} name={nurseName} size="md" />
            </div>

            {/* Nurse Info and Core Assessment Indicator */}
            <div className="flex-1 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                <span className="font-sans text-xs font-black text-primary">
                  {t.reviewedBy} <span className="text-primary/90 font-extrabold">{nurseName}</span>
                </span>
                {/* Audit Timestamp in Poppins Regular, 13px, letter-spacing 0.02em */}
                <span 
                  className="font-sans text-[13px] font-normal text-primary/65"
                  style={{ letterSpacing: '0.02em' }}
                >
                  {t.at} {entry.acknowledgedAt}
                </span>
              </div>

              {/* Functional Assessment Dot Indicator */}
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <div 
                  className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full border ${config.border} ${config.bg} text-xs font-bold`}
                  style={{ color: config.color }}
                >
                  {/* Small functional colored dot */}
                  <span 
                    className="w-2 h-2 rounded-full flex-shrink-0" 
                    style={{ backgroundColor: config.color }} 
                  />
                  <span>{config.label}</span>
                </div>

                {/* Tooltip Link or Question Mark */}
                <div className="relative group inline-block">
                  <div className="p-1 text-primary-container hover:text-primary transition-colors cursor-pointer rounded-full hover:bg-light-sage/10">
                    <Info size={14} />
                  </div>
                  {/* Pure styling native-like CSS Tooltip */}
                  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 p-2 bg-primary text-white text-[10px] font-bold rounded-lg shadow-md opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50 text-center leading-normal">
                    {t.guidanceSignal}
                    <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[#2F4F4F]" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive expansion controls if there is a nurse note */}
          <div className="bg-surface-container-low rounded-xl border border-light-sage/20 p-2.5 text-left">
            <div className="flex justify-between items-center">
              <button 
                onClick={() => setShowExplanation(true)}
                className="font-sans text-[11px] font-bold text-primary-container hover:text-primary transition-colors flex items-center gap-1 cursor-pointer"
              >
                <HelpCircle size={12} />
                {t.learnMore}
              </button>

              {entry.nurseNote && (
                <button
                  onClick={() => setIsExpanded(!isExpanded)}
                  className="font-sans text-[11px] font-black text-primary hover:bg-light-sage/15 px-2 py-1 rounded-lg transition-all flex items-center gap-1 cursor-pointer"
                >
                  <span>{isExpanded ? (lang === 'en' ? 'Hide Note' : 'Notiz ausblenden') : (lang === 'en' ? 'Read Note' : 'Notiz lesen')}</span>
                  {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                </button>
              )}
            </div>

            {/* Note text shown on expand */}
            {entry.nurseNote && isExpanded && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-2.5 pt-2 border-t border-light-sage/15 text-xs text-primary leading-relaxed overflow-hidden"
              >
                <div className="flex gap-1.5 items-start">
                  <MessageSquare size={13} className="text-primary-container mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <p className="font-bold text-[10px] text-primary-container uppercase tracking-wide">
                      {t.nurseNoteTitle}
                    </p>
                    <p className="font-sans text-xs mt-0.5 font-medium whitespace-pre-wrap">
                      {entry.nurseNote}
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </div>
        </div>
      )}

      {/* 5. BOTTOM SHEET DIALOG */}
      <AnimatePresence>
        {showExplanation && (
          <>
            {/* Backdrop */}
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.45 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowExplanation(false)}
              className="fixed inset-0 bg-black z-50 backdrop-blur-xs"
            />
            {/* Bottom Sheet Drawer */}
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className="fixed bottom-0 left-0 right-0 max-w-lg mx-auto bg-white rounded-t-[2rem] shadow-2xl z-50 border-t border-light-sage/20 overflow-hidden"
            >
              <div className="p-6 pb-8 space-y-5 text-left">
                {/* Drag / Accent handle bar */}
                <div className="w-12 h-1 bg-outline-variant/30 rounded-full mx-auto -mt-2" />

                <div className="flex justify-between items-start mt-2">
                  <div>
                    <h3 className="font-serif text-xl font-bold text-primary">
                      {t.explanationTitle}
                    </h3>
                    <p className="font-sans text-xs text-primary-container">
                      {t.explanationSub}
                    </p>
                  </div>
                  <button 
                    onClick={() => setShowExplanation(false)}
                    className="p-1.5 rounded-full bg-surface-container-low text-primary hover:bg-light-sage/10 transition-colors cursor-pointer"
                  >
                    <X size={16} />
                  </button>
                </div>

                <div className="space-y-4">
                  {/* Looks Okay Option */}
                  <div className="p-3.5 bg-surface-container-low rounded-2xl border border-light-sage/10 flex gap-3.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-monitor-moss mt-1.5 flex-shrink-0" />
                    <div className="space-y-0.5">
                      <h4 className="font-sans text-sm font-black text-primary">
                        {t.looksOkay}
                      </h4>
                      <p className="font-sans text-xs text-primary/80 leading-normal font-medium">
                        {t.looksOkayDesc}
                      </p>
                    </div>
                  </div>

                  {/* Monitor Closely Option */}
                  <div className="p-3.5 bg-surface-container-low rounded-2xl border border-light-sage/10 flex gap-3.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-alert-amber-dark mt-1.5 flex-shrink-0" />
                    <div className="space-y-0.5">
                      <h4 className="font-sans text-sm font-black text-primary">
                        {t.monitorClosely}
                      </h4>
                      <p className="font-sans text-xs text-primary/80 leading-normal font-medium">
                        {t.monitorCloselyDesc}
                      </p>
                    </div>
                  </div>

                  {/* Please contact me Option */}
                  <div className="p-3.5 bg-surface-container-low rounded-2xl border border-light-sage/10 flex gap-3.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-er-signal mt-1.5 flex-shrink-0" />
                    <div className="space-y-0.5">
                      <h4 className="font-sans text-sm font-black text-primary">
                        {t.pleaseContact}
                      </h4>
                      <p className="font-sans text-xs text-primary/80 leading-normal font-medium">
                        {t.pleaseContactDesc}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Important medical disclaimer */}
                <div className="p-4 bg-er-signal/5 rounded-2xl border border-er-signal/10 text-xs text-er-signal leading-relaxed font-sans font-semibold">
                  <div className="flex gap-2">
                    <AlertCircle size={14} className="flex-shrink-0 mt-0.5" />
                    <p>{t.medicalDisclaimer}</p>
                  </div>
                </div>

                <button
                  onClick={() => setShowExplanation(false)}
                  className="w-full py-3 bg-primary hover:bg-primary/90 text-white font-bold rounded-2xl font-sans text-sm active:scale-95 transition-all cursor-pointer text-center"
                >
                  {t.close}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
