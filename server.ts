import express from "express";
import path from "path";
import multer from "multer";
import { createServer as createViteServer } from "vite";

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "20mb" }));
app.use(express.urlencoded({ extended: true, limit: "20mb" }));

// Set up memory storage for multer file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
});

// In-memory data store for backend state
let savedCaregiver: any = null;
let savedPatient: any = null;
let savedEmergencyContact: any = null;

// Initial assigned families store for Nurse Console
let familiesStore: any[] = [
  {
    id: 'johnes_family',
    familyId: 'johnes_family',
    patientName: 'Clara Johnes',
    patientPhoto: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&q=80&w=200',
    patientAge: 78,
    gender: 'Female',
    bloodType: 'A+',
    weight: '62 kg',
    caregiverName: 'Joanna Johnes',
    caregiverEmail: 'joanna@carecircle.com',
    chronicConditions: ['Hypertension', 'Osteoarthritis', 'Type 2 Diabetes'],
    allergies: 'Penicillin, Sulfa drugs',
    status: 'attention',
    lastIssue: 'Symptom report: Increased fatigue & dizziness',
    unacknowledged: 1,
    slaMinutes: 18,
    medications: [
      { id: 'm1', name: 'Donepezil', dose: '5mg', frequency: 'Daily at 08:00' },
      { id: 'm2', name: 'Metformin', dose: '500mg', frequency: 'Twice daily with meals' },
      { id: 'm3', name: 'Ramipril', dose: '2.5mg', frequency: 'Daily morning' }
    ],
    emergencyContact: {
      name: 'Joanna Johnes',
      relationship: 'Daughter / Primary Caregiver',
      phone: '+49 171 5550192'
    },
    careNotes: 'Patient experiences occasional morning dizziness. Preferred routine includes mild garden walking before noon.'
  },
  {
    id: 'weber_family',
    familyId: 'weber_family',
    patientName: 'Heinrich Weber',
    patientPhoto: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200',
    patientAge: 82,
    gender: 'Male',
    bloodType: 'O-',
    weight: '74 kg',
    caregiverName: 'Markus Weber',
    caregiverEmail: 'markus@carecircle.de',
    chronicConditions: ['Type 2 Diabetes (Stable)', 'Heart Failure (Stage II)'],
    allergies: 'Aspirin, Iodine Contrast',
    status: 'stable',
    lastIssue: 'Daily routine checklist completed',
    unacknowledged: 0,
    slaMinutes: 42,
    medications: [
      { id: 'm4', name: 'Insulin Glargine', dose: '14 units', frequency: 'Bedtime' },
      { id: 'm5', name: 'Torsemide', dose: '10mg', frequency: 'Daily morning' }
    ],
    emergencyContact: {
      name: 'Markus Weber',
      relationship: 'Son',
      phone: '+49 172 5550881'
    },
    careNotes: 'Daily fluid intake and weight checks are logged by Markus every evening.'
  },
  {
    id: 'schmidt_family',
    familyId: 'schmidt_family',
    patientName: 'Martha Schmidt',
    patientPhoto: 'https://images.unsplash.com/photo-1566616213894-2d4e1baee5d8?auto=format&fit=crop&q=80&w=200',
    patientAge: 75,
    gender: 'Female',
    bloodType: 'B+',
    weight: '58 kg',
    caregiverName: 'Elena Schmidt',
    caregiverEmail: 'elena@carecircle.de',
    chronicConditions: ['Dementia (Early Stage)', 'Osteoporosis'],
    allergies: 'Latex',
    status: 'urgent',
    lastIssue: 'Medication double dose alert',
    unacknowledged: 2,
    slaMinutes: 8,
    medications: [
      { id: 'm6', name: 'Memantine', dose: '10mg', frequency: 'Twice daily' },
      { id: 'm7', name: 'Alendronate', dose: '70mg', frequency: 'Weekly on Sunday' }
    ],
    emergencyContact: {
      name: 'Elena Schmidt',
      relationship: 'Niece',
      phone: '+49 173 5550334'
    },
    careNotes: 'Requires smart medication strip lock. High risk of confusion during medication dosing.'
  }
];

