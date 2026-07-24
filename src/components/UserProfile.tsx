import React, { useState } from 'react';
import { 
  ArrowLeft, 
  Send, 
  ShieldCheck, 
  Globe, 
  Bell, 
  FileText, 
  Users, 
  Sparkles, 
  Check, 
  ChevronRight, 
  User, 
  Settings,
  HelpCircle,
  FileSpreadsheet
} from 'lucide-react';
import { Message, CareLogEntry, TriageSession, FamilyMember } from '../types';
import { CareCircleLogo, translations } from '../lib/constants';
import ContinuityTracker from './ContinuityTracker';
import CareJourneyView from './CareJourneyView';
import ExportButton from './ExportButton';
import ChatBubble from './chat/ChatBubble';
import ChatInput from './chat/ChatInput';
import LightboxModal from './chat/LightboxModal';

interface UserProfileProps {
  onBackToHome: () => void;
  messages: Message[];
  onSendMessage: (
    text: string, 
    type?: 'text' | 'photo' | 'voice' | 'file', 
    mediaUrl?: string, 
    voiceDuration?: number, 
    extraData?: any
  ) => void;
  careLogs: CareLogEntry[];
  triageSessions?: TriageSession[];
  familyMembers?: FamilyMember[];
  onTriggerExport: () => void;
  lang: 'en' | 'de';
  onToggleLang?: () => void;
  initialMessageText?: string;
  onClearInitialMessage?: () => void;
}

