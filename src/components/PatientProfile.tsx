import React, { useState, useRef } from 'react';
import { 
  X, 
  Camera as CameraIcon, 
  Check, 
  User, 
  Phone, 
  ShieldAlert,
  Pill,
  Activity,
  FileText,
  FileDown,
  Upload,
  Plus,
  Trash2,
  Clock
} from 'lucide-react';
import { CareProfile, MedicationReminder } from '../types';
import { CareCircleLogo } from '../lib/constants';

interface StructuredMed {
  id: string;
  name: string;
  dose: string;
  frequency: string;
  time: string;
}

interface ReportFile {
  id: string;
  name: string;
  date: string;
  type: string;
  fileUrl?: string;
  size?: string;
}

interface PatientProfileProps {
  onClose: () => void;
  profiles: CareProfile[];
  activePatientId: string;
  onSetActivePatientId: (id: string) => void;
  onAddPatientProfile: (profile: CareProfile) => void;
  onUpdateProfile: (profile: CareProfile) => void;
  onAddReminder?: (reminder: Omit<MedicationReminder, 'id' | 'familyId' | 'status'>) => void;
  lang: 'en' | 'de';
}

export default function PatientProfile({
  onClose,
  profiles,
  activePatientId,
  onSetActivePatientId,
  onAddPatientProfile,
  onUpdateProfile,
  lang
}: PatientProfileProps) {
  const careProfile = profiles.find(p => p.patientId === activePatientId) || profiles[0] || {
    familyId: 'johnes_family',
    patientId: 'patient_1',
    patientName: 'Clara Johnes',
    patientAge: 78,
    patientAvatarUrl: '/default-avatar.svg',
    chronicConditions: ['Hypertension', 'Mild Osteoarthritis'],
    allergies: ['Penicillin'],
    medications: [
      { name: 'Amlodipine', dose: '5mg', frequency: 'Morning' },
      { name: 'Ramipril', dose: '2.5mg', frequency: 'Morning' }
    ]
  };

  // Form Fields State (All collected during signup)
  const [photoUrl, setPhotoUrl] = useState<string>(
    careProfile.patientPhotoUrl || careProfile.patientAvatarUrl || '/default-avatar.svg'
  );
  const [fullName, setFullName] = useState<string>(careProfile.patientName || '');
  const [dob, setDob] = useState<string>(careProfile.dateOfBirth || careProfile.patientDob || '1948-03-14');
  const [gender, setGender] = useState<string>((careProfile as any).gender || 'female');
  const [bloodType, setBloodType] = useState<string>(careProfile.bloodType || 'A+');
  const [weight, setWeight] = useState<string>((careProfile as any).weight || '68');
  
  const [allergiesText, setAllergiesText] = useState<string>(
    Array.isArray(careProfile.allergies) ? careProfile.allergies.join(', ') : 'Penicillin'
  );
  const [chronicConditionsText, setChronicConditionsText] = useState<string>(
    Array.isArray(careProfile.chronicConditions) ? careProfile.chronicConditions.join('\n') : 'Hypertension\nMild Osteoarthritis'
  );

  // Structured Medications State (Name, Dosage, Schedule/Time)
  const initialMeds: StructuredMed[] = careProfile.medications && careProfile.medications.length > 0
    ? careProfile.medications.map((m, idx) => ({
        id: `med_${idx}_${Date.now()}`,
        name: m.name || '',
        dose: m.dose || '',
        frequency: m.frequency || 'Daily',
        time: (m as any).time || m.frequency || '08:00 AM'
      }))
    : [
        { id: 'med_1', name: 'Amlodipine', dose: '5mg', frequency: 'Morning', time: '08:00 AM' },
        { id: 'med_2', name: 'Ramipril', dose: '2.5mg', frequency: 'Morning', time: '08:00 AM' }
      ];

  const [medList, setMedList] = useState<StructuredMed[]>(initialMeds);

  // Lab Reports / Medical Files State
  const initialReports: ReportFile[] = careProfile.medicalFiles || [
    { id: 'f_1', name: 'Brain_MRI_Scan_Neurologist.pdf', date: '2026-01-14', type: 'Lab Report', size: '2.4 MB' },
    { id: 'f_2', name: 'Thyroid_Blood_Panel_Results.pdf', date: '2026-05-05', type: 'Lab Report', size: '1.1 MB' }
  ];

  const [reportsList, setReportsList] = useState<ReportFile[]>(initialReports);
  const reportFileInputRef = useRef<HTMLInputElement | null>(null);

  // Emergency Contact State
  const initialEmergency = careProfile.emergencyContacts?.[0] || {
    name: 'Joanna Johnes',
    relationship: 'Daughter / Primary Caregiver',
    phone: '+49 170 1234567'
  };
  const [emergencyName, setEmergencyName] = useState<string>(initialEmergency.name);
  const [emergencyRelationship, setEmergencyRelationship] = useState<string>(initialEmergency.relationship);
  const [emergencyPhone, setEmergencyPhone] = useState<string>(initialEmergency.phone);

  const [toastMsg, setToastMsg] = useState('');

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2500);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target?.result as string;
        setPhotoUrl(dataUrl);
        triggerToast('Patient photo updated!');

        const formData = new FormData();
        formData.append('photo', file);
        fetch('/api/patient/photo', { method: 'POST', body: formData }).catch(err => console.error(err));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleReportUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const dataUrl = event.target?.result as string;
        const newReport: ReportFile = {
          id: `report_${Date.now()}`,
          name: file.name,
          date: new Date().toISOString().split('T')[0],
          type: 'Lab Report',
          fileUrl: dataUrl,
          size: `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        };
        const updated = [newReport, ...reportsList];
        setReportsList(updated);
        triggerToast('Lab report uploaded to patient reports!');

        // Immediately sync uploaded file to parent profile and nurse portal
        const updatedProfile: CareProfile = {
          ...careProfile,
          patientName: fullName,
          patientAvatarUrl: photoUrl,
          patientPhotoUrl: photoUrl,
          dateOfBirth: dob,
          patientDob: dob,
          bloodType: bloodType,
          allergies: allergiesText.split(/,|\n/).map(s => s.trim()).filter(Boolean),
          chronicConditions: chronicConditionsText.split('\n').map(s => s.trim()).filter(Boolean),
          medications: medList.filter(m => m.name.trim().length > 0).map(m => ({
            name: m.name.trim(),
            dose: m.dose.trim(),
            frequency: `${m.frequency || 'Daily'} - ${m.time || 'Scheduled'}`.trim(),
            time: m.time.trim()
          })),
          medicalFiles: updated,
          emergencyContacts: [{ name: emergencyName, relationship: emergencyRelationship, phone: emergencyPhone }],
          ...( { gender, weight } as any )
        };

        onUpdateProfile(updatedProfile);

        // Put to API endpoint
        fetch('/api/patient', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            familyId: careProfile.familyId,
            name: fullName,
            dob,
            gender,
            bloodType,
            weight,
            reports: updated,
            medicalFiles: updated,
            photoUrl
          })
        }).catch(err => console.warn('PUT /api/patient sync failed:', err));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleAddMedicationRow = () => {
    setMedList(prev => [
      ...prev,
      { id: `med_${Date.now()}`, name: '', dose: '', frequency: 'Daily', time: '08:00 AM' }
    ]);
  };

  const handleRemoveMedicationRow = (id: string) => {
    setMedList(prev => prev.filter(m => m.id !== id));
  };

  const handleUpdateMedField = (id: string, field: keyof StructuredMed, val: string) => {
    setMedList(prev => prev.map(m => m.id === id ? { ...m, [field]: val } : m));
  };

  const handleDownloadReport = (report: ReportFile) => {
    if (report.fileUrl) {
      const a = document.createElement('a');
      a.href = report.fileUrl;
      a.download = report.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else {
      // Create a dummy text download for initial demo report files
      const blob = new Blob([`Report Document: ${report.name}\nDate: ${report.date}\nType: ${report.type}\nPatient: ${fullName}`], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = report.name.endsWith('.pdf') ? report.name.replace('.pdf', '.txt') : report.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
    triggerToast(`Downloading ${report.name}...`);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();

    const parsedAllergies = allergiesText
      .split(/,|\n/)
      .map(s => s.trim())
      .filter(Boolean);

    const parsedConditions = chronicConditionsText
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean);

    const formattedMeds = medList
      .filter(m => m.name.trim().length > 0)
      .map(m => ({
        name: m.name.trim(),
        dose: m.dose.trim(),
        frequency: `${m.frequency || 'Daily'} - ${m.time || 'Scheduled'}`.trim(),
        time: m.time.trim()
      }));

    const updatedProfile: CareProfile = {
      ...careProfile,
      patientName: fullName,
      patientAvatarUrl: photoUrl,
      patientPhotoUrl: photoUrl,
      dateOfBirth: dob,
      patientDob: dob,
      bloodType: bloodType,
      allergies: parsedAllergies,
      chronicConditions: parsedConditions,
      medications: formattedMeds,
      medicalFiles: reportsList,
      emergencyContacts: [{ name: emergencyName, relationship: emergencyRelationship, phone: emergencyPhone }],
      ...( { gender, weight } as any )
    };

    try {
      await fetch('/api/patient', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: fullName,
          dob,
          gender,
          bloodType,
          weight,
          allergies: parsedAllergies,
          conditions: parsedConditions,
          medications: formattedMeds,
          reports: reportsList,
          photoUrl
        })
      });
    } catch (err) {
      console.warn('PUT /api/patient sync failed:', err);
    }

    onUpdateProfile(updatedProfile);
    triggerToast(lang === 'en' ? 'Patient Profile & Reports Saved!' : 'Patientenprofil & Berichte gespeichert!');
  };

  return (
    <div className="fixed inset-0 bg-black/55 backdrop-blur-xs z-50 flex justify-end animate-fade-in text-left">
      <div className="bg-surface-container-low w-full max-w-lg h-full flex flex-col shadow-2xl relative overflow-hidden font-sans">
        
        {/* Header */}
        <header className="px-6 py-4 border-b border-outline-variant/15 flex justify-between items-center bg-white">
          <div className="flex items-center gap-2">
            <CareCircleLogo className="w-7 h-7 text-primary" />
            <div>
              <h3 className="font-sans text-base font-bold text-primary">Patient Profile</h3>
              <p className="font-sans text-[11px] text-primary-container">{fullName}</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-surface-container hover:bg-surface-container-high transition-colors flex items-center justify-center text-primary cursor-pointer active:scale-90"
          >
            <X size={18} />
          </button>
        </header>

        {/* Success Toast */}
        {toastMsg && (
          <div className="mx-6 mt-3 p-2.5 bg-monitor-moss/10 border border-monitor-moss/30 text-monitor-moss rounded-xl text-xs font-semibold text-center flex items-center justify-center gap-2 animate-bounce">
            <Check size={14} />
            {toastMsg}
          </div>
        )}

        {/* Scrollable Form Body */}
        <form onSubmit={handleSaveProfile} className="flex-1 overflow-y-auto p-6 space-y-5">
          
          {/* Section: Patient Photo Upload */}
          <div className="flex flex-col items-center mb-6">
            <div className="relative">
              <div className="w-24 h-24 rounded-full overflow-hidden bg-cc-light-sage border-4 border-white shadow-lg flex items-center justify-center">
                <img 
                  id="patient-preview"
                  src={photoUrl || '/default-avatar.svg'} 
                  alt={fullName}
                  className="w-full h-full object-cover" 
                />
              </div>
              <label className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-cc-deep-teal flex items-center justify-center cursor-pointer shadow-md hover:bg-primary/90 transition-all">
                <CameraIcon className="w-4 h-4 text-white" />
                <input 
                  type="file" 
                  accept="image/*" 
                  capture="environment" 
                  className="hidden" 
                  onChange={handlePhotoUpload} 
                />
              </label>
            </div>
            <p className="cc-caption text-cc-medium-teal mt-2 font-medium">Patient photo</p>
          </div>

          {/* Card 1: Basic Demographics */}
          <div className="bg-white p-4 rounded-[16px] border border-outline-variant/15 shadow-xs space-y-3">
            <h4 className="font-sans text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
              <User size={14} className="text-primary-container" />
              Basic Demographics
            </h4>

            {/* Full Name */}
            <div className="space-y-1">
              <label className="font-sans text-xs font-semibold text-primary-container block">Patient Full Name</label>
              <input 
                type="text" 
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="cc-input"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Date of Birth */}
              <div className="space-y-1">
                <label className="font-sans text-xs font-semibold text-primary-container block">Date of Birth</label>
                <input 
                  type="date" 
                  required
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="cc-input"
                />
              </div>

              {/* Gender */}
              <div className="space-y-1">
                <label className="font-sans text-xs font-semibold text-primary-container block">Gender</label>
                <select 
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="cc-input"
                >
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Blood Type */}
              <div className="space-y-1">
                <label className="font-sans text-xs font-semibold text-primary-container block">Blood Type</label>
                <select 
                  value={bloodType}
                  onChange={(e) => setBloodType(e.target.value)}
                  className="cc-input"
                >
                  <option value="A+">A+</option>
                  <option value="A-">A-</option>
                  <option value="B+">B+</option>
                  <option value="B-">B-</option>
                  <option value="AB+">AB+</option>
                  <option value="AB-">AB-</option>
                  <option value="O+">O+</option>
                  <option value="O-">O-</option>
                  <option value="unknown">Unknown</option>
                </select>
              </div>

              {/* Weight */}
              <div className="space-y-1">
                <label className="font-sans text-xs font-semibold text-primary-container block">Weight (kg)</label>
                <input 
                  type="number" 
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  className="cc-input"
                />
              </div>
            </div>
          </div>

          {/* Card 2: Allergies */}
          <div className="bg-white p-4 rounded-[16px] border border-outline-variant/15 shadow-xs space-y-2">
            <label className="font-sans text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
              <ShieldAlert size={14} className="text-er-signal" />
              Known Allergies
            </label>
            <textarea 
              rows={3}
              value={allergiesText}
              onChange={(e) => setAllergiesText(e.target.value)}
              placeholder="e.g. Penicillin, Peanuts"
              className="cc-input resize-none"
            />
          </div>

          {/* Card 3: Chronic Diseases / Conditions */}
          <div className="bg-white p-4 rounded-[16px] border border-outline-variant/15 shadow-xs space-y-2">
            <label className="font-sans text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
              <Activity size={14} className="text-primary-container" />
              Chronic Diseases / Conditions
            </label>
            <textarea 
              rows={3}
              value={chronicConditionsText}
              onChange={(e) => setChronicConditionsText(e.target.value)}
              placeholder="e.g. Diabetes, Hypertension, Dementia"
              className="cc-input resize-none"
            />
          </div>

          {/* Card 4: Current Medications with Dosage and Schedule Time */}
          <div className="bg-white p-4 rounded-[16px] border border-outline-variant/15 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-sans text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                <Pill size={15} className="text-secondary" />
                Current Medications ({medList.length})
              </label>
              <button
                type="button"
                onClick={handleAddMedicationRow}
                className="text-xs font-bold text-primary bg-secondary/30 hover:bg-secondary/50 px-2.5 py-1 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Plus size={14} />
                <span>Add Medication</span>
              </button>
            </div>

            {medList.length === 0 ? (
              <p className="text-xs text-primary-container italic">No medications recorded. Click "Add Medication" above.</p>
            ) : (
              <div className="space-y-3">
                {medList.map((med) => (
                  <div key={med.id} className="p-3 bg-surface-container-low border border-slate-200/80 rounded-xl space-y-2 relative">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex-1">
                        <label className="text-[10px] font-bold text-primary-container uppercase block">Medication Name</label>
                        <input
                          type="text"
                          required
                          placeholder="e.g., Donepezil"
                          value={med.name}
                          onChange={(e) => handleUpdateMedField(med.id, 'name', e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-primary font-bold focus:outline-none focus:border-primary"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveMedicationRow(med.id)}
                        className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer transition-colors mt-3"
                        title="Delete Medication"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] font-bold text-primary-container uppercase block">Dosage</label>
                        <input
                          type="text"
                          placeholder="e.g., 5mg"
                          value={med.dose}
                          onChange={(e) => handleUpdateMedField(med.id, 'dose', e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-primary focus:outline-none focus:border-primary"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-primary-container uppercase block flex items-center gap-1">
                          <Clock size={10} /> Time / Schedule
                        </label>
                        <input
                          type="text"
                          placeholder="e.g., 08:00 AM (Morning)"
                          value={med.time}
                          onChange={(e) => handleUpdateMedField(med.id, 'time', e.target.value)}
                          className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-primary focus:outline-none focus:border-primary"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Card 5: Reports (Lab Reports & Medical Files) */}
          <div className="bg-white p-4 rounded-[16px] border border-outline-variant/15 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-sans text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
                  <FileText size={15} className="text-primary-container" />
                  Reports & Medical Documents
                </h4>
                <p className="text-[11px] text-primary-container">Lab reports, clinical letters, and test files accessible to your nurse</p>
              </div>
            </div>

            {/* Upload Button */}
            <div>
              <input 
                type="file" 
                ref={reportFileInputRef}
                accept=".pdf,.png,.jpg,.jpeg,.doc,.docx" 
                className="hidden" 
                onChange={handleReportUpload}
              />
              <button
                type="button"
                onClick={() => reportFileInputRef.current?.click()}
                className="w-full py-2.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-primary font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-2xs"
              >
                <Upload size={15} className="text-primary" />
                <span>Upload Lab Report / Medical File</span>
              </button>
            </div>

            {/* List of Reports */}
            {reportsList.length === 0 ? (
              <p className="text-xs text-primary-container italic text-center py-2">No reports uploaded yet.</p>
            ) : (
              <div className="space-y-2 pt-1">
                {reportsList.map((rep) => (
                  <div key={rep.id} className="flex items-center justify-between p-3 bg-surface-container-low border border-slate-200/80 rounded-xl hover:border-slate-300 transition-colors">
                    <div className="flex items-center gap-3 min-w-0 pr-2">
                      <div className="w-9 h-9 rounded-lg bg-primary text-secondary flex items-center justify-center flex-shrink-0 font-bold">
                        <FileText size={18} />
                      </div>
                      <div className="min-w-0">
                        <p className="font-sans text-xs font-bold text-primary truncate">{rep.name}</p>
                        <p className="text-[10px] text-primary-container font-medium">
                          {rep.date} · <span className="bg-secondary/20 text-primary px-1.5 py-0.5 rounded text-[9px] font-bold">{rep.type}</span> {rep.size ? `· ${rep.size}` : ''}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDownloadReport(rep)}
                      className="p-2 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl text-primary flex items-center gap-1 cursor-pointer transition-all active:scale-95 flex-shrink-0 shadow-2xs"
                      title="Download Report"
                    >
                      <FileDown size={16} className="text-primary" />
                      <span className="text-[11px] font-bold hidden sm:inline">Download</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Card 5: Emergency Contact */}
          <div className="bg-white p-4 rounded-[16px] border border-outline-variant/15 shadow-xs space-y-3">
            <h4 className="font-sans text-xs font-bold text-primary uppercase tracking-wider flex items-center gap-1.5">
              <Phone size={14} className="text-monitor-moss" />
              Emergency Contact
            </h4>

            <div className="space-y-1">
              <label className="font-sans text-xs font-semibold text-primary-container block">Contact Name</label>
              <input 
                type="text" 
                value={emergencyName}
                onChange={(e) => setEmergencyName(e.target.value)}
                className="cc-input"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-sans text-xs font-semibold text-primary-container block">Relationship</label>
                <input 
                  type="text" 
                  value={emergencyRelationship}
                  onChange={(e) => setEmergencyRelationship(e.target.value)}
                  className="cc-input"
                />
              </div>

              <div className="space-y-1">
                <label className="font-sans text-xs font-semibold text-primary-container block">Phone Number</label>
                <input 
                  type="tel" 
                  value={emergencyPhone}
                  onChange={(e) => setEmergencyPhone(e.target.value)}
                  className="cc-input"
                />
              </div>
            </div>
          </div>

          {/* Save Button */}
          <button
            type="submit"
            className="cc-btn-primary w-full h-[56px] min-h-[56px] mt-4"
          >
            <span>Save Patient Details</span>
          </button>

        </form>

        {/* Regulatory footer */}
        <footer className="p-3 bg-white border-t border-outline-variant/10 text-center">
          <p className="font-sans text-[9px] text-primary-container italic">
            GDPR Art. 9 Secured Health Record • Encrypted within CareCircle
          </p>
        </footer>

      </div>
    </div>
  );
}
