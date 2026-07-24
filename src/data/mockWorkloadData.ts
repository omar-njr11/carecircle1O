import { PartnerAgency, Nurse, FamilyNurseAssignment, ActivityFeedItem } from '../types';

export const seedAgencies: PartnerAgency[] = [
  {
    id: 'agency_berlin',
    legalName: 'Pflegedienst Pflegering Berlin GmbH',
    versorgungsvertragRef: 'VV-BE-2024-8841',
    address: 'Kaufmannstraße 14, 10115 Berlin',
    contactPerson: 'Dr. Markus Weber',
    status: 'Active'
  },
  {
    id: 'agency_munich',
    legalName: 'Bayerischer Pflegedienst Hertz Bayern',
    versorgungsvertragRef: 'VV-BY-2025-1102',
    address: 'Leopoldstraße 88, 80802 München',
    contactPerson: 'Sabine Hoffmann',
    status: 'Active'
  },
  {
    id: 'agency_hamburg',
    legalName: 'Hanseatische Hauskrankenpflege e.K.',
    versorgungsvertragRef: 'VV-HH-2024-4421',
    address: 'Hafenstraße 4, 20359 Hamburg',
    contactPerson: 'Jan-Hendrik Petersen',
    status: 'Active'
  }
];

export const seedNurses: Nurse[] = [
  {
    id: 'sarah_nurse',
    partnerAgencyId: 'agency_berlin',
    name: 'Nurse Sarah Jenkins, RN',
    licenseNumber: 'DE-RN-883920',
    trainingStatus: 'completed',
    active: true,
    email: 'sarah.jenkins@pflegering-berlin.de',
    phone: '+49 30 5551 8820'
  },
  {
    id: 'anna_nurse',
    partnerAgencyId: 'agency_berlin',
    name: 'Nurse Anna Schmidt, RN',
    licenseNumber: 'DE-RN-992104',
    trainingStatus: 'completed',
    active: true,
    email: 'anna.schmidt@pflegering-berlin.de',
    phone: '+49 30 5551 8821'
  },
  {
    id: 'clara_nurse',
    partnerAgencyId: 'agency_berlin',
    name: 'Nurse Clara Fischer, RN',
    licenseNumber: 'DE-RN-774012',
    trainingStatus: 'completed',
    active: true,
    email: 'clara.fischer@pflegering-berlin.de',
    phone: '+49 30 5551 8822'
  },
  {
    id: 'ben_nurse',
    partnerAgencyId: 'agency_munich',
    name: 'Nurse Ben Gruber, RN',
    licenseNumber: 'DE-RN-551092',
    trainingStatus: 'completed',
    active: true,
    email: 'ben.gruber@hertz-bayern.de',
    phone: '+49 89 4432 1092'
  },
  {
    id: 'elena_nurse',
    partnerAgencyId: 'agency_munich',
    name: 'Nurse Elena Wagner, RN',
    licenseNumber: 'DE-RN-662319',
    trainingStatus: 'completed',
    active: true,
    email: 'elena.wagner@hertz-bayern.de',
    phone: '+49 89 4432 1093'
  },
  {
    id: 'jan_nurse',
    partnerAgencyId: 'agency_hamburg',
    name: 'Nurse Jan Meyer, RN',
    licenseNumber: 'DE-RN-338291',
    trainingStatus: 'completed',
    active: true,
    email: 'jan.meyer@hansepflege.de',
    phone: '+49 40 8821 0091'
  }
];

export const seedAssignments: FamilyNurseAssignment[] = [
  {
    id: 'assign_1',
    familyId: 'johnes_family',
    familyName: 'Johnes Family (Clara Johnes, 78)',
    nurseId: 'sarah_nurse',
    partnerAgencyId: 'agency_berlin',
    assignedAt: '2026-01-15T09:00:00Z',
    status: 'active'
  },
  {
    id: 'assign_2',
    familyId: 'muller_family',
    familyName: 'Müller Family (Hans Müller, 82)',
    nurseId: 'sarah_nurse',
    partnerAgencyId: 'agency_berlin',
    assignedAt: '2026-02-01T10:00:00Z',
    status: 'active'
  },
  {
    id: 'assign_3',
    familyId: 'fischer_family',
    familyName: 'Fischer Family (Greta Fischer, 85)',
    nurseId: 'anna_nurse',
    partnerAgencyId: 'agency_berlin',
    assignedAt: '2026-03-10T11:00:00Z',
    status: 'active'
  },
  {
    id: 'assign_4',
    familyId: 'weber_family',
    familyName: 'Weber Family (Kurt Weber, 80)',
    nurseId: 'clara_nurse',
    partnerAgencyId: 'agency_berlin',
    assignedAt: '2026-04-05T08:30:00Z',
    status: 'active'
  },
  {
    id: 'assign_5',
    familyId: 'becker_family',
    familyName: 'Becker Family (Ursula Becker, 79)',
    nurseId: 'ben_nurse',
    partnerAgencyId: 'agency_munich',
    assignedAt: '2026-02-20T14:00:00Z',
    status: 'active'
  },
  {
    id: 'assign_6',
    familyId: 'schneider_family',
    familyName: 'Schneider Family (Otto Schneider, 88)',
    nurseId: 'elena_nurse',
    partnerAgencyId: 'agency_munich',
    assignedAt: '2026-03-01T11:15:00Z',
    status: 'active'
  },
  {
    id: 'assign_7',
    familyId: 'hansen_family',
    familyName: 'Hansen Family (Martha Hansen, 81)',
    nurseId: 'jan_nurse',
    partnerAgencyId: 'agency_hamburg',
    assignedAt: '2026-01-28T16:00:00Z',
    status: 'active'
  }
];

export const seedActivityFeed: ActivityFeedItem[] = [
  {
    id: 'act_1',
    nurseName: 'Nurse Sarah Jenkins',
    actionType: 'care_log_ack',
    description: 'acknowledged morning medication log for Johnes Family',
    familyId: 'johnes_family',
    familyName: 'Johnes Family',
    timestamp: new Date(Date.now() - 2 * 60 * 1000).toISOString() // 2 min ago
  },
  {
    id: 'act_2',
    nurseName: 'Nurse Ben Gruber',
    actionType: 'triage_response',
    description: 'responded to triage alert regarding mild fever for Becker Family',
    familyId: 'becker_family',
    familyName: 'Becker Family',
    timestamp: new Date(Date.now() - 5 * 60 * 1000).toISOString() // 5 min ago
  },
  {
    id: 'act_3',
    nurseName: 'Nurse Clara Fischer',
    actionType: 'family_assigned',
    description: 'assigned as primary nurse for Weber Family',
    familyId: 'weber_family',
    familyName: 'Weber Family',
    timestamp: new Date(Date.now() - 60 * 60 * 1000).toISOString() // 1 hour ago
  },
  {
    id: 'act_4',
    nurseName: 'Nurse Anna Schmidt',
    actionType: 'care_log_ack',
    description: 'reviewed vital signs entry for Fischer Family with note "looks okay"',
    familyId: 'fischer_family',
    familyName: 'Fischer Family',
    timestamp: new Date(Date.now() - 2 * 3600 * 1000).toISOString() // 2 hours ago
  },
  {
    id: 'act_5',
    nurseName: 'Nurse Elena Wagner',
    actionType: 'message_sent',
    description: 'sent follow-up guidance on blood pressure logging',
    familyId: 'schneider_family',
    familyName: 'Schneider Family',
    timestamp: new Date(Date.now() - 3 * 3600 * 1000).toISOString() // 3 hours ago
  }
];
