import { CareChecklistTemplate } from '../types';

export const createDefaultChecklistTemplates = (familyId: string = 'johnes_family'): CareChecklistTemplate[] => [
  {
    id: `tpl_morning_${familyId}`,
    family_id: familyId,
    title: 'Morning Routine',
    time_of_day: 'morning',
    time: '08:00',
    sort_order: 1,
    items: [
      {
        id: 'm_med_1',
        label: 'Give morning medication',
        entry_type: 'medication',
        auto_log_text: 'Morning medication administered',
        is_custom: false,
        is_active: true,
        sort_order: 1
      },
      {
        id: 'm_act_1',
        label: 'Prepare breakfast',
        entry_type: 'activity',
        auto_log_text: 'Breakfast prepared & served',
        is_custom: false,
        is_active: true,
        sort_order: 2
      },
      {
        id: 'm_vit_1',
        label: 'Check blood pressure (if device available)',
        entry_type: 'vitals',
        auto_log_text: 'Blood pressure checked',
        is_custom: false,
        is_active: true,
        sort_order: 3
      },
      {
        id: 'm_act_2',
        label: 'Morning walk / movement',
        entry_type: 'activity',
        auto_log_text: 'Morning walk & movement completed',
        is_custom: false,
        is_active: true,
        sort_order: 4
      },
      {
        id: 'm_hyd_1',
        label: 'Water intake (glass of water)',
        entry_type: 'hydration',
        auto_log_text: 'Water intake recorded (1 glass)',
        is_custom: false,
        is_active: true,
        sort_order: 5
      }
    ]
  },
  {
    id: `tpl_afternoon_${familyId}`,
    family_id: familyId,
    title: 'Afternoon Routine',
    time_of_day: 'afternoon',
    time: '13:00',
    sort_order: 2,
    items: [
      {
        id: 'a_med_1',
        label: 'Give midday medication',
        entry_type: 'medication',
        auto_log_text: 'Midday medication administered',
        is_custom: false,
        is_active: true,
        sort_order: 1
      },
      {
        id: 'a_act_1',
        label: 'Prepare lunch',
        entry_type: 'activity',
        auto_log_text: 'Lunch prepared & served',
        is_custom: false,
        is_active: true,
        sort_order: 2
      },
      {
        id: 'a_act_2',
        label: 'Light exercise / stretching',
        entry_type: 'activity',
        auto_log_text: 'Light exercise & stretching session completed',
        is_custom: false,
        is_active: true,
        sort_order: 3
      }
    ]
  },
  {
    id: `tpl_evening_${familyId}`,
    family_id: familyId,
    title: 'Evening Routine',
    time_of_day: 'evening',
    time: '19:00',
    sort_order: 3,
    items: [
      {
        id: 'e_med_1',
        label: 'Give evening medication',
        entry_type: 'medication',
        auto_log_text: 'Evening medication administered',
        is_custom: false,
        is_active: true,
        sort_order: 1
      },
      {
        id: 'e_act_1',
        label: 'Prepare dinner',
        entry_type: 'activity',
        auto_log_text: 'Dinner prepared & served',
        is_custom: false,
        is_active: true,
        sort_order: 2
      },
      {
        id: 'e_act_2',
        label: 'Evening hygiene routine',
        entry_type: 'activity',
        auto_log_text: 'Evening hygiene routine completed',
        is_custom: false,
        is_active: true,
        sort_order: 3
      },
      {
        id: 'e_act_3',
        label: 'Sleep preparation',
        entry_type: 'activity',
        auto_log_text: 'Sleep preparation routine completed',
        is_custom: false,
        is_active: true,
        sort_order: 4
      }
    ]
  }
];
