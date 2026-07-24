import React, { useState, useEffect, useRef } from 'react';
import { 
  ArrowLeft, 
  Sparkles
} from 'lucide-react';
import { motion } from 'motion/react';
import { Message, Verdict } from '../types';
import { CareCircleLogo, translations } from '../lib/constants';
import ChatBubble from './chat/ChatBubble';
import ChatInput from './chat/ChatInput';
import LightboxModal from './chat/LightboxModal';

interface SymptomTriageProps {
  onBackToHome: () => void;
  messages: Message[];
  onSendMessage: (
    text: string, 
    attachmentType?: 'photo' | 'file' | 'voice', 
    mediaUrl?: string, 
    voiceDuration?: number,
    extraData?: any
  ) => void;
  lang: 'en' | 'de';
  theme: 'light' | 'dark';
  onTriggerExport?: () => void;
  nursePhotoUrl?: string;
}

export default function SymptomTriage({
  onBackToHome,
  messages,
  onSendMessage,
  lang,
  theme,
  onTriggerExport,
  nursePhotoUrl = "https://lh3.googleusercontent.com/aida-public/AB6AXuBJNjRpfhxMuP0qnfT3byPe9EWqbuT5e1q0GWbxx2S2JyGjc0tXG8OdDCOIsjspd_Ez7r4ifPtQvxCmK4s7dYLM6R2SbLMDVPKDjR0L2rmCBk8munNOr2OrbLGYeT6-OnYkTjL6BEuA1TqQU5n35ghUVmproOAJr-vwrrOTqui9qTVROowmU17QtUewo32lvhf2r0veo5mJellVQClzSx8AZM4wL1BWX4P-u6SHfXDjKHIMsQscJHely23hFm7fLmajcGncfelzjA"
}: SymptomTriageProps) {
  const t = translations[lang];
  
  const [msgInput, setMsgInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [isAiTriaging, setIsAiTriaging] = useState(false);
  const [triageStepText, setTriageStepText] = useState('');
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const handleChatInputSend = (
    text: string, 
    type: 'text' | 'photo' | 'file' | 'voice' = 'text', 
    mediaUrl?: string, 
    extraData?: any
  ) => {
    const attachmentName = extraData?.fileName || (type === 'photo' ? 'Photo attachment' : type === 'voice' ? 'Voice recording' : type === 'file' ? 'Document' : undefined);
    const voiceDuration = extraData?.duration || 6;

    onSendMessage(
      text,
      type === 'text' ? undefined : type,
      mediaUrl,
      voiceDuration,
      extraData
    );

    triggerAiTriage(
      text || (type === 'voice' ? 'Voice recording' : 'Photo attachment'),
      type !== 'text' ? type : undefined,
      attachmentName
    );
  };

  // Refs for real file inputs
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Audio recording and Web Speech API state
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);
  const [realTimeTranscript, setRealTimeTranscript] = useState('');
  const recognitionRef = useRef<any>(null);
  
  // Voice recording timer ref
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Auto scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isAiTriaging]);

  // Voice recording timer hook
  useEffect(() => {
    if (isRecording) {
      setRecordSeconds(0);
      timerRef.current = setInterval(() => {
        setRecordSeconds(s => s + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRecording]);

  const triggerAiTriage = (text: string, attachedType?: 'photo' | 'file' | 'voice', attachedName?: string) => {
    setIsAiTriaging(true);
    setTriageStepText(lang === 'en' ? 'Ingesting medical context...' : 'Patientenkontext wird erfasst...');

    // Bypass triage for files or photos completely
    if (attachedType === 'photo' || attachedType === 'file') {
      setTimeout(() => {
        onSendMessage(
          lang === 'en' 
            ? "File/Photo received. Please wait for Nurse Sarah to review and respond. AI triage is bypassed for attachments to ensure manual professional assessment."
            : "Datei/Foto erhalten. Bitte warten Sie auf die Rückmeldung von Schwester Sarah. Die automatische KI-Triage wurde für eine professionelle manuelle Prüfung übersprungen."
        );
        setIsAiTriaging(false);
      }, 1500);
      return;
    }

    setTimeout(() => {
      setTriageStepText(lang === 'en' ? 'Comparing against clinical guidelines...' : 'Abgleich mit klinischen Leitlinien...');
    }, 1000);

    setTimeout(() => {
      // Analyze text/attachment and output verdict
      const contentLower = text.toLowerCase();
      let verdict: Verdict = 'MONITOR';
      let explanation = "";

      // Text/Voice-based triage
      const hasSevere = contentLower.includes('chest') || contentLower.includes('breath') || contentLower.includes('fall') || contentLower.includes(' fell') || contentLower.includes('fever 39') || contentLower.includes('sturz') || contentLower.includes('atmen') || contentLower.includes('brust') || contentLower.includes('schmerz heftig') || contentLower.includes('severe pain');
      const hasModerate = contentLower.includes('confusion') || contentLower.includes('disorient') || contentLower.includes('cough') || contentLower.includes('headache') || contentLower.includes('verwirrt') || contentLower.includes('kopfschmerz') || contentLower.includes('husten');

      if (hasSevere) {
        verdict = 'ER';
        explanation = lang === 'en'
          ? "CRITICAL: Urgent symptoms (breathing strain, severe pain, or fall/head impact) require immediate emergency room support."
          : "KRITISCH: Akute Symptome (Atemnot, schwere Schmerzen, Sturz mit Kopfaufprall) erfordern sofortige Hilfe in der Notaufnahme.";
      } else if (hasModerate) {
        verdict = 'CALL_NURSE';
        explanation = lang === 'en'
          ? "Symptom suggests potential infection or mild delirium. Please contact Nurse Sarah for a targeted exam."
          : "Symptom deutet auf potenziellen Infekt oder leichtes Delir hin. Bitte kontaktieren Sie Schwester Sarah für eine Untersuchung.";
      } else {
        // Simple log receipt without clinical triage
        onSendMessage(
          lang === 'en'
            ? "Your update has been logged for Nurse Sarah. No acute clinical triage symptoms detected."
            : "Ihr Update wurde für Schwester Sarah protokolliert. Keine akuten klinischen Symptome für die Triage erkannt."
        );
        setIsAiTriaging(false);
        return;
      }

      // Post the AI Triage reply card!
      onSendMessage(
        lang === 'en' ? `AI Triage Report Generated` : `KI-Triagebericht erstellt`,
        undefined, 
        undefined, 
        undefined, 
        {
          triageVerdict: verdict,
          triageExplanation: explanation
        }
      );

      setIsAiTriaging(false);
    }, 2200);
  };

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgInput.trim()) return;

    const textToSend = msgInput;
    onSendMessage(textToSend);
    setMsgInput('');

    // Trigger AI triage evaluation on text
    triggerAiTriage(textToSend);
  };

  const [errorRecording, setErrorRecording] = useState(false);

  return (
    <div className="flex flex-col h-full min-h-0 flex-1 animate-fade-in text-left max-w-4xl mx-auto w-full">
      {/* Top Header */}
      <header className="flex items-center justify-between border-b border-outline-variant/15 pb-3 shrink-0">
        <button 
          onClick={onBackToHome}
          className="cc-btn-tonal !min-h-[44px] !px-3 !py-1.5 !text-xs !rounded-xl"
        >
          <ArrowLeft size={14} />
          {t.back}
        </button>
        <div className="text-center">
          <h3 className="font-sans text-xs font-bold text-on-surface uppercase tracking-wider">
            {t.chatWithSarah}
          </h3>
          <p className="font-mono text-[9px] text-primary dark:text-primary-container font-semibold">
            {lang === 'en' ? 'Clinical AI Layer Active' : 'Klinische KI-Schicht Aktiv'}
          </p>
        </div>
        <div className="w-8 h-8 rounded-full overflow-hidden border border-outline-variant/30 shrink-0">
          <img 
            className="w-full h-full object-cover" 
            src={nursePhotoUrl}
            alt="Nurse Sarah" 
          />
        </div>
      </header>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1">
        
        {/* Pre-seed notice */}
        <div className="p-3 bg-surface-container-low dark:bg-surface-container rounded-2xl text-center max-w-sm mx-auto text-outline border border-outline-variant/15">
          <p className="font-sans text-[11px] leading-relaxed">
            {lang === 'en' 
              ? "All messages, photos, and files are shared securely with Sarah Meyer, RN. Our clinical AI triages entries in 2.2 seconds."
              : "Alle Nachrichten, Fotos und Dokumente werden verschlüsselt an Schwester Sarah übermittelt. Unsere KI bewertet Einträge in 2,2 Sek."
            }
          </p>
        </div>

        {/* Message Thread */}
        {messages.map((m) => (
          <ChatBubble 
            key={m.id} 
            message={m} 
            isNurse={false} 
            onOpenLightbox={(url) => setLightboxUrl(url)} 
            lang={lang}
          />
        ))}

        {/* AI Triaging Live Loader */}
        {isAiTriaging && (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 350, damping: 25 }}
            className="flex justify-start my-2"
          >
            <div className="bg-surface-container-high border border-primary/10 rounded-2xl rounded-tl-none px-4 py-3.5 max-w-xs space-y-2 shadow-elevation-1 overflow-hidden relative">
              <div className="flex items-center gap-2 text-primary dark:text-on-surface font-bold text-xs">
                <span className="w-2 h-2 rounded-full bg-primary animate-ping"></span>
                <span>{t.aiAnalyzing}</span>
              </div>
              <p className="font-sans text-[11px] text-primary-container dark:text-outline italic">
                {triageStepText}
              </p>
              <div className="w-full h-1.5 rounded-full cc-shimmer mt-2"></div>
            </div>
          </motion.div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Footer Chat Input */}
      <div className="py-2 bg-surface border-t border-outline-variant/15">
        <ChatInput 
          onSend={handleChatInputSend} 
          familyId="johnes_family" 
          placeholder={t.askAnything || "Message Nurse Sarah..."} 
        />
      </div>

      {/* Lightbox Modal */}
      <LightboxModal imageUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />

    </div>
  );
}

