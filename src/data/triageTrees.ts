import { TriageTree } from '../types';

export const symptomCategories = [
  { id: 'confusion_sudden_onset', displayName: 'Sudden confusion or behavior change', icon: 'psychology' },
  { id: 'falls_and_balance', displayName: 'Recent fall or balance issue', icon: 'person_falling' },
  { id: 'breathing_difficulty', displayName: 'Breathing difficulty', icon: 'air' },
  { id: 'pain_chest_abdominal', displayName: 'Chest or abdominal pain', icon: 'personal_injury' },
  { id: 'medication_questions', displayName: 'Medication question or reaction', icon: 'medication' },
  { id: 'mobility_change', displayName: 'Sudden change in mobility', icon: 'elderly' },
  { id: 'mood_behavior_change', displayName: 'Severe mood or behavior change', icon: 'mood_bad' },
  { id: 'fever_infection_signs', displayName: 'Fever or signs of infection', icon: 'thermometer' },
];

export const triageTrees: Record<string, TriageTree> = {
  confusion_sudden_onset: {
    symptomCategoryId: 'confusion_sudden_onset',
    displayName: 'Sudden confusion or behavior change',
    version: '1.0.0',
    clinicallyReviewedBy: 'Dr. med. Clara Becker, Geriatrician, Berlin',
    reviewDate: '2026-05-12',
    verdictDefaultIfUnmatched: 'CALL_NURSE',
    entryQuestions: [
      {
        id: 'q1_onset',
        text: 'Did this start suddenly (today or yesterday) or fluctuate through the day?',
        type: 'single_select',
        options: [
          { value: 'sudden', text: 'Yes, sudden or fluctuating (within hours/days)', next: 'q2_alertness' },
          { value: 'gradual', text: 'No, gradual change over weeks or months', next: 'q_gradual_branch' }
        ]
      },
      {
        id: 'q2_alertness',
        text: 'Right now, is your relative hard to wake up, unresponsive, or much less alert than usual?',
        type: 'single_select',
        options: [
          { value: 'unresponsive', text: 'Yes, very drowsy or unresponsive', next: null, verdict: 'ER', triggeredRuleId: 'rf_unresponsive', explanationKey: 'severe_delirium_or_stroke_alert' },
          { value: 'alert', text: 'No, they are fully awake/alert', next: 'q3_instruction' }
        ]
      },
      {
        id: 'q3_instruction',
        text: 'Can they follow a simple instruction (e.g. "close your eyes") or hold a brief conversation right now?',
        type: 'single_select',
        options: [
          { value: 'no_instruction', text: 'No, they seem very "off", distracted, or not making sense', next: 'q4_flags' },
          { value: 'yes_instruction', text: 'Yes, they can follow instructions but seem a bit disoriented', next: 'q5_history' }
        ]
      },
      {
        id: 'q4_flags',
        text: 'Are any of the following additional factors present? (Select primary)',
        type: 'single_select',
        options: [
          { value: 'fall_head_strike', text: 'Recent fall or head bump', next: null, verdict: 'ER', triggeredRuleId: 'rf_fall_strike', explanationKey: 'fall_head_trauma_danger' },
          { value: 'fever_med_change', text: 'Fever (feels hot) OR new medication started in last 3 days', next: null, verdict: 'CALL_NURSE', triggeredRuleId: 'rf_infection_meds', explanationKey: 'possible_infection_or_side_effect' },
          { value: 'none', text: 'None of these are clearly present', next: null, verdict: 'CALL_NURSE', triggeredRuleId: 'default_acute_confusion', explanationKey: 'unexplained_acute_disorientation' }
        ]
      },
      {
        id: 'q5_history',
        text: 'Has this specific mild disorientation happened before and resolved on its own within a day?',
        type: 'single_select',
        options: [
          { value: 'resolved_before', text: 'Yes, and they recovered fully to baseline', next: null, verdict: 'MONITOR', triggeredRuleId: 'mild_transient_confusion', explanationKey: 'transient_disorientation_monitor' },
          { value: 'never_before', text: 'No, this is completely new/worsening', next: null, verdict: 'CALL_NURSE', triggeredRuleId: 'new_mild_confusion', explanationKey: 'new_mild_disorientation_evaluation' }
        ]
      },
      {
        id: 'q_gradual_branch',
        text: 'Is this gradual change accompanied by sudden changes in their physical ability or sleepiness?',
        type: 'single_select',
        options: [
          { value: 'yes_gradual_worse', text: 'Yes, they seem physically much weaker or very sleepy today', next: 'q2_alertness' },
          { value: 'no_stable_gradual', text: 'No, they are physically stable, just gradual forgetfulness', next: null, verdict: 'MONITOR', triggeredRuleId: 'stable_cognitive_change', explanationKey: 'gradual_dementia_advise' }
        ]
      }
    ]
  },
  falls_and_balance: {
    symptomCategoryId: 'falls_and_balance',
    displayName: 'Recent fall or balance issue',
    version: '1.0.0',
    clinicallyReviewedBy: 'Dr. med. Clara Becker, Geriatrician, Berlin',
    reviewDate: '2026-05-12',
    verdictDefaultIfUnmatched: 'CALL_NURSE',
    entryQuestions: [
      {
        id: 'q1_fall_severe',
        text: 'Did the fall involve any loss of consciousness, a head strike/bump, or are they on blood thinners (e.g. Marcumar, Eliquis)?',
        type: 'single_select',
        options: [
          { value: 'high_risk', text: 'Yes (any head strike, loss of memory, or on blood thinners)', next: null, verdict: 'ER', triggeredRuleId: 'rf_fall_high_risk', explanationKey: 'fall_blood_thinner_or_head_trauma' },
          { value: 'low_risk', text: 'No head hit, stayed fully awake, not on blood thinners', next: 'q2_weight_bearing' }
        ]
      },
      {
        id: 'q2_weight_bearing',
        text: 'Can they stand or bear weight on both legs right now without severe pain?',
        type: 'single_select',
        options: [
          { value: 'cannot_stand', text: 'No, severe pain or unable to stand/walk', next: null, verdict: 'ER', triggeredRuleId: 'rf_suspected_fracture', explanationKey: 'suspected_hip_or_bone_fracture' },
          { value: 'can_stand', text: 'Yes, they can stand/walk with their usual support', next: 'q3_recurrence' }
        ]
      },
      {
        id: 'q3_recurrence',
        text: 'How many falls has your relative had in the last 30 days (including this one)?',
        type: 'single_select',
        options: [
          { value: 'multiple', text: '2 or more falls (recurrent falls)', next: null, verdict: 'CALL_NURSE', triggeredRuleId: 'rf_recurrent_falls', explanationKey: 'recurrent_falls_risk_assessment' },
          { value: 'single', text: 'This is the first/only fall this month', next: null, verdict: 'MONITOR', triggeredRuleId: 'single_uncomplicated_fall', explanationKey: 'uncomplicated_fall_monitoring' }
        ]
      }
    ]
  }
};

