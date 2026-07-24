import React, { useState } from 'react';
import { 
  Users, 
  Plus, 
  Check, 
  Share2, 
  Mail, 
  Calendar, 
  Activity, 
  FileSpreadsheet, 
  Heart,
  ChevronRight,
  Info
} from 'lucide-react';
import { FamilyMember, CareProfile } from '../types';

interface FamilySharingProps {
  members: FamilyMember[];
  onInviteMember: (name: string, email: string, relationship: string) => void;
  careProfile: CareProfile;
}

export default function FamilySharing({
  members,
  onInviteMember,
  careProfile
}: FamilySharingProps) {
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRelationship, setInviteRelationship] = useState('');
  const [hasShared, setHasShared] = useState(false);

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName.trim() || !inviteEmail.trim()) return;

    onInviteMember(inviteName, inviteEmail, inviteRelationship);
    setInviteName('');
    setInviteEmail('');
    setShowInviteModal(false);
  };

  const handleShareSummary = () => {
    setHasShared(true);
    setTimeout(() => setHasShared(false), 2500);
  };

  return (
    <div className="space-y-6 pb-28 animate-fade-in">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="font-sans text-2xl font-extrabold text-primary">Family Sharing</h2>
          <p className="font-sans text-xs text-on-surface-variant">Loop in siblings to distribute the care burden</p>
        </div>
        <button 
          onClick={() => setShowInviteModal(true)}
          className="bg-primary hover:bg-primary-container text-white px-4 py-2.5 rounded-2xl font-bold font-sans text-sm flex items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer"
        >
          <Plus size={16} strokeWidth={2.5} />
          Invite
        </button>
      </div>

      {/* Circle Members Roster */}
      <section className="bg-surface-container-low p-4 rounded-3xl border border-outline-variant/30 space-y-3.5 shadow-xs">
        <h3 className="font-sans text-xs font-bold text-on-surface-variant uppercase tracking-wider px-1">
          Your Shared Care Circle ({members.length})
        </h3>
        
        <div className="space-y-2">
          {members.map((member) => (
            <div 
              key={member.id} 
              className="bg-surface-container-lowest p-3.5 rounded-2xl border border-outline-variant/15 flex items-center justify-between shadow-2xs hover:border-primary/10 transition-all text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-light-sage/20 border border-light-sage/30 flex items-center justify-center text-primary font-bold">
                  {member.name.charAt(0)}
                </div>
                <div>
                  <h4 className="font-sans text-sm font-bold text-primary">{member.name}</h4>
                  <p className="font-sans text-xs text-on-surface-variant font-medium">
                    {member.relationship} • {member.email}
                  </p>
                </div>
              </div>

              {member.status === 'active' ? (
                <span className="bg-monitor-moss/10 text-monitor-moss border border-monitor-moss/10 text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                  Active
                </span>
              ) : (
                <span className="bg-alert-amber/10 text-alert-amber-dark border border-alert-amber/10 text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider animate-pulse">
                  Invited
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Auto Weekly Summary Section */}
      <section className="bg-surface-container-lowest p-5 rounded-3xl border border-outline-variant/30 shadow-xs space-y-4 text-left">
        <div className="flex justify-between items-start gap-4">
          <div className="space-y-1">
            <span className="font-sans text-[10px] text-alert-amber-dark bg-alert-amber/10 px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider">
              Auto Generated Report
            </span>
            <h3 className="font-sans text-lg font-bold text-primary">Weekly Care Summary</h3>
            <p className="font-sans text-xs text-on-surface-variant">Week of July 14 – July 21, 2026</p>
          </div>
          <button 
            onClick={handleShareSummary}
            className="p-2.5 bg-surface rounded-full border border-outline-variant/30 text-primary hover:bg-surface-container active:scale-90 transition-all cursor-pointer shadow-2xs"
            title="Share with family"
          >
            {hasShared ? <Check className="text-monitor-moss" size={16} /> : <Share2 size={16} />}
          </button>
        </div>

        {hasShared && (
          <div className="p-2 bg-monitor-moss/10 border border-monitor-moss/20 text-monitor-moss text-xs font-semibold rounded-xl text-center">
            Link copied to clipboard! Shared successfully with David and Clara.
          </div>
        )}

        <div className="space-y-3.5 text-xs text-on-surface-variant leading-relaxed">
          {/* Summary Box */}
          <div className="p-4 bg-background rounded-2xl border border-light-sage/30 space-y-3">
            <div className="flex items-center gap-2 text-primary font-bold">
              <Heart size={14} className="text-er-signal fill-current" />
              <span>Joanna’s Relative Overview ({careProfile.patientName}, Age {careProfile.patientAge})</span>
            </div>

            <p>
              This week, you recorded <strong>4 care log entries</strong> and completed <strong>1 clinical symptom triage assessment</strong> (uncomplicated sudden disorientation). The overall health status remains <strong>STEADY</strong>.
            </p>

            <ul className="list-disc pl-5 space-y-1">
              <li>Morning routine & daily vitals consistently marked as complete.</li>
              <li>Medication logging rate: <strong>100% adherence</strong> for Donepezil (Memory).</li>
              <li>Averages: Sleep: <strong>6.5 hrs</strong>, Heart Rate: <strong>72 bpm</strong> (Stable).</li>
              <li>Assigned Nurse Sarah Meyer acknowledged 2 care log updates.</li>
            </ul>
          </div>

          <div className="p-3 bg-surface-container-low rounded-xl flex gap-2.5 items-start">
            <Info size={16} className="text-primary flex-shrink-0 mt-0.5" />
            <p className="font-sans text-[11px] italic leading-snug">
              This summary is built to save you time. Share it directly with siblings, family doctors, or insurance representatives to demonstrate active care tracking.
            </p>
          </div>
        </div>
      </section>

      {/* Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 bg-black/45 backdrop-blur-xs z-50 flex items-center justify-center p-4 animate-fade-in">
          <form onSubmit={handleInviteSubmit} className="bg-surface-container-lowest rounded-3xl p-6 max-w-sm w-full border border-outline-variant/30 shadow-lg space-y-4">
            <h3 className="font-sans text-lg font-bold text-primary flex items-center gap-2">
              <Mail className="text-primary" size={20} />
              Invite
            </h3>

            <div className="space-y-3 text-left">
              <div className="space-y-1">
                <label className="font-sans text-xs font-semibold text-on-surface-variant block">Full Name</label>
                <input 
                  type="text"
                  required
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="e.g., David Johnes"
                  className="w-full bg-surface border border-outline-variant rounded-xl px-3 py-2 font-sans text-sm text-on-surface focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-sans text-xs font-semibold text-on-surface-variant block">Email Address</label>
                <input 
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="e.g., david@carecircle.com"
                  className="w-full bg-surface border border-outline-variant rounded-xl px-3 py-2 font-sans text-sm text-on-surface focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-sans text-xs font-semibold text-on-surface-variant block">Relationship</label>
                <input 
                  type="text"
                  required
                  value={inviteRelationship}
                  onChange={(e) => setInviteRelationship(e.target.value)}
                  placeholder="e.g., Sibling, Cousin, Primary Caregiver"
                  className="w-full bg-surface border border-outline-variant rounded-xl px-3 py-2 font-sans text-sm text-on-surface focus:outline-none"
                />
              </div>
            </div>

            <div className="flex gap-2.5 pt-2">
              <button 
                type="button" 
                onClick={() => setShowInviteModal(false)}
                className="flex-1 border-2 border-outline-variant/40 text-on-surface-variant font-semibold rounded-xl py-2 font-sans text-sm hover:bg-surface active:scale-95 transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button 
                type="submit"
                className="flex-grow bg-primary hover:bg-primary-container text-white font-bold rounded-xl py-2 font-sans text-sm shadow-sm active:scale-95 transition-all cursor-pointer"
              >
                Send Invite
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
