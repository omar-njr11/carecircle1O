import React, { useEffect, useRef, useState } from 'react';
import { Camera, X, RefreshCw, Check } from 'lucide-react';

interface CameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (mediaUrl: string, caption?: string) => void;
}

export default function CameraModal({ isOpen, onClose, onCapture }: CameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [hasCamera, setHasCamera] = useState<boolean>(true);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState<string>('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setCapturedUrl(null);
      setCaption('');
      setCameraError(null);
      return;
    }

    startCamera();

    return () => {
      stopCamera();
    };
  }, [isOpen]);

  const startCamera = async () => {
    try {
      setCameraError(null);
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { facingMode: 'environment' } 
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } else {
        throw new Error('Camera not supported on this device');
      }
    } catch (err: any) {
      console.warn('Camera access failed, fallback to file input:', err);
      setHasCamera(false);
      setCameraError('Camera access unavailable. Use file upload.');
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  const handleCapture = () => {
    if (!videoRef.current) return;

    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      setCapturedUrl(dataUrl);
      stopCamera();
    }
  };

  const handleRetake = () => {
    setCapturedUrl(null);
    startCamera();
  };

  const handleConfirmSend = () => {
    if (capturedUrl) {
      onCapture(capturedUrl, caption);
      onClose();
    }
  };

  const handleFileFallback = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setCapturedUrl(event.target.result as string);
        }
      };
      reader.readAsDataURL(file);
    }
    if (e.target) {
      e.target.value = '';
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-4">
      <div className="bg-primary text-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="p-4 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-2">
            <Camera size={20} className="text-secondary" />
            <span className="font-bold text-sm">Take Photo</span>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/10 text-white/80 hover:text-white cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Viewport */}
        <div className="relative flex-1 bg-black min-h-[300px] flex items-center justify-center overflow-hidden">
          {capturedUrl ? (
            <img 
              src={capturedUrl} 
              alt="Captured" 
              className="w-full h-full object-contain max-h-[450px]"
            />
          ) : hasCamera ? (
            <video 
              ref={videoRef} 
              autoPlay 
              playsInline 
              muted 
              className="w-full h-full object-cover max-h-[450px]"
            />
          ) : (
            <div className="p-8 text-center space-y-4">
              <Camera size={48} className="mx-auto text-white/40" />
              <p className="text-sm text-white/80">{cameraError || 'Camera unavailable'}</p>
              <button 
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="bg-secondary text-primary px-5 py-2.5 rounded-xl font-bold text-xs cursor-pointer hover:bg-secondary-dark"
              >
                Choose Photo File
              </button>
              <input 
                ref={fileInputRef} 
                type="file" 
                accept="image/*" 
                capture="environment"
                onChange={handleFileFallback} 
                className="hidden" 
              />
            </div>
          )}
        </div>

        {/* Caption & Controls */}
        <div className="p-4 bg-primary-container space-y-3">
          {capturedUrl && (
            <input 
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Add caption (optional)..."
              className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-2 text-xs text-white placeholder-white/50 focus:outline-none focus:border-secondary"
            />
          )}

          <div className="flex items-center justify-between gap-3">
            {!capturedUrl ? (
              hasCamera && (
                <button 
                  type="button"
                  onClick={handleCapture}
                  className="w-full py-3 bg-secondary hover:bg-secondary-dark text-primary font-bold rounded-2xl flex items-center justify-center gap-2 cursor-pointer shadow-lg active:scale-95 transition-transform"
                >
                  <Camera size={18} /> Capture Photo
                </button>
              )
            ) : (
              <>
                <button 
                  type="button"
                  onClick={handleRetake}
                  className="flex-1 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw size={14} /> Retake
                </button>
                <button 
                  type="button"
                  onClick={handleConfirmSend}
                  className="flex-1 py-2.5 bg-secondary hover:bg-secondary-dark text-primary rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-md"
                >
                  <Check size={16} /> Send Photo
                </button>
              </>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