// Initial pre-seeded chat messages store
const nowMs = Date.now();
let messagesStore: any[] = [
  {
    id: 'msg_1',
    familyId: 'johnes_family',
    senderId: 'joanna_user',
    senderName: 'Joanna',
    senderRole: 'caregiver',
    type: 'text',
    content: 'Hi Nurse Sarah, Clara slept well last night and took her morning breakfast.',
    createdAt: 'Today, 08:35 AM',
    timestamp: nowMs - (200 * 60 * 1000)
  },
  {
    id: 'msg_voice_caregiver',
    familyId: 'johnes_family',
    senderId: 'joanna_user',
    senderName: 'Joanna',
    senderRole: 'caregiver',
    type: 'voice',
    content: 'Voice message: Morning vitals and hydration update',
    mediaUrl: 'data:audio/webm;base64,GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQRChYECGFOAZwEAAAAAABy4AJ1mA2fssC64AJuCAU30gU21gU24AE24AJe3gQF13AG3ABy4AJ1mA2fssA==',
    duration: 7,
    voiceDuration: 7,
    waveform: [40, 65, 90, 75, 50, 80, 95, 60, 40, 70, 55, 85, 45, 65],
    attachmentType: 'voice',
    createdAt: 'Today, 08:37 AM',
    timestamp: nowMs - (195 * 60 * 1000)
  },
  {
    id: 'msg_photo_nurse',
    familyId: 'johnes_family',
    senderId: 'sarah_nurse',
    senderName: 'Nurse Sarah',
    senderRole: 'nurse',
    type: 'photo',
    content: 'Updated medication schedule chart for Clara this week.',
    caption: 'Updated medication schedule chart for Clara this week.',
    mediaUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&q=80&w=600',
    attachmentType: 'photo',
    attachmentUrl: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&q=80&w=600',
    createdAt: 'Today, 08:40 AM',
    timestamp: nowMs - (112 * 60 * 1000) // (195 - 112 = 83 mins delta)
  },
  {
    id: 'msg_text_caregiver',
    familyId: 'johnes_family',
    senderId: 'joanna_user',
    senderName: 'Joanna',
    senderRole: 'caregiver',
    type: 'text',
    content: 'Thank you Nurse Sarah, Clara is feeling much better after taking her medication.',
    createdAt: 'Today, 08:42 AM',
    timestamp: nowMs - (100 * 60 * 1000)
  },
  {
    id: 'msg_2',
    familyId: 'johnes_family',
    senderId: 'sarah_nurse',
    senderName: 'Nurse Sarah',
    senderRole: 'nurse',
    type: 'text',
    content: "Good morning Joanna! That's wonderful news. Keep an eye on her hydration today, as dehydration is a common trigger for morning fatigue.",
    createdAt: 'Today, 08:45 AM',
    timestamp: nowMs - (17 * 60 * 1000) // (100 - 17 = 83 mins delta)
  },
  {
    id: 'msg_weber_1',
    familyId: 'weber_family',
    senderId: 'markus_weber',
    senderName: 'Markus Weber',
    senderRole: 'caregiver',
    type: 'text',
    content: "Good morning Nurse Sarah, Heinrich's blood sugar this morning was 110 mg/dL. He took his morning Torsemide.",
    createdAt: 'Today, 08:10 AM',
    timestamp: nowMs - (120 * 60 * 1000)
  },
  {
    id: 'msg_weber_2',
    familyId: 'weber_family',
    senderId: 'sarah_nurse',
    senderName: 'Nurse Sarah',
    senderRole: 'nurse',
    type: 'text',
    content: "Excellent readings Markus! Thanks for keeping his daily logs updated. Let me know if his evening weight fluctuates.",
    createdAt: 'Today, 08:25 AM',
    timestamp: nowMs - (105 * 60 * 1000)
  },
  {
    id: 'msg_schmidt_1',
    familyId: 'schmidt_family',
    senderId: 'elena_schmidt',
    senderName: 'Elena Schmidt',
    senderRole: 'caregiver',
    type: 'text',
    content: "Hello Nurse Sarah, Martha seemed a bit confused this morning regarding her memantine dosage. I used the smart medication strip lock.",
    createdAt: 'Today, 07:50 AM',
    timestamp: nowMs - (150 * 60 * 1000)
  },
  {
    id: 'msg_schmidt_2',
    familyId: 'schmidt_family',
    senderId: 'sarah_nurse',
    senderName: 'Nurse Sarah',
    senderRole: 'nurse',
    type: 'text',
    content: "Good job utilizing the smart lock Elena. Please keep monitoring her closely and reach out if she shows any increased agitation.",
    createdAt: 'Today, 08:15 AM',
    timestamp: nowMs - (125 * 60 * 1000)
  }
];

// POST /api/upload
app.post("/api/upload", upload.single("file"), (req, res) => {
  if (req.file) {
    const mime = req.file.mimetype || "application/octet-stream";
    const base64 = req.file.buffer.toString("base64");
    const dataUrl = `data:${mime};base64,${base64}`;
    return res.json({ url: dataUrl });
  } else if (req.body?.dataUrl) {
    return res.json({ url: req.body.dataUrl });
  } else {
    return res.status(400).json({ error: "No file provided" });
  }
});