export default function UserProfile({
  onBackToHome,
  messages,
  onSendMessage,
  careLogs = [],
  triageSessions = [],
  familyMembers = [],
  onTriggerExport,
  lang = 'en',
  onToggleLang,
  initialMessageText,
  onClearInitialMessage
}: UserProfileProps) {
  const [showChatModal, setShowChatModal] = useState(!!initialMessageText);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [gdprConsent, setGdprConsent] = useState(true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);

  const t = translations[lang];

  const handleOpenChat = () => {
    setShowChatModal(true);
  };

  const handleChatSend = (
    content: string, 
    type: 'text' | 'photo' | 'voice' | 'file', 
    mediaUrl?: string, 
    extraData?: any
  ) => {
    onSendMessage(content, type, mediaUrl, extraData?.duration, extraData);
  };

  return (
    <div className="space-y-6 pb-28 animate-fade-in text-left max-w-2xl mx-auto">
      
      {/* HEADER: CareCircle logo + "Your Profile" */}
      <div className="flex items-center justify-between border-b border-light-sage/30 pb-4">
        <div className="flex items-center gap-3">
          <button 
            type="button"
            onClick={onBackToHome}
            className="flex items-center justify-center w-10 h-10 rounded-2xl bg-surface-container-low hover:bg-surface-container-high transition-colors active:scale-95 cursor-pointer text-primary"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="flex items-center gap-2">
            <CareCircleLogo className="w-8 h-8" />
            <div>
              <h1 className="font-sans text-xl font-extrabold text-primary tracking-tight">
                Your Profile
              </h1>
              <p className="font-sans text-xs text-primary-container">
                Joanna • Primary Caregiver
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {onToggleLang && (
            <button
              type="button"
              onClick={onToggleLang}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant/30 text-primary text-xs font-bold hover:bg-surface-container transition-colors cursor-pointer"
            >
              <Globe size={14} className="text-primary-container" />
              <span>{lang.toUpperCase()}</span>
            </button>
          )}
        </div>
      </div>

      {/* SECTION 1: Your Nurse (Professional Profile card with Presence Ring) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-sans text-base font-extrabold text-primary flex items-center gap-2">
            <ShieldCheck size={18} className="text-monitor-moss" />
            <span>Section 1: Your Nurse</span>
          </h2>
          <span className="text-xs font-semibold text-primary-container">Assigned Care Partner</span>
        </div>

        <ContinuityTracker
          assignedAt={localStorage.getItem('carecircle_family_created_at') || '2026-01-22T08:00:00Z'}
          nurseName="Nurse Sarah Meyer"
          agencyName="Berlin Care Partners"
          averageResponseTime="15 mins"
          variant="caregiver_profile"
          onMessageNurse={handleOpenChat}
        />

        {/* Send Message Button */}
        <button 
          type="button"
          onClick={handleOpenChat}
          className="w-full h-12 bg-primary hover:bg-primary/90 text-white rounded-2xl font-bold font-sans text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xs active:scale-98 transition-all cursor-pointer"
        >
          <Send size={15} className="rotate-45" />
          <span>Send Message to Nurse Sarah</span>
        </button>
      </section>

      {/* SECTION 2: Care Journey (Milestones, Progress) */}
      <section className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h2 className="font-sans text-base font-extrabold text-primary flex items-center gap-2">
            <Sparkles size={18} className="text-secondary" />
            <span>Section 2: Care Journey</span>
          </h2>
        </div>

        <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant/20 p-3 sm:p-4 shadow-2xs">
          <CareJourneyView isEmbedded={true} />
        </div>
      </section>

      {/* SECTION 3: Account Settings */}
      <section className="space-y-3 pt-2">
        <h2 className="font-sans text-base font-extrabold text-primary flex items-center gap-2">
          <Settings size={18} className="text-primary-container" />
          <span>Section 3: Account Settings</span>
        </h2>

        <div className="bg-surface-container-lowest rounded-3xl border border-outline-variant/20 p-5 space-y-4 shadow-2xs">
          {/* User Account Info */}
          <div className="flex items-center justify-between border-b border-outline-variant/15 pb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-light-sage/25 flex items-center justify-center text-primary font-bold text-sm">
                JJ
              </div>
              <div>
                <p className="font-sans text-sm font-extrabold text-primary">Joanna Johnes</p>
                <p className="font-sans text-xs text-primary-container">joanna@carecircle.com • Primary Caregiver</p>
              </div>
            </div>
            <span className="px-2.5 py-1 bg-monitor-moss/10 text-monitor-moss rounded-full text-[10px] font-bold uppercase tracking-wider">
              Verified
            </span>
          </div>

          {/* GDPR Art. 9 Consent Toggle */}
          <div className="flex items-center justify-between py-1">
            <div className="space-y-0.5">
              <p className="font-sans text-xs font-bold text-primary flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-monitor-moss" />
                <span>GDPR Art. 9 Health Data Consent</span>
              </p>
              <p className="font-sans text-[11px] text-primary-container">
                Explicit consent for secure processing within EU servers
              </p>
            </div>
            <input 
              type="checkbox"
              checked={gdprConsent}
              onChange={(e) => setGdprConsent(e.target.checked)}
              className="w-5 h-5 rounded text-primary focus:ring-primary cursor-pointer"
            />
          </div>

          {/* Notifications Toggle */}
          <div className="flex items-center justify-between py-1 border-t border-outline-variant/15 pt-3">
            <div className="space-y-0.5">
              <p className="font-sans text-xs font-bold text-primary flex items-center gap-1.5">
                <Bell size={14} className="text-primary" />
                <span>Care Updates & Nurse Notifications</span>
              </p>
              <p className="font-sans text-[11px] text-primary-container">
                Push alerts when Nurse Sarah notes or reviews care logs
              </p>
            </div>
            <input 
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
              className="w-5 h-5 rounded text-primary focus:ring-primary cursor-pointer"
            />
          </div>
        </div>
      </section>

      {/* SECTION 4: Export Health Summary */}
      <section className="space-y-3 pt-2">
        <h2 className="font-sans text-base font-extrabold text-primary flex items-center gap-2">
          <FileText size={18} className="text-primary" />
          <span>Section 4: Export Health Summary</span>
        </h2>

        <div className="bg-surface-container-low p-5 rounded-3xl border border-outline-variant/20 space-y-3 shadow-2xs">
          <p className="font-sans text-xs text-primary-container leading-relaxed">
            Generate an official, IPS-compliant health summary document containing active medications, allergy lists, and recent care entries for doctor visits or ER staff.
          </p>

          <ExportButton lang={lang} onClick={onTriggerExport} />
        </div>
      </section>

      {/* Nurse Chat Thread Modal */}
      {showChatModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex flex-col justify-end sm:justify-center items-center p-0 sm:p-4 animate-fade-in">
          <div className="bg-surface-container-lowest rounded-t-3xl sm:rounded-3xl max-w-lg w-full h-[85vh] sm:h-[650px] flex flex-col border border-outline-variant/30 shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="bg-primary text-white p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="presence-ring w-9 h-9 rounded-full flex-shrink-0">
                  <img 
                    className="w-full h-full object-cover rounded-full" 
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuBJNjRpfhxMuP0qnfT3byPe9EWqbuT5e1q0GWbxx2S2JyGjc0tXG8OdDCOIsjspd_Ez7r4ifPtQvxCmK4s7dYLM6R2SbLMDVPKDjR0L2rmCBk8munNOr2OrbLGYeT6-OnYkTjL6BEuA1TqQU5n35ghUVmproOAJr-vwrrOTqui9qTVROowmU17QtUewo32lvhf2r0veo5mJellVQClzSx8AZM4wL1BWX4P-u6SHfXDjKHIMsQscJHely23hFm7fLmajcGncfelzjA"
                    alt="Nurse Sarah" 
                  />
                </div>
                <div className="text-left">
                  <h3 className="font-sans text-sm font-extrabold leading-tight">Nurse Sarah Meyer</h3>
                  <p className="font-sans text-[10px] opacity-80 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse"></span>
                    2h SLA Active (Replies in ~15m)
                  </p>
                </div>
              </div>
              <button 
                type="button"
                onClick={() => {
                  setShowChatModal(false);
                  if (onClearInitialMessage) onClearInitialMessage();
                }}
                className="text-white hover:text-white/80 font-sans text-xs font-bold bg-white/10 px-3 py-1 rounded-full cursor-pointer"
              >
                Close
              </button>
            </div>

            {/* Messages Thread */}
            <div className="flex-grow overflow-y-auto p-4 space-y-3.5 bg-background">
              {messages.length === 0 ? (
                <div className="text-center py-12 text-primary-container font-sans text-xs">
                  No past messages. Start typing below to speak with Sarah.
                </div>
              ) : (
                messages.map((m) => (
                  <ChatBubble 
                    key={m.id} 
                    message={m} 
                    isNurse={false} 
                    onOpenLightbox={(url) => setLightboxUrl(url)} 
                  />
                ))
              )}
            </div>

            {/* Chat Input Footer */}
            <div className="p-3 bg-white border-t border-light-sage/30 flex-shrink-0">
              <ChatInput 
                onSend={handleChatSend} 
                placeholder="Ask Sarah a health or medication question..." 
              />
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      <LightboxModal imageUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />
    </div>
  );
}
