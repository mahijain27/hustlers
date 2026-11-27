import React from 'react';
import { ROUTES } from '../constants/routes.js';
import AppShell from './AppShell.jsx';

const nav = [
  { to: ROUTES.DOCTOR.DASHBOARD, label: 'Dashboard', icon: 'dashboard' },
  { to: ROUTES.DOCTOR.PRESCRIBE, label: 'Write prescription', icon: 'prescriptions' },
  { to: ROUTES.DOCTOR.PATIENTS, label: 'Patients', icon: 'group' },
  { to: ROUTES.DOCTOR.CHECKER, label: 'Interaction Checker', icon: 'pill' },
  { to: ROUTES.DOCTOR.SETTINGS, label: 'Settings', icon: 'settings' },
];

function DoctorLayout() {
  return (
    <AppShell
      portal="Doctor Portal"
      nav={nav}
      settingsPath={ROUTES.DOCTOR.SETTINGS}
      searchPlaceholder="Search patients, emails or medicines…"
      tip={{ title: 'Check before you prescribe', text: 'Run any new combination through the Interaction Checker in seconds.' }}
    />
  );
}

export default DoctorLayout;