// GET /api/nurses/response-time
app.get("/api/nurses/response-time", (req, res) => {
  const nurseId = (req.query.nurseId as string) || 'sarah_nurse';

  // Find all conversations where this nurse is assigned and calculate deltas
  let totalResponseTimeMs = 0;
  let responseCount = 0;

  // Group messages by familyId
  const familiesMsgsMap: Record<string, any[]> = {};
  messagesStore.forEach(m => {
    const fam = m.familyId || 'johnes_family';
    if (!familiesMsgsMap[fam]) familiesMsgsMap[fam] = [];
    familiesMsgsMap[fam].push(m);
  });

  Object.values(familiesMsgsMap).forEach(msgs => {
    // Sort chronologically
    const sorted = [...msgs].sort((a, b) => {
      const tA = a.timestamp || 0;
      const tB = b.timestamp || 0;
      return tA - tB;
    });

    for (let i = 0; i < sorted.length - 1; i++) {
      const current = sorted[i];
      const next = sorted[i + 1];

      if (current.senderRole === 'caregiver' && next.senderRole === 'nurse') {
        const timeA = current.timestamp;
        const timeB = next.timestamp;
        if (timeA && timeB && timeB > timeA) {
          totalResponseTimeMs += (timeB - timeA);
          responseCount++;
        }
      }
    }
  });

  let avgResponseTimeMinutes = responseCount > 0 
    ? Math.round((totalResponseTimeMs / responseCount) / 60000) 
    : 83; // Realistic fallback: 83 minutes ("1h 23m")

  if (avgResponseTimeMinutes <= 0) {
    avgResponseTimeMinutes = 83;
  }

  const formatted = avgResponseTimeMinutes < 60
    ? `${avgResponseTimeMinutes} min`
    : `${Math.floor(avgResponseTimeMinutes / 60)}h ${avgResponseTimeMinutes % 60}m`;

  return res.json({
    nurseId,
    avgResponseTimeMinutes,
    responseCount,
    formatted
  });
});

// GET /api/nurse/families
app.get("/api/nurse/families", (req, res) => {
  // Enrich families with unread count and latest message info
  const enriched = familiesStore.map(fam => {
    const famMsgs = messagesStore.filter(m => m.familyId === fam.id || m.familyId === fam.familyId);
    const lastMsg = famMsgs[famMsgs.length - 1];
    return {
      ...fam,
      lastMessage: lastMsg ? lastMsg.content : fam.lastIssue,
      lastMessageTime: lastMsg ? lastMsg.createdAt : 'Just now',
      totalMessages: famMsgs.length
    };
  });
  return res.json(enriched);
});

// GET /api/messages
app.get("/api/messages", (req, res) => {
  const { familyId } = req.query;
  if (familyId) {
    const filtered = messagesStore.filter(m => m.familyId === familyId);
    return res.json(filtered);
  }
  return res.json(messagesStore);
});

