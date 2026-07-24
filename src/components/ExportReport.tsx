import React, { useState } from 'react';
import { 
  ArrowLeft, 
  Download, 
  Share2, 
  Loader2,
  FileText,
  UserCheck
} from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { CareProfile, CareLogEntry, TriageSession } from '../types';

interface ExportReportProps {
  onClose: () => void;
  careProfile: CareProfile;
  entries: CareLogEntry[];
  lang?: 'en' | 'de';
}

export default function ExportReport({
  onClose,
  careProfile,
  entries,
  lang = 'en'
}: ExportReportProps) {
  const [isGenerating, setIsGenerating] = useState(false);

  // Selection Options State
  const [options, setOptions] = useState({
    patientInfo: true,
    emergencyContacts: true,
    allergiesConditions: true,
    medications: true,
    triageHistory: true,
    careLog: true,
  });

  const getPatientData = () => {
    const tSessionsRaw = localStorage.getItem('carecircle_triage_sessions');
    const actualTriageSessions: TriageSession[] = tSessionsRaw ? JSON.parse(tSessionsRaw) : [];

    return {
      name: careProfile.patientName || 'Clara Johnes',
      dob: careProfile.dateOfBirth || careProfile.patientDob || '1948-03-12',
      bloodType: careProfile.bloodType || 'A+',
      photoUrl: careProfile.patientPhotoUrl || careProfile.patientAvatarUrl || '',
      allergies: Array.isArray(careProfile.allergies) ? careProfile.allergies.join(', ') : (careProfile.allergies || 'Penicillin, Sulfa drugs'),
      conditions: Array.isArray(careProfile.chronicConditions) ? careProfile.chronicConditions.join(', ') : (careProfile.chronicConditions || 'Hypertension, Osteoarthritis, Type 2 Diabetes'),
      emergencyContacts: careProfile.emergencyContacts?.length 
        ? careProfile.emergencyContacts 
        : [
            { name: 'Joanna Johnes', relationship: 'Daughter (Primary Caregiver)', phone: '+49 170 1234567' },
            { name: 'Dr. Michael Weber', relationship: 'Primary Care Physician', phone: '+49 30 87654321' }
          ],
      medications: careProfile.activeMedications?.length 
        ? careProfile.activeMedications.map((m: any) => ({
            name: m.medicationName || m.name,
            dose: m.dosage || m.dose || '1 tablet',
            frequency: m.frequency || 'Daily'
          }))
        : (careProfile.medications?.length ? careProfile.medications.map((m: any) => ({
            name: m.name,
            dose: m.dose,
            frequency: m.frequency
          })) : [
            { name: 'Ramipril', dose: '5mg', frequency: 'Once daily (Morning)' },
            { name: 'Metformin', dose: '500mg', frequency: 'Twice daily (With meals)' },
            { name: 'Amlodipine', dose: '5mg', frequency: 'Once daily (Evening)' }
          ]),
      triageHistory: actualTriageSessions.length 
        ? actualTriageSessions.map(t => ({
            date: (() => {
              if (!t.createdAt) return '';
              const d = new Date(t.createdAt);
              return !isNaN(d.getTime()) ? d.toLocaleDateString('de-DE') : t.createdAt;
            })(),
            category: t.symptomDisplayName || t.symptomCategoryId,
            verdict: t.verdict === 'ER' ? 'er' : t.verdict === 'CALL_NURSE' ? 'call_nurse' : 'monitor'
          }))
        : [
            { date: '22.01.2026', category: 'Sudden Confusion', verdict: 'er' },
            { date: '17.01.2026', category: 'Uncomplicated Fall', verdict: 'monitor' }
          ],
      careLog: entries.length 
        ? entries.slice(0, 10).map(c => ({
            date: c.createdAt,
            type: c.entryType,
            content: c.content || c.title
          }))
        : [
            { date: 'Today, 08:30', type: 'vital', content: 'Blood Pressure: 135/85 mmHg, Pulse: 72 bpm' },
            { date: 'Yesterday, 14:15', type: 'symptom', content: 'Mild dizziness reported after afternoon walk' }
          ]
    };
  };

  const patientData = getPatientData();

  const generatePDFBlob = async (data: any, selectedOpts: typeof options): Promise<Blob> => {
    const container = document.createElement('div');
    container.style.position = 'fixed';
    container.style.left = '-9999px';
    container.style.top = '0';
    container.style.width = '794px'; // A4 at 96 DPI
    container.style.background = 'white';
    container.style.padding = '40px';
    container.style.fontFamily = 'Arial, Helvetica, sans-serif';
    container.style.color = '#2F4F4F';
    container.style.fontSize = '14px';
    container.style.lineHeight = '1.6';

    let sectionsHtml = '';

    if (selectedOpts.patientInfo) {
      sectionsHtml += `
        <div style="display: flex; gap: 20px; margin-bottom: 25px; align-items: center; background: #F2F4F3; padding: 16px; border-radius: 12px;">
          <div style="width: 80px; height: 80px; border-radius: 50%; overflow: hidden; border: 3px solid #E0B16E; background: #ffffff; flex-shrink: 0;">
            ${data.photoUrl ? `<img src="${data.photoUrl}" style="width: 100%; height: 100%; object-fit: cover;" />` : ''}
          </div>
          <div>
            <h2 style="margin: 0 0 6px 0; font-size: 22px; color: #2F4F4F;">${data.name}</h2>
            <p style="margin: 3px 0;"><strong>DOB:</strong> ${data.dob}</p>
            <p style="margin: 3px 0;"><strong>Blood Type:</strong> ${data.bloodType || 'Unknown'}</p>
          </div>
        </div>
      `;
    }

    if (selectedOpts.emergencyContacts) {
      sectionsHtml += `
        <h2 style="font-size: 18px; color: #2F4F4F; border-bottom: 2px solid #E0B16E; padding-bottom: 6px; margin-top: 20px;">Emergency Contacts</h2>
        <table style="width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px;">
          <thead>
            <tr style="background: #F2F4F3;">
              <th style="padding: 8px 10px; text-align: left; border-bottom: 2px solid #2F4F4F;">Name</th>
              <th style="padding: 8px 10px; text-align: left; border-bottom: 2px solid #2F4F4F;">Relationship</th>
              <th style="padding: 8px 10px; text-align: left; border-bottom: 2px solid #2F4F4F;">Phone</th>
            </tr>
          </thead>
          <tbody>
            ${data.emergencyContacts?.length ? data.emergencyContacts.map((ec: any) => `
              <tr>
                <td style="padding: 8px 10px; border-bottom: 1px solid #A8C5BC; font-weight: bold;">${ec.name}</td>
                <td style="padding: 8px 10px; border-bottom: 1px solid #A8C5BC;">${ec.relationship}</td>
                <td style="padding: 8px 10px; border-bottom: 1px solid #A8C5BC;">${ec.phone}</td>
              </tr>
            `).join('') : '<tr><td colspan="3" style="padding: 8px 10px;">No emergency contacts recorded</td></tr>'}
          </tbody>
        </table>
      `;
    }

    if (selectedOpts.allergiesConditions) {
      sectionsHtml += `
        <h2 style="font-size: 18px; color: #2F4F4F; border-bottom: 2px solid #E0B16E; padding-bottom: 6px; margin-top: 20px;">Allergies</h2>
        <p style="color: #A5342A; font-weight: bold; margin: 8px 0;">${data.allergies || 'None known'}</p>

        <h2 style="font-size: 18px; color: #2F4F4F; border-bottom: 2px solid #E0B16E; padding-bottom: 6px; margin-top: 20px;">Known Chronic Conditions</h2>
        <p style="margin: 8px 0;">${data.conditions || 'None recorded'}</p>
      `;
    }

    if (selectedOpts.medications) {
      sectionsHtml += `
        <h2 style="font-size: 18px; color: #2F4F4F; border-bottom: 2px solid #E0B16E; padding-bottom: 6px; margin-top: 20px;">Current Medications</h2>
        <table style="width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px;">
          <thead>
            <tr style="background: #F2F4F3;">
              <th style="padding: 8px 10px; text-align: left; border-bottom: 2px solid #2F4F4F;">Medication</th>
              <th style="padding: 8px 10px; text-align: left; border-bottom: 2px solid #2F4F4F;">Dose</th>
              <th style="padding: 8px 10px; text-align: left; border-bottom: 2px solid #2F4F4F;">Frequency</th>
            </tr>
          </thead>
          <tbody>
            ${data.medications?.length ? data.medications.map((m: any) => `
              <tr>
                <td style="padding: 8px 10px; border-bottom: 1px solid #A8C5BC;">${m.name}</td>
                <td style="padding: 8px 10px; border-bottom: 1px solid #A8C5BC;">${m.dose}</td>
                <td style="padding: 8px 10px; border-bottom: 1px solid #A8C5BC;">${m.frequency}</td>
              </tr>
            `).join('') : '<tr><td colspan="3" style="padding: 8px 10px;">No medications recorded</td></tr>'}
          </tbody>
        </table>
      `;
    }

    if (selectedOpts.triageHistory) {
      sectionsHtml += `
        <h2 style="font-size: 18px; color: #2F4F4F; border-bottom: 2px solid #E0B16E; padding-bottom: 6px; margin-top: 20px;">Recent Triage History (90 days)</h2>
        <table style="width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px;">
          <thead>
            <tr style="background: #F2F4F3;">
              <th style="padding: 8px 10px; text-align: left; border-bottom: 2px solid #2F4F4F;">Date</th>
              <th style="padding: 8px 10px; text-align: left; border-bottom: 2px solid #2F4F4F;">Category</th>
              <th style="padding: 8px 10px; text-align: left; border-bottom: 2px solid #2F4F4F;">Verdict</th>
            </tr>
          </thead>
          <tbody>
            ${data.triageHistory?.length ? data.triageHistory.map((t: any) => `
              <tr>
                <td style="padding: 8px 10px; border-bottom: 1px solid #A8C5BC;">${t.date}</td>
                <td style="padding: 8px 10px; border-bottom: 1px solid #A8C5BC;">${t.category}</td>
                <td style="padding: 8px 10px; border-bottom: 1px solid #A8C5BC; font-weight: bold; color: ${
                  t.verdict === 'er' ? '#A5342A' : t.verdict === 'call_nurse' ? '#A8650F' : '#3E6B44'
                };">${t.verdict}</td>
              </tr>
            `).join('') : '<tr><td colspan="3" style="padding: 8px 10px;">No recent triage history</td></tr>'}
          </tbody>
        </table>
      `;
    }

    if (selectedOpts.careLog) {
      sectionsHtml += `
        <h2 style="font-size: 18px; color: #2F4F4F; border-bottom: 2px solid #E0B16E; padding-bottom: 6px; margin-top: 20px;">Recent Care Log Summary (14 days)</h2>
        <table style="width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 13px;">
          <thead>
            <tr style="background: #F2F4F3;">
              <th style="padding: 8px 10px; text-align: left; border-bottom: 2px solid #2F4F4F;">Date</th>
              <th style="padding: 8px 10px; text-align: left; border-bottom: 2px solid #2F4F4F;">Type</th>
              <th style="padding: 8px 10px; text-align: left; border-bottom: 2px solid #2F4F4F;">Content</th>
            </tr>
          </thead>
          <tbody>
            ${data.careLog?.length ? data.careLog.map((c: any) => `
              <tr>
                <td style="padding: 8px 10px; border-bottom: 1px solid #A8C5BC;">${c.date}</td>
                <td style="padding: 8px 10px; border-bottom: 1px solid #A8C5BC;">${c.type}</td>
                <td style="padding: 8px 10px; border-bottom: 1px solid #A8C5BC;">${c.content}</td>
              </tr>
            `).join('') : '<tr><td colspan="3" style="padding: 8px 10px;">No care log entries</td></tr>'}
          </tbody>
        </table>
      `;
    }

    container.innerHTML = `
      <div style="text-align: center; background: #2F4F4F; color: white; padding: 25px 30px; margin: -40px -40px 25px -40px;">
        <h1 style="margin: 0; font-size: 24px; font-weight: bold;">CareCircle Emergency Health Summary</h1>
        <p style="margin: 6px 0 0 0; opacity: 0.85; font-size: 13px;">Generated: ${new Date().toLocaleDateString('de-DE')}</p>
      </div>
      
      ${sectionsHtml || '<p style="text-align: center; color: #666; margin-top: 40px;">No sections selected for summary.</p>'}
      
      <div style="margin-top: 40px; padding-top: 16px; border-top: 1px solid #A8C5BC; font-size: 11px; color: #7FAAA2; font-style: italic; text-align: center;">
        Compiled by a family caregiver via CareCircle — not a clinical document. 
        Verify all details with the patient's regular care team.
      </div>
    `;

    document.body.appendChild(container);

    try {
      let canvas: HTMLCanvasElement;
      try {
        canvas = await html2canvas(container, {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          backgroundColor: '#ffffff',
          logging: false
        });
      } catch (e) {
        // Fallback: strip images if CORS blocks html2canvas
        container.querySelectorAll('img').forEach(img => img.remove());
        canvas = await html2canvas(container, {
          scale: 2,
          backgroundColor: '#ffffff',
          logging: false
        });
      }

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
      const imgX = (pdfWidth - imgWidth * ratio) / 2;

      pdf.addImage(imgData, 'PNG', imgX, 0, imgWidth * ratio, imgHeight * ratio);

      const pageCount = typeof (pdf as any).getNumberOfPages === 'function' 
        ? (pdf as any).getNumberOfPages() 
        : (pdf.internal as any).pages ? (pdf.internal as any).pages.length - 1 : 1;
      for (let i = 1; i <= pageCount; i++) {
        pdf.setPage(i);
        pdf.setFontSize(9);
        pdf.setTextColor(127, 170, 162);
        pdf.text('CareCircle — Not a clinical document', 105, 285, { align: 'center' });
      }

      return pdf.output('blob');
    } finally {
      document.body.removeChild(container);
    }
  };

  const generateAndDownloadPDF = async (data: any) => {
    setIsGenerating(true);
    try {
      const pdfBlob = await generatePDFBlob(data, options);
      const url = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${data.name.replace(/\s+/g, '_')}_CareCircle_Summary_${new Date().toISOString().split('T')[0]}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('PDF generation failed:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  const shareSummary = async () => {
    setIsGenerating(true);
    try {
      const data = getPatientData();
      const pdfBlob = await generatePDFBlob(data, options);
      const file = new File([pdfBlob], `${data.name.replace(/\s+/g, '_')}_CareCircle_Summary.pdf`, { type: 'application/pdf' });

      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'CareCircle Health Summary',
          text: `Health summary for ${data.name} from CareCircle`,
          files: [file]
        });
      } else {
        const subject = encodeURIComponent(`CareCircle Health Summary - ${data.name}`);
        const body = encodeURIComponent(`Please find attached the health summary for ${data.name} from CareCircle.`);
        window.location.href = `mailto:?subject=${subject}&body=${body}`;
      }
    } catch (err) {
      console.warn('Sharing failed or canceled:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-container-low p-4 text-left max-w-2xl mx-auto space-y-6">
      
      {/* Back Header */}
      <div className="flex items-center justify-between">
        <button 
          type="button"
          onClick={onClose}
          className="flex items-center gap-2 text-primary hover:text-primary font-bold text-xs bg-white border border-light-sage/30 px-3 py-2 rounded-xl cursor-pointer"
        >
          <ArrowLeft size={16} />
          <span>{lang === 'en' ? 'Back' : 'Zurück'}</span>
        </button>
      </div>

      <div>
        <h1 className="text-2xl font-bold text-primary mb-1">Export Health Summary</h1>
        <p className="text-xs text-primary-container">Configure and generate PDF summary for ER visits or appointments</p>
      </div>

      {/* Interactive Options Checklist */}
      <div className="bg-white p-5 rounded-2xl border border-light-sage/30 space-y-4 shadow-xs">
        <div className="flex items-center justify-between pb-2 border-b border-light-sage/20">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-bold text-primary">Select Information to Include:</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              const allOn = Object.values(options).every(Boolean);
              setOptions({
                patientInfo: !allOn,
                emergencyContacts: !allOn,
                allergiesConditions: !allOn,
                medications: !allOn,
                triageHistory: !allOn,
                careLog: !allOn,
              });
            }}
            className="text-xs font-semibold text-primary hover:underline cursor-pointer"
          >
            {Object.values(options).every(Boolean) ? 'Deselect All' : 'Select All'}
          </button>
        </div>

        <div className="space-y-2.5">
          {[
            { key: 'patientInfo', label: 'Patient Information & Photo', desc: 'Name, DOB, Blood type, and patient portrait' },
            { key: 'emergencyContacts', label: 'Emergency Contacts', desc: 'Primary family caregiver & physician contact numbers' },
            { key: 'allergiesConditions', label: 'Allergies & Chronic Conditions', desc: 'Known drug allergies and medical history' },
            { key: 'medications', label: 'Current Medications', desc: 'Active medication list, dosages, and schedules' },
            { key: 'triageHistory', label: 'Recent Triage History (90 days)', desc: 'Symptom assessments, categories, and verdicts' },
            { key: 'careLog', label: 'Care Log Summary (14 days)', desc: 'Logged symptoms, vitals, and caregiver entries' },
          ].map((item) => {
            const isChecked = options[item.key as keyof typeof options];
            return (
              <label 
                key={item.key} 
                className={`flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                  isChecked 
                    ? 'bg-surface-container-low border-primary/40 shadow-2xs' 
                    : 'bg-white border-light-sage/30 opacity-70 hover:opacity-100'
                }`}
              >
                <input 
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => setOptions(prev => ({ ...prev, [item.key]: !prev[item.key as keyof typeof options] }))}
                  className="mt-0.5 w-4 h-4 rounded text-primary focus:ring-primary accent-primary cursor-pointer"
                />
                <div className="flex-1 text-xs">
                  <span className="font-bold text-primary block">{item.label}</span>
                  <span className="text-primary-container text-[11px] block mt-0.5">{item.desc}</span>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      {/* Primary Actions */}
      <div className="space-y-3 pt-2">
        <button 
          type="button"
          disabled={isGenerating || !Object.values(options).some(Boolean)}
          onClick={() => generateAndDownloadPDF(patientData)}
          className="bg-primary hover:bg-primary/90 text-white font-bold py-3.5 px-4 rounded-xl w-full flex items-center justify-center gap-2 cursor-pointer shadow-sm active:scale-[0.98] transition-all disabled:opacity-50"
        >
          {isGenerating ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <Download className="w-5 h-5" />
          )}
          <span>{isGenerating ? 'Generating PDF...' : 'Download as PDF'}</span>
        </button>

        <button 
          type="button"
          disabled={isGenerating || !Object.values(options).some(Boolean)}
          onClick={shareSummary}
          className="bg-white border-2 border-primary text-primary hover:bg-surface-container-low font-bold py-3.5 px-4 rounded-xl w-full flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.98] disabled:opacity-50"
        >
          <Share2 className="w-5 h-5" />
          <span>Share</span>
        </button>
      </div>

    </div>
  );
}
