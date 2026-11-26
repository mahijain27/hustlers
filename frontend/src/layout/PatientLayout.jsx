import React from 'react';
import { ROUTES } from '../constants/routes.js';
import AppShell from './AppShell.jsx';

const nav = [
  { to: ROUTES.PATIENT.DASHBOARD, label: 'Dashboard', icon: 'dashboard' },
  { to: ROUTES.PATIENT.SCHEDULE, label: 'Medications', icon: 'medication' },
  { to: ROUTES.PATIENT.PRESCRIPTIONS, label: 'History', icon: 'history' },
];

function PatientLayout() {
  return (
    <AppShell
      portal="Patient Portal"
      nav={nav}
      searchPlaceholder="Search your medicines…"
      tip={{ title: 'Never miss a dose', text: 'Your schedule updates automatically after every new prescription.' }}
    />
  );
}

export default PatientLayout;
