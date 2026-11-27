import React from 'react';
import { ROUTES } from '../constants/routes.js';
import AppShell from './AppShell.jsx';

const nav = [
  { to: ROUTES.PHARMACIST.DASHBOARD, label: 'Dashboard', icon: 'dashboard' },
  { to: ROUTES.PHARMACIST.SCAN, label: 'Scan', icon: 'qr_code_scanner' },
  { to: ROUTES.PHARMACIST.AUDIT, label: 'Audit Log', icon: 'fact_check' },
  { to: ROUTES.PHARMACIST.SETTINGS, label: 'Settings', icon: 'settings' },
];

function PharmacistLayout() {
  return (
    <AppShell
      portal="Pharmacist Portal"
      nav={nav}
      settingsPath={ROUTES.PHARMACIST.SETTINGS}
      searchPlaceholder="Search prescriptions, patients, logs…"
      tip={{ title: 'Scan smarter', text: 'Hold the prescription flat in good light for the best OCR accuracy.' }}
    />
  );
}

export default PharmacistLayout;