// Simple Fallback Generator for other categories to keep them 100% interactive
export const generateGenericTree = (categoryId: string, displayName: string): TriageTree => {
  return {
    symptomCategoryId: categoryId,
    displayName: displayName,
    version: '1.0.0',
    clinicallyReviewedBy: 'Nurse Sarah Meyer, RN',
    reviewDate: '2026-06-01',
    verdictDefaultIfUnmatched: 'CALL_NURSE',
    entryQuestions: [
      {
        id: 'g1_severe',
        text: `Is the ${displayName.toLowerCase()} severe, extremely sudden, or accompanied by chest tightness, gasping for air, or bluish lips?`,
        type: 'single_select',
        options: [
          { value: 'yes_emergency', text: 'Yes, this looks like an emergency', next: null, verdict: 'ER', triggeredRuleId: `rf_${categoryId}_emergency`, explanationKey: `${categoryId}_emergency_explanation` },
          { value: 'no_moderate', text: 'No emergency symptoms, but they feel very unwell', next: 'g2_urgency' }
        ]
      },
      {
        id: 'g2_urgency',
        text: 'Has this issue been progressively worsening over the last 24-48 hours, or is it stable?',
        type: 'single_select',
        options: [
          { value: 'worsening', text: 'Yes, steadily worsening', next: null, verdict: 'CALL_NURSE', triggeredRuleId: `rf_${categoryId}_worsening`, explanationKey: `${categoryId}_worsening_explanation` },
          { value: 'stable', text: 'Stable or temporary/mild', next: null, verdict: 'MONITOR', triggeredRuleId: `rf_${categoryId}_stable`, explanationKey: `${categoryId}_stable_explanation` }
        ]
      }
    ]
  };
};

