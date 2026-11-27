import React from 'react';
import { ROUTES } from '../constants/routes.js';
import AppShell from './AppShell.jsx';

const nav = [
  { to: ROUTES.PATIENT.DASHBOARD, label: 'Dashboard', icon: 'dashboard' },
  { to: ROUTES.PATIENT.SCHEDULE, label: 'Medications', icon: 'medication' },
  { to: ROUTES.PATIENT.PRESCRIPTIONS, label: 'Prescriptions', icon: 'history' },
  { to: ROUTES.PATIENT.SCAN, label: 'Check a prescription', icon: 'qr_code_scanner' },
  { to: ROUTES.PATIENT.SETTINGS, label: 'Settings', icon: 'settings' },
];

function PatientLayout() {
  return (
    <AppShell
      portal="Patient Portal"
      nav={nav}
      settingsPath={ROUTES.PATIENT.SETTINGS}
      searchPlaceholder="Search your medicines…"
      tip={{ title: 'Never miss a dose', text: 'Ask your doctor or pharmacist to add your email to your prescription — it then shows up here.' }}
    />
  );
}

export default PatientLayout;