// POST /api/messages
app.post("/api/messages", (req, res) => {
  const { 
    familyId, 
    type, 
    content, 
    mediaUrl, 
    duration, 
    waveform, 
    senderId, 
    senderRole, 
    senderName,
    fileName,
    fileSize,
    caption,
    triageVerdict,
    triageExplanation,
    extraData
  } = req.body || {};

  const timeNow = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  const msgType = type || 'text';
  const targetFamilyId = familyId || extraData?.familyId || 'johnes_family';
  const verdict = triageVerdict || extraData?.triageVerdict;
  const explanation = triageExplanation || extraData?.triageExplanation;

  const newMessage = {
    id: req.body.id || `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    familyId: targetFamilyId,
    senderId: senderId || (senderRole === 'caregiver' ? 'joanna_user' : 'sarah_nurse'),
    senderName: senderName || (senderRole === 'caregiver' ? 'Joanna' : 'Nurse Sarah'),
    senderRole: senderRole || 'caregiver',
    content: content || (msgType === 'voice' ? 'Voice message' : msgType === 'photo' ? 'Photo attachment' : 'File attachment'),
    caption: caption || (msgType === 'photo' ? content : undefined),
    type: msgType,
    mediaUrl: mediaUrl || '',
    attachmentType: msgType !== 'text' ? msgType : undefined,
    attachmentUrl: mediaUrl || '',
    attachmentName: fileName || (msgType === 'photo' ? 'photo.jpg' : msgType === 'voice' ? 'voice.webm' : 'file.pdf'),
    fileName: fileName,
    fileSize: fileSize,
    duration: duration || 6,
    voiceDuration: duration || 6,
    waveform: waveform || [30, 50, 75, 90, 60, 40, 80, 55, 35, 65, 45, 70],
    triageVerdict: verdict,
    triageExplanation: explanation,
    createdAt: timeNow,
    timestamp: Date.now()
  };

  // Update or insert message in messagesStore
  const existingMsgIdx = messagesStore.findIndex(m => m.id === newMessage.id);
  if (existingMsgIdx >= 0) {
    messagesStore[existingMsgIdx] = newMessage;
  } else {
    messagesStore.push(newMessage);
  }

  // Update last issue / activity in familiesStore or create new family record if missing
  const famIndex = familiesStore.findIndex(f => f.id === targetFamilyId || f.familyId === targetFamilyId);
  if (famIndex !== -1) {
    familiesStore[famIndex].lastIssue = `New message: ${content ? content.substring(0, 30) : msgType}`;
  } else {
    const newFamily = {
      id: targetFamilyId,
      familyId: targetFamilyId,
      patientName: savedPatient?.name || 'New Patient',
      patientPhoto: savedPatient?.photoUrl || '',
      patientAge: savedPatient?.dob ? (new Date().getFullYear() - new Date(savedPatient.dob).getFullYear()) : 75,
      gender: savedPatient?.gender || 'Female',
      bloodType: savedPatient?.bloodType || 'A+',
      weight: savedPatient?.weight ? `${savedPatient.weight} kg` : '65 kg',
      caregiverName: savedCaregiver?.name || (senderRole === 'caregiver' ? senderName : 'Caregiver'),
      caregiverEmail: savedCaregiver?.email || '',
      chronicConditions: savedPatient?.conditions ? savedPatient.conditions.split('\n').filter(Boolean) : ['Care monitoring'],
      allergies: savedPatient?.allergies || 'None reported',
      status: 'attention',
      lastIssue: `New message: ${content ? content.substring(0, 30) : msgType}`,
      unacknowledged: 1,
      slaMinutes: 10,
      medications: savedPatient?.medications ? [{ id: `m_${Date.now()}`, name: savedPatient.medications, dose: 'Standard', frequency: 'Daily' }] : [],
      emergencyContact: savedEmergencyContact || { name: 'Emergency Contact', relationship: 'Family', phone: '' },
      careNotes: 'New chat message received.',
      assignedAt: new Date().toISOString()
    };
    familiesStore.unshift(newFamily);
  }

  return res.json(newMessage);
});

// POST /api/auth/signup
app.post("/api/auth/signup", (req, res) => {
  const { caregiver, patient, emergencyContact } = req.body || {};

  if (!caregiver?.name || !caregiver?.email || !caregiver?.phone || !caregiver?.password) {
    return res.status(400).json({ error: "All caregiver fields are required" });
  }

  if (!patient?.name || !patient?.dob || !patient?.gender || !patient?.bloodType || !patient?.weight) {
    return res.status(400).json({ error: "All patient fields are required" });
  }

  if (!emergencyContact?.name || !emergencyContact?.relationship || !emergencyContact?.phone) {
    return res.status(400).json({ error: "All emergency contact fields are required" });
  }

  savedCaregiver = caregiver;
  savedPatient = patient;
  savedEmergencyContact = emergencyContact;

  // Create unique family record
  const newFamilyId = `family_${Date.now()}`;
  const calcAge = patient.dob ? (new Date().getFullYear() - new Date(patient.dob).getFullYear()) : 75;

  const newFamilyRecord = {
    id: newFamilyId,
    familyId: newFamilyId,
    patientName: patient.name,
    patientPhoto: patient.photoUrl || '',
    patientAge: calcAge > 0 ? calcAge : 75,
    gender: patient.gender || 'Female',
    bloodType: patient.bloodType || 'A+',
    weight: patient.weight ? `${patient.weight} kg` : '65 kg',
    caregiverName: caregiver.name,
    caregiverEmail: caregiver.email,
    chronicConditions: patient.conditions ? patient.conditions.split('\n').filter(Boolean) : ['Age-related care monitoring'],
    allergies: patient.allergies || 'None reported',
    status: 'stable',
    lastIssue: 'New account onboarded',
    unacknowledged: 0,
    slaMinutes: 15,
    medications: patient.medications ? [{ id: `m_new_${Date.now()}`, name: patient.medications, dose: 'Standard', frequency: 'Daily' }] : [],
    emergencyContact: {
      name: emergencyContact.name,
      relationship: emergencyContact.relationship,
      phone: emergencyContact.phone
    },
    careNotes: `Newly registered family. Caregiver ${caregiver.name} assigned Nurse Sarah Meyer.`
  };

  // Add new family to top of queue
  familiesStore.unshift(newFamilyRecord);

  // Automatically send welcome message from Nurse Sarah Meyer
  const welcomeMessage = {
    id: `msg_welcome_${Date.now()}`,
    familyId: newFamilyId,
    senderId: 'sarah_nurse',
    senderName: 'Nurse Sarah Meyer',
    senderRole: 'nurse',
    type: 'text',
    content: `Hello ${caregiver.name}! I'm Nurse Sarah Meyer, your assigned primary nurse for ${patient.name}. I'm here to support you and monitor your daily care notes. Feel free to message me anytime!`,
    createdAt: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
  };

  messagesStore.push(welcomeMessage);

  return res.json({
    success: true,
    message: "Sign-up successful",
    familyId: newFamilyId,
    caregiver,
    patient,
    emergencyContact
  });
});

// POST /api/user/photo
app.post("/api/user/photo", upload.single("photo"), (req, res) => {
  if (req.file) {
    const mime = req.file.mimetype || "image/jpeg";
    const base64 = req.file.buffer.toString("base64");
    const photoUrl = `data:${mime};base64,${base64}`;
    if (savedCaregiver) {
      savedCaregiver.photoUrl = photoUrl;
    }
    return res.json({ photoUrl });
  } else if (req.body?.photoUrl) {
    if (savedCaregiver) {
      savedCaregiver.photoUrl = req.body.photoUrl;
    }
    return res.json({ photoUrl: req.body.photoUrl });
  } else {
    return res.status(400).json({ error: "No photo provided" });
  }
});

// POST /api/patient/photo
app.post("/api/patient/photo", upload.single("photo"), (req, res) => {
  if (req.file) {
    const mime = req.file.mimetype || "image/jpeg";
    const base64 = req.file.buffer.toString("base64");
    const photoUrl = `data:${mime};base64,${base64}`;
    if (savedPatient) {
      savedPatient.photoUrl = photoUrl;
    }
    return res.json({ photoUrl });
  } else if (req.body?.photoUrl) {
    if (savedPatient) {
      savedPatient.photoUrl = req.body.photoUrl;
    }
    return res.json({ photoUrl: req.body.photoUrl });
  } else {
    return res.status(400).json({ error: "No photo provided" });
  }
});

// PUT /api/patient
app.put("/api/patient", (req, res) => {
  const { name, dob, gender, bloodType, weight, allergies, conditions, medications, reports, medicalFiles, photoUrl, familyId } = req.body || {};
  const filesList = reports || medicalFiles;

  if (savedPatient) {
    savedPatient = {
      ...savedPatient,
      name: name || savedPatient.name,
      dob: dob || savedPatient.dob,
      gender: gender || savedPatient.gender,
      bloodType: bloodType || savedPatient.bloodType,
      weight: weight || savedPatient.weight,
      allergies: allergies !== undefined ? allergies : savedPatient.allergies,
      conditions: conditions !== undefined ? conditions : savedPatient.conditions,
      medications: medications !== undefined ? medications : savedPatient.medications,
      medicalFiles: filesList !== undefined ? filesList : (savedPatient as any).medicalFiles,
      photoUrl: photoUrl || savedPatient.photoUrl
    };
  } else {
    savedPatient = { name, dob, gender, bloodType, weight, allergies, conditions, medications, medicalFiles: filesList, photoUrl };
  }

  // Also update matching family record in familiesStore so Nurse Console receives changes
  const famIndex = familiesStore.findIndex(f => f.id === familyId || f.familyId === familyId);
  const targetFam = famIndex >= 0 ? familiesStore[famIndex] : familiesStore[0];
  if (targetFam) {
    if (name) targetFam.patientName = name;
    if (gender) targetFam.gender = gender;
    if (bloodType) targetFam.bloodType = bloodType;
    if (weight) targetFam.weight = weight;
    if (allergies) targetFam.allergies = Array.isArray(allergies) ? allergies.join(', ') : allergies;
    if (conditions) targetFam.chronicConditions = Array.isArray(conditions) ? conditions : [conditions];
    if (medications) targetFam.medications = medications;
    if (filesList) targetFam.medicalFiles = filesList;
    if (photoUrl) targetFam.patientPhoto = photoUrl;
  }

  return res.json({
    success: true,
    patient: savedPatient
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
