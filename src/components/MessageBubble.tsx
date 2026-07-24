import React, { useState, useRef } from 'react';
import { Play, Pause, FileText, Sparkles, AlertTriangle, PhoneCall, Download } from 'lucide-react';
import { motion } from 'motion/react';
import { Message } from '../types';
import { springs } from '../lib/motion';

export interface MessageBubbleProps {
  key?: string;
  message: Message;
  isNurse?: boolean;
  onOpenLightbox?: (mediaUrl: string) => void;
  lang?: 'en' | 'de';
  onTriggerExport?: () => void;
}

const DEFAULT_WAVEFORM_BARS = [30, 60, 45, 80, 50, 90, 70, 40, 65, 85, 30, 50, 75, 40, 60, 35, 80, 55, 40, 70];

export default function MessageBubble({ message, isNurse = false, onOpenLightbox, lang = 'en', onTriggerExport }: MessageBubbleProps) {
  const isOutgoing = isNurse 
    ? (message.senderRole === 'nurse' || message.senderRole === 'ops' || message.senderRole === 'partner_admin')
    : (message.senderRole === 'caregiver');
  const type = message.type || message.attachmentType || 'text';
  const mediaUrl = message.mediaUrl || message.attachmentUrl;
  const fileName = message.fileName || message.attachmentName || message.content;
  const fileSize = message.fileSize || 'PDF Document';
  const duration = message.duration || message.voiceDuration || 8;
  const caption = message.caption || (type === 'photo' && message.content !== 'Shared photo' ? message.content : '');

  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause();
        setIsPlaying(false);
      } else {
        audioRef.current.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(true));
      }
    } else {
      setIsPlaying(!isPlaying);
    }
  };

  const isTriageReport = message.triageVerdict || message.triageExplanation || (message.content && (message.content.includes('Triage Report') || message.content.includes('Triagebericht')));

  return (
    <div className={`flex ${isOutgoing ? 'justify-end' : 'justify-start'} mb-3 text-left animate-fade-in`}>
      <motion.div 
        initial={isTriageReport ? { opacity: 0, scale: 0.94, y: 16 } : false}
        animate={isTriageReport ? { opacity: 1, scale: 1, y: 0 } : undefined}
        transition={springs.gentle}
        style={isTriageReport ? { boxShadow: "var(--shadow-elevation-4)" } : undefined}
        className={`max-w-[85%] sm:max-w-[85%] rounded-2xl p-3.5 ${isTriageReport ? '' : 'shadow-elevation-1'} ${
          isOutgoing 
            ? 'bg-primary dark:bg-primary-container text-white' 
            : 'bg-surface-container-lowest dark:bg-surface-container text-on-surface'
        }`}
      >
        {/* Special AI Triage Report Card */}
        {isTriageReport ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-current/20 pb-2">
              <div className="flex items-center gap-2">
                <Sparkles className="text-secondary animate-pulse" size={16} />
                <span className="font-sans text-xs font-black uppercase tracking-wider">CareCircle AI Triage Report</span>
              </div>
              <span className="font-mono text-[10px] opacity-70">
                {message.createdAt}
              </span>
            </div>

            <div className="flex gap-3 items-start">
              <div className={`p-2.5 rounded-xl flex-shrink-0 text-white ${
                message.triageVerdict === 'ER' ? 'bg-er-signal' : message.triageVerdict === 'CALL_NURSE' ? 'bg-alert-amber-dark' : 'bg-monitor-moss'
              }`}>
                <AlertTriangle size={20} />
              </div>
              <div className="space-y-1.5 flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    message.triageVerdict === 'ER' 
                      ? 'bg-er-signal/15 text-er-signal border border-er-signal/30' 
                      : message.triageVerdict === 'CALL_NURSE' 
                      ? 'bg-alert-amber-dark/15 text-alert-amber-dark border border-alert-amber-dark/30' 
                      : 'bg-monitor-moss/15 text-monitor-moss border border-monitor-moss/30'
                  }`}>
                    {message.triageVerdict === 'ER' 
                      ? (lang === 'en' ? 'Emergency (ER)' : 'Notfall (Notaufnahme)') 
                      : message.triageVerdict === 'CALL_NURSE' 
                      ? (lang === 'en' ? 'Contact Nurse Sarah' : 'Schwester Sarah kontaktieren') 
                      : (lang === 'en' ? 'Routine Monitor' : 'Routine-Überwachung')}
                  </span>
                </div>
                <p className="font-sans text-xs font-semibold leading-relaxed">
                  {message.triageExplanation || message.content}
                </p>

                {message.triageVerdict === 'ER' && (
                  <div className="pt-2 border-t border-current/20 space-y-2 mt-2">
                    <a href="tel:112" className="w-full min-h-[48px] bg-er-signal text-white rounded-xl flex items-center justify-center gap-2 px-3 text-xs font-black uppercase tracking-wider shadow-elevation-2 hover:bg-er-signal/90 transition-colors">
                      <PhoneCall size={16} />
                      <span>{lang === 'en' ? 'Call Emergency (112)' : 'Rettungsdienst anrufen (112)'}</span>
                    </a>
                    {onTriggerExport && (
                      <button
                        onClick={onTriggerExport}
                        className="cc-btn-text w-full !text-[11px] !min-h-[40px] !text-er-signal hover:!bg-er-signal/10"
                      >
                        <Download size={12} />
                        <span>{lang === 'en' ? 'Export ER summary PDF' : 'Notfall-Zusammenfassung exportieren'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Plain Text */}
            {type === 'text' && <p className="font-sans text-sm leading-relaxed">{message.content}</p>}

            {/* Photo Attachment */}
            {type === 'photo' && (
              <div>
                {mediaUrl && (
                  <img 
                    src={mediaUrl} 
                    className="rounded-xl max-w-full mb-2 object-cover max-h-60 w-full cursor-pointer hover:opacity-95 transition-opacity" 
                    alt="Shared photo" 
                    referrerPolicy="no-referrer"
                    onClick={() => onOpenLightbox && onOpenLightbox(mediaUrl)}
                  />
                )}
                {(caption || (message.content && message.content !== 'Shared photo')) && (
                  <p className="font-sans text-sm leading-relaxed">{caption || message.content}</p>
                )}
              </div>
            )}

            {/* Voice Message */}
            {type === 'voice' && (
              <div className="flex items-center gap-3 min-w-[200px]">
                {mediaUrl && <audio ref={audioRef} src={mediaUrl} onEnded={() => setIsPlaying(false)} className="hidden" />}
                <button type="button" onClick={togglePlay} className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center flex-shrink-0 cursor-pointer shadow-elevation-1">
                  {isPlaying ? <Pause className="w-5 h-5 text-primary fill-current" /> : <Play className="w-5 h-5 text-primary fill-current ml-0.5" />}
                </button>
                <div className="flex-1">
                  <div className="h-8 flex items-end gap-0.5">
                    {DEFAULT_WAVEFORM_BARS.map((bar, i) => (
                      <div 
                        key={i} 
                        className={`w-1 bg-current rounded-full transition-all duration-300 ${isPlaying ? 'animate-pulse' : ''}`} 
                        style={{ height: `${bar}%`, opacity: isPlaying ? 0.9 : 0.6 }} 
                      />
                    ))}
                  </div>
                  <p className="font-sans text-[13px] mt-1 font-medium">{duration}s</p>
                </div>
              </div>
            )}

            {/* Document File Attachment */}
            {type === 'file' && (
              <div className="flex items-center gap-2 p-2 bg-light-sage/20 rounded-xl border border-outline-variant/20">
                <FileText className="w-5 h-5 text-primary-container flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-sans text-xs font-bold truncate">{fileName}</p>
                  <p className="font-sans text-[10px] opacity-75">{fileSize}</p>
                </div>
                {mediaUrl && (
                  <a href={mediaUrl} download={fileName} className="px-2.5 py-1 bg-surface-container-highest text-current rounded-lg text-xs font-bold flex-shrink-0 border border-outline-variant/30">
                    Download
                  </a>
                )}
              </div>
            )}

            <p className={`font-sans text-[11px] mt-1 ${isOutgoing ? 'text-white/70' : 'text-outline'}`}>
              {message.createdAt}
            </p>
          </>
        )}
      </motion.div>
    </div>
  );
}

