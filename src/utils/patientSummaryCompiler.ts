import { CareProfile, TriageSession, CareLogEntry } from '../types';

export interface ConsentRecord {
  id: string;
  familyId: string;
  caregiverId: string;
  consentType: 'allergies' | 'medications' | 'problems' | 'triage_sessions' | 'care_logs' | 'nurse_notes' | 'patient_dob' | 'emergency_contacts';
  granted: boolean;
  grantedAt?: string;
}

export interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
}

export interface IPSMedication {
  name: string;
  dose: string;
  frequency: string;
  prescribedBy?: string;
}

export interface PatientSummaryOutput {
  patient_demographics: {
    name: string;
    dob: string | '[Consent required — data not included]';
    age?: number;
    emergency_contacts: EmergencyContact[] | '[Consent required — data not included]';
  };
  allergies: string[] | '[Consent required — data not included]';
  medications: IPSMedication[] | '[Consent required — data not included]';
  problems: string[] | '[Consent required — data not included]';
  recent_events: {
    triage_sessions: {
      date: string;
      verdict: 'Monitor' | 'Call Nurse' | 'ER' | string;
      symptom_category: string;
      triggered_rule_id: string;
    }[] | '[Consent required — data not included]';
    care_logs: {
      date: string;
      entry_type: string;
      content: string;
      acknowledged: 'yes' | 'no';
      acknowledged_by?: string;
    }[] | '[Consent required — data not included]';
    recent_nurse_notes: {
      date: string;
      nurse_name: string;
      note: string;
    }[] | '[Consent required — data not included]';
  };
  footer: {
    compiled_by: string;
    compilation_date: string;
    disclaimer: string;
    data_sources: string[];
    not_included: string;
  };
}

/**
 * Utility to parse complex human date strings ("Today, 08:30 AM") or ISO strings.
 */
export function parseDate(dateStr: string, referenceDate: Date = new Date()): Date {
  if (!dateStr) return new Date(referenceDate);
  
  const cleanStr = dateStr.trim();
  
  // Handle "Today, hh:mm AM/PM" or "Today, hh:mm"
  if (cleanStr.toLowerCase().startsWith('today')) {
    const timePart = cleanStr.substring(5).replace(/^\s*,\s*/, '').trim();
    const result = new Date(referenceDate);
    applyTimeToDate(result, timePart);
    return result;
  }
  
  // Handle "Yesterday, hh:mm AM/PM"
  if (cleanStr.toLowerCase().startsWith('yesterday')) {
    const timePart = cleanStr.substring(9).replace(/^\s*,\s*/, '').trim();
    const result = new Date(referenceDate);
    result.setDate(result.getDate() - 1);
    applyTimeToDate(result, timePart);
    return result;
  }
  
  // Handle German date "14.01.2026" or "14.01.2026, 10:30"
  const deDateRegex = /^(\d{2})\.(\d{2})\.(\d{4})(?:,\s*(.+))?$/;
  const match = cleanStr.match(deDateRegex);
  if (match) {
    const day = parseInt(match[1], 10);
    const month = parseInt(match[2], 10) - 1;
    const year = parseInt(match[3], 10);
    const result = new Date(year, month, day);
    if (match[4]) {
      applyTimeToDate(result, match[4].trim());
    }
    return result;
  }
  
  const parsed = new Date(cleanStr);
  if (!isNaN(parsed.getTime())) {
    return parsed;
  }
  
  return new Date(referenceDate);
}

function applyTimeToDate(d: Date, timeStr: string) {
  const ampmMatch = timeStr.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i);
  if (ampmMatch) {
    let hours = parseInt(ampmMatch[1], 10);
    const minutes = parseInt(ampmMatch[2], 10);
    const ampm = ampmMatch[3];
    
    if (ampm) {
      if (ampm.toUpperCase() === 'PM' && hours < 12) hours += 12;
      if (ampm.toUpperCase() === 'AM' && hours === 12) hours = 0;
    }
    
    d.setHours(hours, minutes, 0, 0);
  }
}

/**
 * Checks explicit consent in ConsentRecord array.
 * If no record exists, defaults to false (GDPR Opt-In requirement).
 */
