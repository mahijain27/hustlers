import { ROUTES } from '../constants/routes.js';

/** Where a role's links should point (report, scan, dashboard…). */
export const reportPath = (role, id) =>
  ({ doctor: ROUTES.DOCTOR.REPORT, patient: ROUTES.PATIENT.REPORT }[role] || ROUTES.PHARMACIST.SAFETY_REPORT).replace(':id', id);

export const scanPath = (role) => ({ doctor: ROUTES.DOCTOR.SCAN, patient: ROUTES.PATIENT.SCAN }[role] || ROUTES.PHARMACIST.SCAN);

export const dashboardPath = (role) =>
  ({ doctor: ROUTES.DOCTOR.DASHBOARD, patient: ROUTES.PATIENT.DASHBOARD }[role] || ROUTES.PHARMACIST.DASHBOARD);

export const listPath = (role) =>
  ({ doctor: ROUTES.DOCTOR.PATIENTS, patient: ROUTES.PATIENT.PRESCRIPTIONS }[role] || ROUTES.PHARMACIST.AUDIT);

export const schedulePath = () => ROUTES.PATIENT.SCHEDULE;
