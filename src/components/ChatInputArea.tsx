import React, { useState, useRef, useEffect } from 'react';
import { 
  Camera, 
  Mic, 
  Send, 
  Paperclip, 
  X, 
  Play, 
  Pause, 
  Trash2, 
  FileText,
  Image as ImageIcon
} from 'lucide-react';

export interface ChatInputAreaProps {
  onSendMessage: (
    text: string, 
    attachmentType?: 'photo' | 'file' | 'voice', 
    attachmentName?: string, 
    voiceDuration?: number,
    triageVerdict?: any,
    triageExplanation?: string,
    mediaUrl?: string,
    fileSize?: string
  ) => void;
  lang?: 'en' | 'de';
  placeholder?: string;
}

export default function ChatInputArea({
  onSendMessage,
  lang = 'en',
  placeholder
}: ChatInputAreaProps) {
  const [text, setText] = useState('');
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<{ dataUrl: string; name: string } | null>(null);
  const [attachedFile, setAttachedFile] = useState<{ dataUrl: string; name: string; sizeStr: string; type: string } | null>(null);

  // Full-screen camera modal state
  const [showCameraView, setShowCameraView] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Voice recording states
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordedAudio, setRecordedAudio] = useState<{ url: string; duration: number } | null>(null);
  const [isPlayingRecorded, setIsPlayingRecorded] = useState(false);
  const recordingStartTimeRef = useRef<number | null>(null);

  // File & Camera input refs
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const documentInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Audio recording ref
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Format seconds into m:ss
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Auto-resize textarea up to 120px max height
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const scrollHeight = textareaRef.current.scrollHeight;
      textareaRef.current.style.height = `${Math.min(scrollHeight, 120)}px`;
    }
  }, [text]);

  // Voice recording real-time timer
  useEffect(() => {
    if (isRecording) {
      if (!recordingStartTimeRef.current) {
        recordingStartTimeRef.current = Date.now();
      }
      setRecordSeconds(0);
      timerRef.current = setInterval(() => {
        if (recordingStartTimeRef.current) {
          const elapsed = Math.floor((Date.now() - recordingStartTimeRef.current) / 1000);
          setRecordSeconds(elapsed);
        }
      }, 100);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRecording]);

  // Camera handling - invokes live viewfinder via getUserMedia or fallback to native input capture="environment"
  const openCamera = async () => {
    setShowAttachmentMenu(false);
    
    // Attempt live camera stream viewfinder first if supported by environment
    if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false
        });
        streamRef.current = stream;
        setShowCameraView(true);
        setTimeout(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        }, 100);
        return;
      } catch (err) {
        console.warn('Live viewfinder unavailable, activating native device camera input:', err);
      }
    }

    // Direct activation of device native camera app via input accept="image/*" capture="environment"
    if (cameraInputRef.current) {
      cameraInputRef.current.value = '';
      cameraInputRef.current.click();
    }
  };

  const capturePhotoFromCamera = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg');
        setPhotoPreview({
          dataUrl,
          name: `Camera_${new Date().toISOString().slice(11,19)}.jpg`
        });
      }
    }
    closeCameraView();
  };

  const closeCameraView = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setShowCameraView(false);
  };

  // Photo Selection
  const handlePhotoSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      setPhotoPreview({
        dataUrl: evt.target?.result as string,
        name: file.name
      });
    };
    reader.readAsDataURL(file);
    if (e.target) e.target.value = '';
  };

  // File Selection
  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const sizeStr = `${(file.size / (1024 * 1024)).toFixed(1)} MB`;
      setAttachedFile({
        dataUrl: evt.target?.result as string,
        name: file.name,
        sizeStr,
        type: file.type.includes('pdf') ? 'pdf' : 'document'
      });
    };
    reader.readAsDataURL(file);
    setShowAttachmentMenu(false);
    if (e.target) e.target.value = '';
  };

  // Voice Recording
  const startRecording = async () => {
    setShowAttachmentMenu(false);
    setRecordedAudio(null);
    recordingStartTimeRef.current = Date.now();
    audioChunksRef.current = [];
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream);
        mediaRecorderRef.current = mediaRecorder;

        mediaRecorder.ondataavailable = (e) => {
          if (e.data.size > 0) {
            audioChunksRef.current.push(e.data);
          }
        };

        mediaRecorder.onstop = () => {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          const url = URL.createObjectURL(audioBlob);
          const dur = recordingStartTimeRef.current 
            ? Math.max(1, Math.round((Date.now() - recordingStartTimeRef.current) / 1000))
            : (recordSeconds > 0 ? recordSeconds : 1);
          setRecordedAudio({ url, duration: dur });
          stream.getTracks().forEach(track => track.stop());
        };

        mediaRecorder.start();
        setIsRecording(true);
      } else {
        setIsRecording(true);
      }
    } catch (err) {
      setIsRecording(true);
    }
  };

  const stopRecording = () => {
    const elapsed = recordingStartTimeRef.current
      ? Math.max(1, Math.round((Date.now() - recordingStartTimeRef.current) / 1000))
      : Math.max(1, recordSeconds);

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      setRecordedAudio({ url: '', duration: elapsed });
    }
    setIsRecording(false);
  };

  const handleSendRecordedVoice = () => {
    if (!recordedAudio) return;
    const duration = recordedAudio.duration || 6;
    onSendMessage(
      lang === 'en' ? `Voice message (${duration}s)` : `Sprachnachricht (${duration}s)`,
      'voice',
      `Voice Note (${duration}s)`,
      duration,
      undefined,
      undefined,
      recordedAudio.url || undefined
    );
    setRecordedAudio(null);
    setRecordSeconds(0);
  };

  const handleSendTextOrAttachment = (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (photoPreview) {
      onSendMessage(
        text.trim() || (lang === 'en' ? 'Shared photo' : 'Foto geteilt'),
        'photo',
        photoPreview.name,
        undefined,
        undefined,
        undefined,
        photoPreview.dataUrl
      );
      setPhotoPreview(null);
      setText('');
      return;
    }

    if (attachedFile) {
      onSendMessage(
        text.trim() || attachedFile.name,
        'file',
        attachedFile.name,
        undefined,
        undefined,
        undefined,
        attachedFile.dataUrl,
        attachedFile.sizeStr
      );
      setAttachedFile(null);
      setText('');
      return;
    }

    if (!text.trim()) return;

    onSendMessage(text.trim());
    setText('');
  };

  const togglePlayAudioPreview = () => {
    if (audioPreviewRef.current) {
      if (isPlayingRecorded) {
        audioPreviewRef.current.pause();
        setIsPlayingRecorded(false);
      } else {
        audioPreviewRef.current.play().then(() => setIsPlayingRecorded(true)).catch(() => setIsPlayingRecorded(true));
      }
    } else {
      setIsPlayingRecorded(!isPlayingRecorded);
    }
  };

  return (
    <div className="relative w-full bg-white border-t border-light-sage/30 p-2.5 sm:p-3 space-y-2">
      {/* Hidden File Inputs */}
      <input type="file" ref={cameraInputRef} accept="image/*" capture="environment" onChange={handlePhotoSelected} className="hidden" />
      <input type="file" ref={galleryInputRef} accept="image/*" onChange={handlePhotoSelected} className="hidden" />
      <input type="file" ref={documentInputRef} accept=".pdf,.doc,.docx,.txt" onChange={handleFileSelected} className="hidden" />
      <input type="file" ref={fileInputRef} accept="*" onChange={handleFileSelected} className="hidden" />
      <canvas ref={canvasRef} className="hidden" />

      {/* Camera Full-Screen Overlay */}
      {showCameraView && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col justify-between">
          <div className="p-4 flex items-center justify-between text-white bg-gradient-to-b from-black/80 to-transparent">
            <span className="font-sans font-bold text-sm">{lang === 'de' ? 'Foto aufnehmen' : 'Take Photo'}</span>
            <button onClick={closeCameraView} className="p-2 rounded-full bg-white/20 text-white cursor-pointer"><X size={20} /></button>
          </div>
          <div className="flex-1 flex items-center justify-center overflow-hidden relative">
            <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
          </div>
          <div className="p-6 bg-gradient-to-t from-black/80 to-transparent flex items-center justify-center">
            <button onClick={capturePhotoFromCamera} className="w-20 h-20 rounded-full border-4 border-white bg-white/30 flex items-center justify-center cursor-pointer">
              <div className="w-16 h-16 rounded-full bg-white" />
            </button>
          </div>
        </div>
      )}

      {/* Attachment Options Menu */}
      {showAttachmentMenu && (
        <div className="absolute bottom-full right-16 mb-2 bg-white rounded-2xl shadow-xl border border-light-sage/30 p-2 z-30 min-w-[200px]">
          <button type="button" onClick={() => { galleryInputRef.current?.click(); setShowAttachmentMenu(false); }} className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl hover:bg-surface-container-low text-primary font-sans text-xs font-bold transition-colors cursor-pointer">
            <ImageIcon size={18} className="text-primary-container" />
            <span>🖼️ {lang === 'en' ? 'Attach from Gallery' : 'Aus Galerie anhängen'}</span>
          </button>
          <button type="button" onClick={() => { documentInputRef.current?.click(); setShowAttachmentMenu(false); }} className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl hover:bg-surface-container-low text-primary font-sans text-xs font-bold transition-colors cursor-pointer">
            <FileText size={18} className="text-primary-container" />
            <span>📄 {lang === 'en' ? 'Attach from Documents' : 'Aus Dokumenten anhängen'}</span>
          </button>
        </div>
      )}

      {/* Photo Preview Bar */}
      {photoPreview && (
        <div className="flex items-center gap-3 p-2 bg-surface-container-low rounded-2xl border border-light-sage/30">
          <div className="w-14 h-14 rounded-xl overflow-hidden border border-light-sage/40 flex-shrink-0">
            <img src={photoPreview.dataUrl} alt="Preview" className="w-full h-full object-cover" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-sans text-xs font-bold text-primary truncate">{photoPreview.name}</p>
            <p className="font-sans text-[11px] text-primary-container">{lang === 'en' ? 'Ready to send' : 'Bereit zum Senden'}</p>
          </div>
          <button type="button" onClick={() => setPhotoPreview(null)} className="p-1.5 rounded-full bg-white text-primary-container hover:text-primary cursor-pointer">
            <X size={16} />
          </button>
        </div>
      )}

      {/* File Preview Bar */}
      {attachedFile && (
        <div className="flex items-center gap-3 p-2.5 bg-surface-container-low rounded-2xl border border-light-sage/30">
          <div className="w-10 h-10 rounded-xl bg-surface-container flex items-center justify-center text-primary flex-shrink-0">
            <FileText size={20} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-sans text-xs font-bold text-primary truncate">{attachedFile.name}</p>
            <p className="font-sans text-[11px] text-primary-container">{attachedFile.sizeStr}</p>
          </div>
          <button type="button" onClick={() => setAttachedFile(null)} className="p-1.5 rounded-full bg-white text-primary-container hover:text-primary cursor-pointer">
            <X size={16} />
          </button>
        </div>
      )}

      {/* Voice Recording Live Bar */}
      {isRecording && (
        <div className="flex items-center justify-between p-3 bg-red-50 border border-red-200 rounded-2xl animate-pulse">
          <div className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-full bg-red-600 animate-ping" />
            <div>
              <p className="font-sans text-xs font-bold text-red-700">{lang === 'en' ? 'Recording voice message...' : 'Sprachnachricht wird aufgenommen...'}</p>
              <p className="font-mono text-[11px] text-red-600/80">{formatTime(recordSeconds)}</p>
            </div>
          </div>
          <button type="button" onClick={stopRecording} className="px-3.5 py-1.5 bg-red-600 text-white rounded-xl text-xs font-bold cursor-pointer">
            {lang === 'en' ? 'Stop' : 'Stopp'}
          </button>
        </div>
      )}

      {/* Voice Recording Preview */}
      {recordedAudio && !isRecording && (
        <div className="flex items-center justify-between p-2.5 bg-surface-container-low border border-light-sage/30 rounded-2xl">
          {recordedAudio.url && (
            <audio 
              ref={audioPreviewRef} 
              src={recordedAudio.url} 
              onEnded={() => setIsPlayingRecorded(false)} 
              onLoadedMetadata={(e) => {
                const dur = e.currentTarget.duration;
                if (dur && isFinite(dur) && dur > 0) {
                  setRecordedAudio(prev => prev ? { ...prev, duration: Math.max(1, Math.round(dur)) } : null);
                }
              }}
              className="hidden" 
            />
          )}
          <div className="flex items-center gap-3">
            <button type="button" onClick={togglePlayAudioPreview} className="w-10 h-10 rounded-full bg-alert-amber-dark flex items-center justify-center text-white cursor-pointer">
              {isPlayingRecorded ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-0.5" />}
            </button>
            <div>
              <p className="font-sans text-xs font-bold text-primary">{lang === 'en' ? 'Voice Message' : 'Sprachnachricht'}</p>
              <p className="font-sans text-[11px] text-primary-container">{recordedAudio.duration}s</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setRecordedAudio(null)} className="p-2 rounded-xl bg-white text-red-500 hover:bg-red-50 cursor-pointer">
              <Trash2 size={18} />
            </button>
            <button type="button" onClick={handleSendRecordedVoice} className="w-10 h-10 rounded-full bg-primary text-white flex items-center justify-center cursor-pointer">
              <Send size={18} className="rotate-45 ml-0.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Bar */}
      {!isRecording && !recordedAudio && (
        <form onSubmit={handleSendTextOrAttachment} className="flex items-center gap-1.5 sm:gap-2 max-w-4xl mx-auto w-full px-0.5">
          <button 
            type="button" 
            onClick={openCamera} 
            title={lang === 'en' ? 'Take Photo' : 'Foto aufnehmen'}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface-container hover:bg-surface-container-high active:scale-95 flex items-center justify-center shrink-0 cursor-pointer transition-all shadow-2xs"
          >
            <Camera className="w-5 h-5 text-primary" />
          </button>

          <div className="flex-1 bg-surface-container-low border border-light-sage/40 focus-within:border-primary focus-within:bg-white rounded-2xl px-3 py-1.5 flex items-center shadow-2xs transition-all min-w-0">
            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendTextOrAttachment();
                }
              }}
              placeholder={placeholder || (lang === 'en' ? 'Message nurse...' : 'Nachricht schreiben...')}
              className="w-full bg-transparent font-sans text-sm text-primary placeholder-[#52796F]/70 focus:outline-none resize-none max-h-[140px] py-1"
            />
          </div>

          <button 
            type="button" 
            onClick={() => setShowAttachmentMenu(!showAttachmentMenu)} 
            title={lang === 'en' ? 'Attach file' : 'Datei anhängen'}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface-container hover:bg-surface-container-high active:scale-95 flex items-center justify-center shrink-0 cursor-pointer transition-all shadow-2xs"
          >
            <Paperclip className="w-5 h-5 text-primary" />
          </button>

          <button 
            type="button" 
            onClick={startRecording} 
            title={lang === 'en' ? 'Record Voice' : 'Sprachnachricht aufnehmen'}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface-container hover:bg-surface-container-high active:scale-95 flex items-center justify-center shrink-0 cursor-pointer text-primary transition-all shadow-2xs"
          >
            <Mic className="w-5 h-5" />
          </button>

          <button
            type="submit"
            disabled={!text.trim() && !photoPreview && !attachedFile}
            title={lang === 'en' ? 'Send' : 'Senden'}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-primary hover:bg-primary/90 active:scale-95 text-white flex items-center justify-center shrink-0 disabled:opacity-40 cursor-pointer shadow-md transition-all"
          >
            <Send className="w-5 h-5 rotate-45 ml-0.5" />
          </button>
        </form>
      )}
    </div>
  );
}
