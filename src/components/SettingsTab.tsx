import React, { useState } from 'react';
import { 
  Bell, 
  Languages, 
  LogOut, 
  ShieldCheck, 
  Smartphone, 
  Info,
  Check
} from 'lucide-react';
import { translations } from '../lib/constants';

interface SettingsTabProps {
  lang: 'en' | 'de';
  setLang: (lang: 'en' | 'de') => void;
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  onLogout: () => void;
}

export default function SettingsTab({
  lang,
  setLang,
  theme,
  setTheme,
  onLogout
}: SettingsTabProps) {
  const [pushEnabled, setPushEnabled] = useState(true);
  const [successMsg, setSuccessMsg] = useState('');

  const t = translations[lang];

  const triggerToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 2500);
  };

  return (
    <div className="space-y-6 pb-28 animate-fade-in text-left">
      {/* Header */}
      <div>
        <h2 className="font-sans text-2xl font-extrabold text-primary">{t.settingsTitle}</h2>
        <p className="font-sans text-xs text-on-surface-variant">Customize your CareCircle application</p>
      </div>

      {successMsg && (
        <div className="bg-monitor-moss/10 border border-monitor-moss/20 text-monitor-moss p-3 rounded-xl text-xs font-semibold text-center animate-pulse flex items-center justify-center gap-1.5">
          <Check size={14} />
          {successMsg}
        </div>
      )}

      {/* Settings Options Card */}
      <div className="bg-surface-container-low rounded-3xl border border-outline-variant/20 shadow-xs divide-y divide-outline-variant/15 overflow-hidden">
        
        {/* Push Notifications Toggle */}
        <div className="p-4 flex items-center justify-between hover:bg-surface-container-high/40 transition-colors">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <Bell size={18} />
            </div>
            <div>
              <h4 className="font-sans text-sm font-bold text-primary">{t.pushNotifications}</h4>
              <p className="font-sans text-[11px] text-on-surface-variant">Alerts for medicine logs and nurse reviews</p>
            </div>
          </div>
          
          <button 
            type="button"
            onClick={() => {
              setPushEnabled(!pushEnabled);
              triggerToast(lang === 'en' ? "Notifications updated" : "Benachrichtigungen aktualisiert");
            }}
            className={`w-11 h-6 rounded-full transition-colors relative focus:outline-none cursor-pointer ${
              pushEnabled ? 'bg-primary' : 'bg-outline/30'
            }`}
          >
            <span className={`absolute top-0.5 left-0.5 bg-white w-5 h-5 rounded-full shadow-md transition-transform ${
              pushEnabled ? 'translate-x-5' : 'translate-x-0'
            }`} />
          </button>
        </div>

        {/* Language Selection */}
        <div className="p-4 flex items-center justify-between hover:bg-surface-container-high/40 transition-colors">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
              <Languages size={18} />
            </div>
            <div>
              <h4 className="font-sans text-sm font-bold text-primary">{t.language}</h4>
              <p className="font-sans text-[11px] text-on-surface-variant">Switch language / Sprache wechseln</p>
            </div>
          </div>

          <div className="flex bg-surface rounded-lg p-0.5 border border-outline-variant/20">
            <button
              onClick={() => {
                setLang('en');
                triggerToast("Language set to English");
              }}
              className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                lang === 'en' ? 'bg-primary text-white' : 'text-on-surface-variant hover:text-primary'
              }`}
            >
              {t.english}
            </button>
            <button
              onClick={() => {
                setLang('de');
                triggerToast("Sprache auf Deutsch eingestellt");
              }}
              className={`px-3 py-1 rounded-md text-xs font-bold transition-all cursor-pointer ${
                lang === 'de' ? 'bg-primary text-white' : 'text-on-surface-variant hover:text-primary'
              }`}
            >
              {t.german}
            </button>
          </div>
        </div>

        {/* Version Info */}
        <div className="p-4 flex items-center justify-between bg-surface-container-low/30">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/5 flex items-center justify-center text-primary/50">
              <Smartphone size={18} />
            </div>
            <div>
              <h4 className="font-sans text-xs font-bold text-primary">App Version</h4>
              <p className="font-mono text-[10px] text-outline">v2.1.0 (PROD)</p>
            </div>
          </div>
          <span className="font-sans text-[10px] font-bold text-monitor-moss bg-monitor-moss/10 px-2 py-0.5 rounded-full flex items-center gap-1 border border-monitor-moss/10">
            <ShieldCheck size={10} />
            Secure
          </span>
        </div>

      </div>

      {/* Log Out Button */}
      <button
        onClick={onLogout}
        className="w-full py-3 bg-red-500/10 hover:bg-red-500/20 text-red-600 rounded-2xl font-bold font-sans text-sm flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer border border-red-500/20"
      >
        <LogOut size={16} />
        {t.logout}
      </button>

      {/* Compliance Information */}
      <div className="p-4 bg-surface-container-low rounded-2xl border border-outline-variant/10 flex gap-2.5 items-start">
        <Info size={16} className="text-primary mt-0.5 flex-shrink-0" />
        <p className="font-sans text-[11px] text-on-surface-variant italic leading-relaxed">
          {lang === 'en' 
            ? "Your settings are encrypted locally. Deleting browser cookies or signing out resets preferences to default values."
            : "Ihre Einstellungen werden lokal verschlüsselt gespeichert. Das Löschen von Browser-Cookies oder Abmelden setzt die Einstellungen auf die Standardwerte zurück."
          }
        </p>
      </div>

    </div>
  );
}