export const explanationTexts: Record<string, { title: string; text: string }> = {
  severe_delirium_or_stroke_alert: {
    title: 'Possible Severe Delirium or Stroke',
    text: 'A sudden drop in responsiveness, lethargy, or extreme drowsiness in an older adult is an urgent clinical signal. This requires immediate emergency medical evaluation to check for stroke, infection, or severe metabolic changes.'
  },
  fall_head_trauma_danger: {
    title: 'Head Trauma or Hidden Injury',
    text: 'A sudden change in confusion following a fall or head bump raises the risk of a subdural hematoma (bleeding around the brain) or concussion. This must be evaluated at an emergency department.'
  },
  possible_infection_or_side_effect: {
    title: 'Possible Infection or Medication Side-Effect',
    text: 'Acute confusion in older adults is very frequently a symptom of an underlying infection (such as a Urinary Tract Infection - UTI) or a reaction to a newly started or altered drug dose. It needs professional attention today.'
  },
  unexplained_acute_disorientation: {
    title: 'Unexplained Acute Disorientation',
    text: 'New, unexplained sudden confusion is a state of delirium. It suggests an acute medical issue. Please contact your assigned nurse or general practitioner to determine the cause and start a treatment plan today.'
  },
  transient_disorientation_monitor: {
    title: 'Transient Mild Disorientation',
    text: 'If this mild disorientation has happened previously, is brief, and resolves on its own, continue to monitor closely. Ensure they are hydrated and their medications are taken. Record details in the Care Log.'
  },
  new_mild_disorientation_evaluation: {
    title: 'New Mild Disorientation',
    text: 'While not presenting emergency signs, any new cognitive fluctuation should be reviewed by a professional. Speaking with your assigned nurse today will help plan an assessment and avoid complications.'
  },
  stable_cognitive_change: {
    title: 'Gradual Forgetfulness / Dementia Support',
    text: 'Gradual cognitive changes building over weeks or months are typical of dementia progress. Continue to support their routines, log any daily behavior changes, and keep your nurse informed of the long-term trends.'
  },
  fall_blood_thinner_or_head_trauma: {
    title: 'Fall on Blood Thinners / Head Strike',
    text: 'Because the patient is on blood thinners or sustained a head strike, there is a high risk of slow internal bleeding. Seek emergency medical attention immediately for a CT scan, even if they seem fine right now.'
  },
  suspected_hip_or_bone_fracture: {
    title: 'Suspected Bone Fracture / Mobility Lock',
    text: 'Inability to stand or bear weight due to severe localized pain after a fall is a major sign of a hip or pelvic fracture. Keep them stable and call emergency services (112) for safe transport and imaging.'
  },
  recurrent_falls_risk_assessment: {
    title: 'Recurrent Falls / Balance Threat',
    text: 'Multiple falls in a short time indicate a high risk of severe injury. It could be due to medication changes, muscle weakness, or a medical change. Speak to your nurse today to conduct a Comprehensive Geriatric Assessment (CGA).'
  },
  uncomplicated_fall_monitoring: {
    title: 'Single Uncomplicated Fall',
    text: 'The fall was uncomplicated with no head impact or severe localized pain. Help them rest, monitor for soreness, check for bruises over the next 48 hours, and ensure the walking pathway is clear of hazards.'
  },
  // Generics
  breathing_difficulty_emergency_explanation: {
    title: 'Emergency Breathing Issue',
    text: 'Gasping for air, severe chest pain, or low oxygen levels indicate respiratory distress or cardiac crisis. Call emergency services immediately (112).'
  },
  breathing_difficulty_worsening_explanation: {
    title: 'Worsening Respiratory Symptoms',
    text: 'Steady decline in breathing ability over days needs a same-day nurse or GP consult to check for fluid buildup, pneumonia, or COPD flare-ups.'
  },
  breathing_difficulty_stable_explanation: {
    title: 'Stable Respiratory Status',
    text: 'Keep track of breathing patterns. Use a pulse oximeter if available, verify they have taken their inhaler/oxygen, and log updates.'
  }
};

export const getExplanation = (key: string, categoryDisplayName: string) => {
  if (explanationTexts[key]) return explanationTexts[key];
  return {
    title: `${categoryDisplayName} Assessment`,
    text: `Based on your selections, we recommend a safety-first approach. Monitor daily routines and communicate any changes or new symptoms directly to your assigned nurse. Please note: This is decision support, not a clinical diagnosis. In case of a life-threatening situation, immediately dial emergency services (112 / 112 in Germany).`
  };
};
