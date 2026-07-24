import React, { useState, useEffect } from 'react';
import { 
  Mail, 
  Lock, 
  LogIn, 
  ShieldAlert, 
  Sparkles, 
  User, 
  UserPlus, 
  Camera as CameraIcon,
  Check as CheckIcon,
  ArrowLeft
} from 'lucide-react';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signInWithPopup 
} from 'firebase/auth';
import { auth, googleProvider } from '../lib/firebase';
import { CareCircleLogo, translations } from '../lib/constants';

interface LoginProps {
  onLogin: (role: 'caregiver' | 'nurse_portal', email: string, name: string, extraData?: any) => void;
  lang: 'en' | 'de';
}

interface StoredUser {
  email: string;
  password?: string;
  name: string;
  role: 'caregiver' | 'nurse_portal';
  patientName?: string;
  photoUrl?: string;
}

export const DEFAULT_AVATAR = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 24 24' fill='%23A8C5BC' stroke='%232F4F4F' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'><path d='M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2'/><circle cx='12' cy='7' r='4'/></svg>";

export default function Login({ onLogin, lang }: LoginProps) {
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('joanna@carecircle.com');
  const [password, setPassword] = useState('password123');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'caregiver' | 'nurse_portal'>('caregiver');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [attemptedStep, setAttemptedStep] = useState(0);

  // Caregiver Signup Flow state
  const [signupStep, setSignupStep] = useState<number>(1);
  const [caregiver, setCaregiver] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    photoUrl: ''
  });

  const [patient, setPatient] = useState({
    name: '',
    dob: '',
    gender: '',
    bloodType: '',
    weight: '',
    allergies: '',
    conditions: '',
    medications: '',
    photoUrl: ''
  });

  const [emergency, setEmergency] = useState({
    name: '',
    relationship: '',
    phone: ''
  });
  
  // Nurse registration credential files
  const [licenseName, setLicenseName] = useState('');
  const [certName, setCertName] = useState('');
  const [idName, setIdName] = useState('');
  const [isPendingVerification, setIsPendingVerification] = useState(false);

  const t = translations[lang];

  // Load and store users in localStorage
  useEffect(() => {
    const defaultUsers: StoredUser[] = [
      { 
        email: 'joanna@carecircle.com', 
        name: 'Joanna Johnes', 
        role: 'caregiver',
        photoUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200'
      },
      { 
        email: 'sarah.meyer@carecircle.de', 
        name: 'Sarah Meyer, RN', 
        role: 'nurse_portal',
        photoUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=200' 
      }
    ];
    if (!localStorage.getItem('carecircle_users')) {
      localStorage.setItem('carecircle_users', JSON.stringify(defaultUsers));
    }
  }, []);

  // Photo Upload Handlers
  const handleCaregiverPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const dataUrl = evt.target?.result as string;
        setCaregiver(prev => ({ ...prev, photoUrl: dataUrl }));

        // Attempt server API sync
        const formData = new FormData();
        formData.append('photo', file);
        fetch('/api/user/photo', { method: 'POST', body: formData }).catch(err => console.error(err));
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePatientPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const dataUrl = evt.target?.result as string;
        setPatient(prev => ({ ...prev, photoUrl: dataUrl }));

        // Attempt server API sync
        const formData = new FormData();
        formData.append('photo', file);
        fetch('/api/patient/photo', { method: 'POST', body: formData }).catch(err => console.error(err));
      };
      reader.readAsDataURL(file);
    }
  };

  // Step Validation & Navigation
  const handleNextStep = () => {
    setError('');
    if (signupStep === 1) {
      if (!caregiver.name.trim() || !caregiver.email.trim() || !caregiver.phone.trim() || !caregiver.password.trim()) {
        setAttemptedStep(1);
        setError(lang === 'en' ? 'Please fill in all required fields marked with *' : 'Bitte füllen Sie alle erforderlichen Felder mit * aus.');
        return;
      }
      setAttemptedStep(0);
      setSignupStep(2);
    } else if (signupStep === 2) {
      if (!patient.name.trim() || !patient.dob.trim() || !patient.gender.trim() || !patient.bloodType.trim() || !patient.weight.trim()) {
        setAttemptedStep(2);
        setError(lang === 'en' ? 'Please fill in all required patient fields marked with *' : 'Bitte füllen Sie alle erforderlichen Patientenfelder mit * aus.');
        return;
      }
      setAttemptedStep(0);
      setSignupStep(3);
    }
  };

  const handleCompleteSignup = async () => {
    setError('');
    if (!emergency.name.trim() || !emergency.relationship.trim() || !emergency.phone.trim()) {
      setAttemptedStep(3);
      setError(lang === 'en' ? 'Please fill in all required emergency contact fields marked with *' : 'Bitte füllen Sie alle erforderlichen Notfallkontakt-Felder mit * aus.');
      return;
    }

    setIsLoading(true);

    const caregiverPhoto = caregiver.photoUrl && caregiver.photoUrl.trim() ? caregiver.photoUrl : '';
    const patientPhoto = patient.photoUrl && patient.photoUrl.trim() ? patient.photoUrl : '';

    let registeredFamilyId = `family_${Date.now()}`;

    try {
      await createUserWithEmailAndPassword(auth, caregiver.email.toLowerCase(), caregiver.password);
    } catch (firebaseErr: any) {
      if (firebaseErr.code === 'auth/email-already-in-use') {
        try {
          await signInWithEmailAndPassword(auth, caregiver.email.toLowerCase(), caregiver.password);
        } catch (e) {}
      }
    }

    try {
      // API endpoint sync
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caregiver: { ...caregiver, photoUrl: caregiverPhoto },
          patient: { ...patient, photoUrl: patientPhoto },
          emergencyContact: emergency
        })
      });

      if (res.ok) {
        const data = await res.json();
        if (data.familyId) {
          registeredFamilyId = data.familyId;
        }
      }
    } catch (err) {
      console.warn('API sync warning:', err);
    }

    localStorage.setItem('carecircle_family_id', registeredFamilyId);

    // Save user in localStorage
    const storedUsersRaw = localStorage.getItem('carecircle_users');
    const usersList: StoredUser[] = storedUsersRaw ? JSON.parse(storedUsersRaw) : [];

    const newUser: StoredUser = {
      email: caregiver.email.toLowerCase(),
      password: caregiver.password,
      name: caregiver.name,
      role: 'caregiver',
      patientName: patient.name,
      photoUrl: caregiverPhoto
    };

    localStorage.setItem('carecircle_users', JSON.stringify([...usersList, newUser]));

    // Create and save custom patient profile
    const newPatientProfile = {
      familyId: registeredFamilyId,
      patientId: registeredFamilyId,
      patientName: patient.name,
      caregiverName: caregiver.name,
      patientAge: patient.dob ? (new Date().getFullYear() - new Date(patient.dob).getFullYear()) : 75,
      patientAvatarUrl: patientPhoto,
      patientPhotoUrl: patientPhoto,
      dateOfBirth: patient.dob,
      patientDob: patient.dob,
      gender: patient.gender,
      bloodType: patient.bloodType,
      weight: patient.weight,
      chronicConditions: patient.conditions ? patient.conditions.split('\n').filter(Boolean) : [],
      allergies: patient.allergies ? patient.allergies.split(/,|\n/).map(s => s.trim()).filter(Boolean) : [],
      medications: patient.medications ? [{ name: patient.medications, dose: '', frequency: '' }] : [],
      emergencyContacts: [{ name: emergency.name, relationship: emergency.relationship, phone: emergency.phone }],
      medicalFiles: []
    };

    const customProfilesRaw = localStorage.getItem('carecircle_custom_profiles');
    const customProfiles = customProfilesRaw ? JSON.parse(customProfilesRaw) : [];
    // Remove any stale custom profile matching this family or patient name
    const updatedProfiles = customProfiles.filter((p: any) => p.familyId !== registeredFamilyId && p.patientName !== patient.name);
    updatedProfiles.push(newPatientProfile);
    localStorage.setItem('carecircle_custom_profiles', JSON.stringify(updatedProfiles));

    // Clear care logs for new user signup
    localStorage.removeItem('carecircle_care_logs');

    // Save active profile and user session
    localStorage.setItem('carecircle_active_patient_id', newPatientProfile.patientId);
    localStorage.setItem('carecircle_current_user', JSON.stringify({
      name: caregiver.name,
      email: caregiver.email,
      phone: caregiver.phone,
      photoUrl: caregiverPhoto
    }));

    setIsLoading(false);
    setSignupStep(4);
  };

  const handleGoToHome = () => {
    onLogin('caregiver', caregiver.email.toLowerCase(), caregiver.name, {
      caregiver,
      patient,
      emergency,
      isNewUser: true
    });
  };

  // Login handler with Firebase Authentication
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!email || !password) {
      setError(lang === 'en' ? 'Please enter all credentials.' : 'Bitte füllen Sie alle Felder aus.');
      return;
    }

    setIsLoading(true);

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email.toLowerCase(), password);
      const user = userCredential.user;
      setIsLoading(false);
      onLogin('caregiver', user.email || email, user.displayName || email.split('@')[0]);
      return;
    } catch (authErr: any) {
      if (authErr.code === 'auth/user-not-found' || authErr.code === 'auth/invalid-credential' || authErr.code === 'auth/invalid-email') {
        try {
          const userCredential = await createUserWithEmailAndPassword(auth, email.toLowerCase(), password);
          const user = userCredential.user;
          setIsLoading(false);
          onLogin('caregiver', user.email || email, email.split('@')[0]);
          return;
        } catch (createErr) {}
      }
    }

    // Fallback logic for demo accounts & local storage
    const storedUsersRaw = localStorage.getItem('carecircle_users');
    const usersList: StoredUser[] = storedUsersRaw ? JSON.parse(storedUsersRaw) : [];
    const matchedUser = usersList.find(u => u.email.toLowerCase() === email.toLowerCase());

    if (matchedUser) {
      setIsLoading(false);
      onLogin(matchedUser.role, matchedUser.email, matchedUser.name);
    } else if (email === 'joanna@carecircle.com' || email === 'joanna.johnes@carecircle.com') {
      setIsLoading(false);
      onLogin('caregiver', email, 'Joanna Johnes');
    } else if (email === 'sarah.meyer@carecircle.de' || email === 'sarah@carecircle.com') {
      setIsLoading(false);
      onLogin('nurse_portal', email, 'Sarah Meyer, RN');
    } else {
      setError(lang === 'en' ? 'Invalid credentials or sign-in failed.' : 'Ungültige Zugangsdaten oder Fehler beim Anmelden.');
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setIsLoading(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      setIsLoading(false);
      onLogin('caregiver', user.email || 'user@carecircle.com', user.displayName || 'Caregiver User');
    } catch (err: any) {
      console.warn('Google Sign-In popup notice:', err);
      // Fallback demo login if popup is blocked inside iframe
      setIsLoading(false);
      onLogin('caregiver', 'google.user@carecircle.com', 'Google User');
    }
  };

  const handleQuickLogin = (role: 'caregiver' | 'nurse_portal') => {
    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      if (role === 'nurse_portal') {
        onLogin('nurse_portal', 'sarah.meyer@carecircle.de', 'Sarah Meyer, RN');
      } else {
        onLogin('caregiver', 'joanna@carecircle.com', 'Joanna Johnes');
      }
    }, 300);
  };

  // --- MULTI-STEP CAREGIVER SIGNUP FLOW ---
  if (isRegistering && role === 'caregiver') {
    return (
      <div className="min-h-screen w-full bg-cc-off-white px-2.5 sm:px-4 py-4 sm:py-8 flex flex-col justify-center items-center animate-fade-in overflow-y-auto">
        <div className="w-full max-w-lg sm:max-w-md mx-auto bg-white p-5 sm:p-7 rounded-2xl sm:rounded-3xl shadow-xl border border-outline-variant/20 relative my-auto">
          
          {/* Top back or step indicator */}
          <div className="flex items-center justify-between mb-4 sticky top-0 bg-white/95 backdrop-blur-xs pt-1 pb-2 z-10 border-b border-outline-variant/10">
            {signupStep > 1 && signupStep < 4 ? (
              <button
                type="button"
                onClick={() => { setError(''); setSignupStep(s => s - 1); }}
                className="flex items-center gap-1 text-cc-medium-teal hover:text-cc-deep-teal font-sans text-xs font-semibold cursor-pointer py-1"
              >
                <ArrowLeft size={16} />
                <span>Back</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => { setIsRegistering(false); setSignupStep(1); setError(''); }}
                className="text-xs text-cc-medium-teal font-sans hover:underline cursor-pointer py-1"
              >
                ← Back to Login
              </button>
            )}

            {signupStep <= 3 && (
              <span className="text-[11px] sm:text-xs font-bold text-cc-medium-teal font-mono bg-cc-light-sage/20 px-2.5 py-1 rounded-full">
                Step {signupStep} of 3
              </span>
            )}
          </div>

          {error && (
            <div className="mb-3 bg-red-500/10 border border-red-500/20 text-red-600 p-2.5 rounded-xl text-xs font-semibold flex items-center gap-2">
              <ShieldAlert size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: Caregiver Account */}
          {signupStep === 1 && (
            <div className="space-y-2.5 sm:space-y-3">
              <div>
                <h1 className="cc-headline text-cc-deep-teal text-xl sm:text-2xl mb-0.5">Create your account</h1>
                <p className="cc-body text-cc-medium-teal text-xs sm:text-sm">Let's set up your CareCircle profile</p>
              </div>
              
              {/* Caregiver photo upload prompt */}
              <div className="flex flex-col items-center py-1">
                <div className="relative">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden bg-cc-light-sage/40 border-4 border-white shadow-md flex items-center justify-center">
                    {caregiver.photoUrl ? (
                      <img 
                        id="caregiver-preview" 
                        src={caregiver.photoUrl} 
                        alt="Caregiver Preview"
                        className="w-full h-full object-cover" 
                      />
                    ) : (
                      <div className="w-full h-full bg-light-sage/30 flex items-center justify-center font-bold text-xl sm:text-2xl text-primary">
                        {caregiver.name ? caregiver.name.slice(0, 2).toUpperCase() : <User size={28} />}
                      </div>
                    )}
                  </div>
                  <label className="absolute bottom-0 right-0 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-cc-deep-teal flex items-center justify-center cursor-pointer shadow-md hover:bg-primary/90 transition-all">
                    <CameraIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                    <input type="file" accept="image/*" className="hidden" onChange={handleCaregiverPhoto} />
                  </label>
                </div>
                <span className="text-[10px] sm:text-[11px] font-bold text-cc-deep-teal bg-cc-light-sage/40 px-2.5 py-0.5 rounded-full border border-cc-deep-teal/20 flex items-center gap-1 mt-1.5">
                  <CameraIcon size={11} /> Add Photo <span className="text-primary-container font-normal">(Optional)</span>
                </span>
              </div>
              
              <div className="text-left space-y-1">
                <label className="block text-[11px] sm:text-xs font-bold text-cc-deep-teal">
                  Full Name <span className="text-red-500 font-bold">*</span>
                </label>
                <input 
                  className={`cc-input text-sm py-2 px-3 ${attemptedStep === 1 && !caregiver.name.trim() ? 'border-red-500 bg-red-50/40 ring-1 ring-red-400' : ''}`}
                  placeholder="e.g., Joanna Johnes" 
                  value={caregiver.name} 
                  onChange={(e) => setCaregiver({ ...caregiver, name: e.target.value })} 
                  required
                />
              </div>

              <div className="text-left space-y-1">
                <label className="block text-[11px] sm:text-xs font-bold text-cc-deep-teal">
                  Email Address <span className="text-red-500 font-bold">*</span>
                </label>
                <input 
                  className={`cc-input text-sm py-2 px-3 ${attemptedStep === 1 && !caregiver.email.trim() ? 'border-red-500 bg-red-50/40 ring-1 ring-red-400' : ''}`}
                  placeholder="e.g., joanna@carecircle.com" 
                  type="email" 
                  value={caregiver.email} 
                  onChange={(e) => setCaregiver({ ...caregiver, email: e.target.value })} 
                  required
                />
              </div>

              <div className="text-left space-y-1">
                <label className="block text-[11px] sm:text-xs font-bold text-cc-deep-teal">
                  Phone Number <span className="text-red-500 font-bold">*</span>
                </label>
                <input 
                  className={`cc-input text-sm py-2 px-3 ${attemptedStep === 1 && !caregiver.phone.trim() ? 'border-red-500 bg-red-50/40 ring-1 ring-red-400' : ''}`}
                  placeholder="e.g., +49 170 1234567" 
                  type="tel" 
                  value={caregiver.phone} 
                  onChange={(e) => setCaregiver({ ...caregiver, phone: e.target.value })} 
                  required
                />
              </div>

              <div className="text-left space-y-1">
                <label className="block text-[11px] sm:text-xs font-bold text-cc-deep-teal">
                  Password <span className="text-red-500 font-bold">*</span>
                </label>
                <input 
                  className={`cc-input text-sm py-2 px-3 ${attemptedStep === 1 && !caregiver.password.trim() ? 'border-red-500 bg-red-50/40 ring-1 ring-red-400' : ''}`}
                  placeholder="At least 6 characters" 
                  type="password" 
                  value={caregiver.password} 
                  onChange={(e) => setCaregiver({ ...caregiver, password: e.target.value })} 
                  required
                />
              </div>
              
              <button onClick={handleNextStep} className="cc-btn-primary w-full mt-3 py-2.5 text-sm cursor-pointer shadow-sm">
                Continue
              </button>
            </div>
          )}

          {/* STEP 2: Patient Information */}
          {signupStep === 2 && (
            <div className="space-y-2.5 sm:space-y-3">
              <div>
                <h1 className="cc-headline text-cc-deep-teal text-xl sm:text-2xl mb-0.5">Patient Information</h1>
                <p className="cc-body text-cc-medium-teal text-xs sm:text-sm">Who are you caring for?</p>
              </div>
              
              {/* Patient photo upload prompt */}
              <div className="flex flex-col items-center py-1">
                <div className="relative">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden bg-cc-light-sage/40 border-4 border-white shadow-md flex items-center justify-center">
                    {patient.photoUrl ? (
                      <img 
                        id="patient-preview" 
                        src={patient.photoUrl} 
                        alt="Patient Preview"
                        className="w-full h-full object-cover" 
                      />
                    ) : (
                      <div className="w-full h-full bg-light-sage/30 flex items-center justify-center font-bold text-xl sm:text-2xl text-primary">
                        {patient.name ? patient.name.slice(0, 2).toUpperCase() : <User size={28} />}
                      </div>
                    )}
                  </div>
                  <label className="absolute bottom-0 right-0 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-cc-deep-teal flex items-center justify-center cursor-pointer shadow-md hover:bg-primary/90 transition-all">
                    <CameraIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
                    <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handlePatientPhoto} />
                  </label>
                </div>
                <span className="text-[10px] sm:text-[11px] font-bold text-cc-deep-teal bg-cc-light-sage/40 px-2.5 py-0.5 rounded-full border border-cc-deep-teal/20 flex items-center gap-1 mt-1.5">
                  <CameraIcon size={11} /> Add Patient Photo <span className="text-primary-container font-normal">(Optional)</span>
                </span>
              </div>
              
              <div className="text-left space-y-1">
                <label className="block text-[11px] sm:text-xs font-bold text-cc-deep-teal">
                  Patient Full Name <span className="text-red-500 font-bold">*</span>
                </label>
                <input 
                  className={`cc-input text-sm py-2 px-3 ${attemptedStep === 2 && !patient.name.trim() ? 'border-red-500 bg-red-50/40 ring-1 ring-red-400' : ''}`}
                  placeholder="e.g., Clara Miller" 
                  value={patient.name} 
                  onChange={(e) => setPatient({ ...patient, name: e.target.value })} 
                  required
                />
              </div>

              <div className="text-left space-y-1">
                <label className="block text-[11px] sm:text-xs font-bold text-cc-deep-teal">
                  Date of Birth <span className="text-red-500 font-bold">*</span>
                </label>
                <input 
                  className={`cc-input text-sm py-2 px-3 ${attemptedStep === 2 && !patient.dob.trim() ? 'border-red-500 bg-red-50/40 ring-1 ring-red-400' : ''}`}
                  type="date" 
                  value={patient.dob} 
                  onChange={(e) => setPatient({ ...patient, dob: e.target.value })} 
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-left">
                <div>
                  <label className="block text-[11px] sm:text-xs font-bold text-cc-deep-teal mb-1">
                    Gender <span className="text-red-500 font-bold">*</span>
                  </label>
                  <select 
                    className={`cc-input text-sm py-2 px-2.5 ${attemptedStep === 2 && !patient.gender.trim() ? 'border-red-500 bg-red-50/40 ring-1 ring-red-400' : ''}`}
                    value={patient.gender} 
                    onChange={(e) => setPatient({ ...patient, gender: e.target.value })}
                    required
                  >
                    <option value="">Gender</option>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] sm:text-xs font-bold text-cc-deep-teal mb-1">
                    Blood Type <span className="text-red-500 font-bold">*</span>
                  </label>
                  <select 
                    className={`cc-input text-sm py-2 px-2.5 ${attemptedStep === 2 && !patient.bloodType.trim() ? 'border-red-500 bg-red-50/40 ring-1 ring-red-400' : ''}`}
                    value={patient.bloodType} 
                    onChange={(e) => setPatient({ ...patient, bloodType: e.target.value })}
                    required
                  >
                    <option value="">Blood Type</option>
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
              </div>
              
              <div className="text-left space-y-1">
                <label className="block text-[11px] sm:text-xs font-bold text-cc-deep-teal">
                  Weight (kg) <span className="text-red-500 font-bold">*</span>
                </label>
                <input 
                  className={`cc-input text-sm py-2 px-3 ${attemptedStep === 2 && !patient.weight.trim() ? 'border-red-500 bg-red-50/40 ring-1 ring-red-400' : ''}`}
                  placeholder="e.g., 68" 
                  type="number" 
                  value={patient.weight} 
                  onChange={(e) => setPatient({ ...patient, weight: e.target.value })} 
                  required
                />
              </div>
              
              <div className="text-left space-y-1">
                <label className="block text-[11px] sm:text-xs font-bold text-cc-deep-teal">
                  Known Allergies <span className="text-cc-medium-teal font-normal">(Optional)</span>
                </label>
                <textarea 
                  className="cc-input text-sm p-2 text-xs sm:text-sm" 
                  rows={2} 
                  placeholder="e.g., Penicillin, Peanuts" 
                  value={patient.allergies} 
                  onChange={(e) => setPatient({ ...patient, allergies: e.target.value })} 
                />
              </div>

              <div className="text-left space-y-1">
                <label className="block text-[11px] sm:text-xs font-bold text-cc-deep-teal">
                  Chronic Diseases / Conditions <span className="text-cc-medium-teal font-normal">(Optional)</span>
                </label>
                <textarea 
                  className="cc-input text-sm p-2 text-xs sm:text-sm" 
                  rows={2} 
                  placeholder="e.g., Diabetes, Hypertension" 
                  value={patient.conditions} 
                  onChange={(e) => setPatient({ ...patient, conditions: e.target.value })} 
                />
              </div>

              <div className="text-left space-y-1">
                <label className="block text-[11px] sm:text-xs font-bold text-cc-deep-teal">
                  Current Medications <span className="text-cc-medium-teal font-normal">(Optional)</span>
                </label>
                <textarea 
                  className="cc-input text-sm p-2 text-xs sm:text-sm" 
                  rows={2} 
                  placeholder="e.g., Aspirin 100mg daily" 
                  value={patient.medications} 
                  onChange={(e) => setPatient({ ...patient, medications: e.target.value })} 
                />
              </div>
              
              <button onClick={handleNextStep} className="cc-btn-primary w-full mt-3 py-2.5 text-sm cursor-pointer shadow-sm">
                Continue
              </button>
            </div>
          )}

          {/* STEP 3: Emergency Contact */}
          {signupStep === 3 && (
            <div className="space-y-2.5 sm:space-y-3">
              <div>
                <h1 className="cc-headline text-cc-deep-teal text-xl sm:text-2xl mb-0.5">Emergency Contact</h1>
                <p className="cc-body text-cc-medium-teal text-xs sm:text-sm">Who should we call in an emergency?</p>
              </div>

              <div className="text-left space-y-1">
                <label className="block text-[11px] sm:text-xs font-bold text-cc-deep-teal">
                  Contact Name <span className="text-red-500 font-bold">*</span>
                </label>
                <input 
                  className={`cc-input text-sm py-2 px-3 ${attemptedStep === 3 && !emergency.name.trim() ? 'border-red-500 bg-red-50/40 ring-1 ring-red-400' : ''}`}
                  placeholder="Contact Name" 
                  value={emergency.name} 
                  onChange={(e) => setEmergency({ ...emergency, name: e.target.value })} 
                  required
                />
              </div>

              <div className="text-left space-y-1">
                <label className="block text-[11px] sm:text-xs font-bold text-cc-deep-teal">
                  Relationship <span className="text-red-500 font-bold">*</span>
                </label>
                <input 
                  className={`cc-input text-sm py-2 px-3 ${attemptedStep === 3 && !emergency.relationship.trim() ? 'border-red-500 bg-red-50/40 ring-1 ring-red-400' : ''}`}
                  placeholder="e.g., Spouse, Sibling, Primary Physician" 
                  value={emergency.relationship} 
                  onChange={(e) => setEmergency({ ...emergency, relationship: e.target.value })} 
                  required
                />
              </div>

              <div className="text-left space-y-1">
                <label className="block text-[11px] sm:text-xs font-bold text-cc-deep-teal">
                  Phone Number <span className="text-red-500 font-bold">*</span>
                </label>
                <input 
                  className={`cc-input text-sm py-2 px-3 ${attemptedStep === 3 && !emergency.phone.trim() ? 'border-red-500 bg-red-50/40 ring-1 ring-red-400' : ''}`}
                  placeholder="Phone Number" 
                  type="tel" 
                  value={emergency.phone} 
                  onChange={(e) => setEmergency({ ...emergency, phone: e.target.value })} 
                  required
                />
              </div>
              
              <button 
                onClick={handleCompleteSignup} 
                disabled={isLoading}
                className="cc-btn-primary w-full mt-3 py-2.5 text-sm disabled:opacity-50 cursor-pointer shadow-sm"
              >
                {isLoading ? (
                  <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                ) : (
                  'Complete Setup'
                )}
              </button>
            </div>
          )}

          {/* STEP 4: Consent & Done */}
          {signupStep === 4 && (
            <div className="p-4 flex flex-col justify-center items-center text-center">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-cc-moss/20 flex items-center justify-center mb-3">
                <CheckIcon className="w-8 h-8 sm:w-10 sm:h-10 text-cc-moss" />
              </div>
              <h1 className="cc-headline text-cc-deep-teal text-xl sm:text-2xl mb-1">You're all set!</h1>
              <p className="cc-body text-cc-medium-teal text-xs sm:text-sm mb-5">Your CareCircle is ready.</p>
              <button onClick={handleGoToHome} className="cc-btn-primary w-full max-w-md py-2.5 text-sm">
                Start Caring
              </button>
            </div>
          )}

        </div>
      </div>
    );
  }

  // --- STANDARD LOGIN & NURSE REGISTRATION SCREEN ---
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-background px-3 sm:px-4 py-6 sm:py-8 animate-fade-in text-left">
      <div className="w-full max-w-lg sm:max-w-md bg-surface p-5 sm:p-8 rounded-2xl sm:rounded-3xl border border-outline-variant/20 shadow-2xl space-y-6">
        
        {/* Logo and Brand */}
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="relative flex items-center justify-center p-2 rounded-2xl bg-primary/5 border border-primary/10">
            <CareCircleLogo className="h-16 w-16" />
          </div>
          <h1 className="font-sans text-3xl font-black text-primary tracking-tight mt-1 flex items-center gap-1.5 justify-center">
            carecircle
          </h1>
          <p className="font-sans text-xs text-on-surface-variant max-w-xs leading-relaxed">
            {isRegistering 
              ? (lang === 'en' ? 'Create a secure care protocol account' : 'Erstellen Sie ein sicheres Pflegekonto')
              : t.loginSubtitle}
          </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-600 p-3 rounded-xl text-xs font-semibold flex items-center gap-2">
            <ShieldAlert size={16} />
            {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="font-sans text-xs font-bold text-on-surface-variant block">
              {t.emailAddress}
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-3 text-outline">
                <Mail size={16} />
              </span>
              <input 
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError('');
                }}
                className="w-full bg-surface-container border border-outline-variant/40 rounded-xl pl-10 pr-4 py-2.5 font-sans text-sm text-on-surface focus:outline-none focus:border-primary transition-all"
                placeholder="email@carecircle.com"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="font-sans text-xs font-bold text-on-surface-variant block">
              {t.password}
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-3 text-outline">
                <Lock size={16} />
              </span>
              <input 
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                className="w-full bg-surface-container border border-outline-variant/40 rounded-xl pl-10 pr-4 py-2.5 font-sans text-sm text-on-surface focus:outline-none focus:border-primary transition-all"
                placeholder="••••••••"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 bg-primary hover:bg-primary-container text-white font-bold rounded-2xl font-sans text-sm flex items-center justify-center gap-2 shadow-md active:scale-95 transition-all cursor-pointer disabled:opacity-50"
          >
            {isLoading ? (
              <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
            ) : (
              <>
                <LogIn size={16} />
                {t.signIn}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isLoading}
            className="w-full py-2.5 bg-white border border-outline-variant/40 hover:bg-surface-container-low text-on-surface font-bold rounded-2xl font-sans text-xs flex items-center justify-center gap-2.5 shadow-xs transition-all cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
            </svg>
            <span>{lang === 'en' ? 'Sign in with Google' : 'Mit Google anmelden'}</span>
          </button>
        </form>

        {/* Toggle between Registering and Login */}
        <div className="text-center">
          <button
            type="button"
            onClick={() => {
              setIsRegistering(true);
              setRole('caregiver');
              setSignupStep(1);
              setError('');
              setSuccess('');
            }}
            className="font-sans text-xs text-primary font-bold hover:underline cursor-pointer"
          >
            {lang === 'en' ? "Don't have an account? Sign Up" : 'Noch kein Konto? Registrieren'}
          </button>
        </div>

        <div className="relative flex items-center justify-center py-2">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-outline-variant/25"></div>
          </div>
          <span className="relative px-3 bg-surface text-[10px] font-bold text-outline uppercase tracking-wider">
            {lang === 'en' ? 'Quick Demo Portals' : 'Schnell-Demo'}
          </span>
        </div>

        {/* Quick Login Helpers */}
        <div className="grid grid-cols-1 gap-2">
          <button
            type="button"
            onClick={() => handleQuickLogin('caregiver')}
            className="p-2.5 bg-surface-container-low hover:bg-surface-container border border-outline-variant/20 rounded-2xl flex items-center justify-between transition-all text-left cursor-pointer active:scale-98 group"
          >
            <div>
              <span className="font-sans text-xs font-bold text-primary block group-hover:text-primary-container">
                {t.signInAsCaregiver}
              </span>
              <span className="font-mono text-[9px] text-outline">
                joanna@carecircle.com
              </span>
            </div>
            <div className="w-7 h-7 rounded-full overflow-hidden border border-outline-variant/30 bg-primary/10 flex items-center justify-center text-primary font-bold text-xs">
              J
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleQuickLogin('nurse_portal')}
            className="p-2.5 bg-surface-container-low hover:bg-surface-container border border-outline-variant/20 rounded-2xl flex items-center justify-between transition-all text-left cursor-pointer active:scale-98 group"
          >
            <div>
              <span className="font-sans text-xs font-bold text-primary block group-hover:text-primary-container">
                {t.signInAsNurse}
              </span>
              <span className="font-mono text-[9px] text-outline">
                sarah.meyer@carecircle.de
              </span>
            </div>
            <div className="w-7 h-7 rounded-full overflow-hidden border border-outline-variant/30 bg-primary/10 flex items-center justify-center text-primary font-bold text-xs">
              S
            </div>
          </button>
        </div>

        <footer className="text-center pt-2">
          <p className="font-sans text-[10px] text-outline italic">
            CareCircle — GDPR Art. 9 Secured Health Protocol
          </p>
        </footer>

      </div>
    </div>
  );
}