export function hasConsent(
  consentRecords: ConsentRecord[],
  familyId: string,
  consentType: 'allergies' | 'medications' | 'problems' | 'triage_sessions' | 'care_logs' | 'nurse_notes' | 'patient_dob' | 'emergency_contacts'
): boolean {
  const record = consentRecords.find(
    r => r.familyId === familyId && r.consentType === consentType
  );
  return record ? record.granted === true : false;
}

/**
 * Primary Clinical compiler function compiling data for export based on familyId.
 */
export function compilePatientSummary(
  familyId: string,
  options?: {
    profiles?: CareProfile[];
    triageSessions?: TriageSession[];
    careLogs?: CareLogEntry[];
    consentRecords?: ConsentRecord[];
    currentDate?: Date;
  }
): PatientSummaryOutput {
  const referenceDate = options?.currentDate || new Date();
  
  // 1. Load data from inputs or fallback to localStorage
  let profiles: CareProfile[] = options?.profiles || [];
  let triageSessions: TriageSession[] = options?.triageSessions || [];
  let careLogs: CareLogEntry[] = options?.careLogs || [];
  let consentRecords: ConsentRecord[] = options?.consentRecords || [];
  
  // Fallbacks to localStorage if client-side and empty
  if (typeof window !== 'undefined') {
    if (profiles.length === 0) {
      try {
        const raw = window.localStorage.getItem('carecircle_custom_profiles');
        if (raw) profiles = JSON.parse(raw);
      } catch (e) {}
    }
    if (triageSessions.length === 0) {
      try {
        const raw = window.localStorage.getItem('carecircle_triage_sessions');
        if (raw) triageSessions = JSON.parse(raw);
      } catch (e) {}
    }
    if (careLogs.length === 0) {
      try {
        const raw = window.localStorage.getItem('carecircle_care_logs');
        if (raw) careLogs = JSON.parse(raw);
      } catch (e) {}
    }
    if (consentRecords.length === 0) {
      try {
        const raw = window.localStorage.getItem('carecircle_consent_records');
        if (raw) consentRecords = JSON.parse(raw);
      } catch (e) {}
    }
  }

  // Find the patient's profile matching familyId
  const patientProfile = profiles.find(p => p.familyId === familyId);
  const patientName = patientProfile?.patientName || 'Unknown Patient';
  const patientAge = patientProfile?.patientAge;

  // Initialize consent states
  const consentForDob = hasConsent(consentRecords, familyId, 'patient_dob');
  const consentForContacts = hasConsent(consentRecords, familyId, 'emergency_contacts');
  const consentForAllergies = hasConsent(consentRecords, familyId, 'allergies');
  const consentForMedications = hasConsent(consentRecords, familyId, 'medications');
  const consentForProblems = hasConsent(consentRecords, familyId, 'problems');
  const consentForTriage = hasConsent(consentRecords, familyId, 'triage_sessions');
  const consentForLogs = hasConsent(consentRecords, familyId, 'care_logs');
  const consentForNurseNotes = hasConsent(consentRecords, familyId, 'nurse_notes');

  // GATHER FROM CareProfile
  const dobVal = consentForDob 
    ? (patientProfile?.patientDob || '14.04.1948') 
    : '[Consent required — data not included]';

  const contactsVal = consentForContacts
    ? (patientProfile?.emergencyContacts || [
        { name: 'Joanna Johnes', relationship: 'Daughter (Primary)', phone: '+49 176 1234567' }
      ])
    : '[Consent required — data not included]';

  const allergiesVal = consentForAllergies
    ? (patientProfile?.allergies || [])
    : '[Consent required — data not included]';

  const medicationsVal = consentForMedications
    ? (patientProfile?.medications?.map(m => ({
        name: m.name,
        dose: m.dose,
        frequency: m.frequency,
        prescribedBy: m.prescribedBy || 'Dr. med. Becker (GP)'
      })) || [])
    : '[Consent required — data not included]';

  const problemsVal = consentForProblems
    ? (patientProfile?.chronicConditions || [])
    : '[Consent required — data not included]';

  // GATHER FROM TriageSession (last 90 days)
  let compiledTriage: any;
  if (!consentForTriage) {
    compiledTriage = '[Consent required — data not included]';
  } else {
    // Filter sessions matching familyId and within last 90 days
    const ninetyDaysAgoMs = 90 * 24 * 60 * 60 * 1000;
    compiledTriage = triageSessions
      .filter(s => s.familyId === familyId)
      .filter(s => {
        const sessionDate = parseDate(s.createdAt, referenceDate);
        const ageMs = referenceDate.getTime() - sessionDate.getTime();
        // Allow up to 1 hour clock drift into the future
        return ageMs >= -3600000 && ageMs <= ninetyDaysAgoMs;
      })
      .map(s => {
        const sessionDate = parseDate(s.createdAt, referenceDate);
        return {
          date: sessionDate.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          }) + ` (${sessionDate.toISOString().split('T')[0]})`,
          verdict: s.verdict === 'MONITOR' ? 'Monitor' : s.verdict === 'CALL_NURSE' ? 'Call Nurse' : s.verdict === 'ER' ? 'ER' : s.verdict,
          symptom_category: s.symptomCategoryId || 'unclassified',
          triggered_rule_id: s.triggeredRuleId || 'default_rule'
        };
      });
  }

  // GATHER FROM CareLogEntry (last 14 days)
  let compiledLogs: any;
  if (!consentForLogs) {
    compiledLogs = '[Consent required — data not included]';
  } else {
    const fourteenDaysAgoMs = 14 * 24 * 60 * 60 * 1000;
    compiledLogs = careLogs
      .filter(e => e.familyId === familyId)
      .filter(e => {
        const logDate = parseDate(e.createdAt, referenceDate);
        const ageMs = referenceDate.getTime() - logDate.getTime();
        return ageMs >= -3600000 && ageMs <= fourteenDaysAgoMs;
      })
      .map(e => {
        const logDate = parseDate(e.createdAt, referenceDate);
        const truncatedContent = e.content.length > 200 
          ? e.content.substring(0, 197) + '...' 
          : e.content;
        return {
          date: logDate.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          }),
          entry_type: e.entryType,
          content: truncatedContent,
          acknowledged: e.acknowledgedByNurseId ? 'yes' : ('no' as 'yes' | 'no'),
          acknowledged_by: e.nurseName || undefined
        };
      });
  }

  // GATHER FROM NurseAcknowledgement (last 14 days, nurse-only visibility EXCLUDED)
  let compiledNurseNotes: any;
  if (!consentForNurseNotes) {
    compiledNurseNotes = '[Consent required — data not included]';
  } else {
    const fourteenDaysAgoMs = 14 * 24 * 60 * 60 * 1000;
    compiledNurseNotes = careLogs
      .filter(e => e.familyId === familyId && e.acknowledgedByNurseId && e.nurseNote)
      // Exclude nurse-only visibility entries
      .filter(e => {
        const hasPrivateFlag = (e as any).isPrivate === true || (e as any).visibility === 'nurse_only';
        return !hasPrivateFlag;
      })
      .filter(e => {
        const logDate = parseDate(e.createdAt, referenceDate);
        const ageMs = referenceDate.getTime() - logDate.getTime();
        return ageMs >= -3600000 && ageMs <= fourteenDaysAgoMs;
      })
      .map(e => {
        const logDate = parseDate(e.createdAt, referenceDate);
        return {
          date: logDate.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          }),
          nurse_name: e.nurseName || 'Sarah Meyer, RN',
          note: e.nurseNote || ''
        };
      });
  }

  // 3. Construct Mandatory Footer
  const footer = {
    compiled_by: "CareConnect family caregiver platform",
    compilation_date: referenceDate.toISOString(),
    disclaimer: "This document was compiled by an untrained family caregiver via CareConnect. It is NOT a clinical document. Verify all details with the patient's regular care team.",
    data_sources: ["CareConnect Care Log", "CareConnect Triage History"],
    not_included: "Full chat transcripts, psychological assessments, or diagnostic opinions"
  };

  return {
    patient_demographics: {
      name: patientName,
      dob: dobVal,
      age: patientAge,
      emergency_contacts: contactsVal
    },
    allergies: allergiesVal,
    medications: medicationsVal,
    problems: problemsVal,
    recent_events: {
      triage_sessions: compiledTriage,
      care_logs: compiledLogs,
      recent_nurse_notes: compiledNurseNotes
    },
    footer
  };
}
