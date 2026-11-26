import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes.js';
import LoadingState from '../../components/shared/LoadingState.jsx';
import ErrorState from '../../components/shared/ErrorState.jsx';
import EmptyState from '../../components/shared/EmptyState.jsx';
import StatCard from '../../components/ui/StatCard.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Table, { TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from '../../components/ui/Table.jsx';
import RiskBadge from '../../components/ui/RiskBadge.jsx';
import Icon from '../../components/ui/Icon.jsx';
import HeroBanner, { HeroButton } from '../../components/ui/HeroBanner.jsx';
import { Stethoscope, UserSearch } from 'lucide-react';

const mockDoctorData = {
  stats: {
    totalPatients: { value: '412', trend: '+3' },
    prescriptions: { value: '89', trend: '-2' },
    highRisk: { value: '4', trend: '+1' },
    refills: { value: '12', trend: '0' },
  },
  recentPatients: [
    { id: 'PT-8829-X', name: 'John Doe', lastVisit: 'Today, 09:30 AM', risk: 'High', status: 'Review Needed' },
    { id: 'PT-8830-Y', name: 'Jane Smith', lastVisit: 'Yesterday', risk: 'Low', status: 'Stabilized' },
    { id: 'PT-8831-Z', name: 'Robert Brown', lastVisit: 'Oct 21, 2023', risk: 'Medium', status: 'Monitoring' },
  ]
};

function DoctorDashboardPage() {
  const [loading] = useState(false);
  const [error] = useState(null);
  const [data] = useState(mockDoctorData);
  const navigate = useNavigate();

  let content;
  if (loading) {
    content = <LoadingState label="Loading clinical dashboard…" />;
  } else if (error) {
    content = (
      <ErrorState
        message="We couldn't load current patient and risk metrics."
        onRetry={null}
      />
    );
  } else if (!data) {
    content = (
      <EmptyState
        title="No clinical analytics yet"
        description="Once connected to your EMR, real‑time prescribing and risk trends will appear here."
      />
    );
  } else {
    content = (
      <div className="space-y-6">
        <HeroBanner
          eyebrow="Clinical dashboard"
          prefix="Dr. "
          subtitle="4 patients are flagged high-risk this week. Review them first, then check any new combinations before prescribing."
        >
          <HeroButton icon={Stethoscope} onClick={() => navigate(ROUTES.DOCTOR.CHECKER)}>New prescription</HeroButton>
          <HeroButton variant="ghost" icon={UserSearch} onClick={() => navigate(ROUTES.DOCTOR.PATIENTS)}>Find patient</HeroButton>
        </HeroBanner>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon="group" label="Active patients" value={data.stats.totalPatients.value} chipLabel={data.stats.totalPatients.trend} tone="info" />
          <StatCard icon="receipt_long" label="Prescriptions written" value={data.stats.prescriptions.value} chipLabel={data.stats.prescriptions.trend} tone="primary" />
          <StatCard icon="warning" label="High risk alerts" value={data.stats.highRisk.value} chipLabel={data.stats.highRisk.trend} tone="danger" />
          <StatCard icon="refresh" label="Refill requests" value={data.stats.refills.value} chipLabel={data.stats.refills.trend} tone="lilac" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-end justify-between px-1">
              <div>
                <h3 className="font-serif text-3xl text-foreground leading-none">Recent patient activity</h3>
                <p className="text-sm text-muted mt-1.5">Visits and risk changes from the last 7 days</p>
              </div>
              <button type="button" className="text-sm font-semibold text-foreground underline decoration-accent decoration-4 underline-offset-4">
                View all
              </button>
            </div>
            <Table>
              <TableHead>
                <TableHeaderCell>Patient</TableHeaderCell>
                <TableHeaderCell>Last visit</TableHeaderCell>
                <TableHeaderCell>Risk profile</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
              </TableHead>
              <TableBody>
                {data.recentPatients.map((row, i) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <span className="flex items-center gap-3">
                        <span className={`w-9 h-9 rounded-full text-[11px] font-bold flex items-center justify-center ${['bg-lilac', 'bg-sky', 'bg-mint'][i % 3]}`}>
                          {row.name.split(' ').map((n) => n[0]).join('')}
                        </span>
                        <span>
                          <span className="block font-semibold text-foreground">{row.name}</span>
                          <span className="block font-mono text-[11px] text-muted">{row.id}</span>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell className="text-muted">{row.lastVisit}</TableCell>
                    <TableCell>
                      <RiskBadge level={row.risk === 'High' ? 'high' : row.risk === 'Medium' ? 'medium' : 'low'}>{row.risk} risk</RiskBadge>
                    </TableCell>
                    <TableCell>
                      <span className={`inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-bold ${row.status === 'Review Needed' ? 'text-warning' : 'text-success'}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${row.status === 'Review Needed' ? 'bg-warning' : 'bg-success'}`} />
                        {row.status}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Quick interaction check teaser */}
          <div className="relative overflow-hidden rounded-[32px] bg-lilac p-6 flex flex-col">
            <svg className="absolute -right-10 -top-10 w-48 h-48 text-white/60 dark:text-white/5" viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <span className="relative w-10 h-10 rounded-2xl bg-white/80 dark:bg-white/10 text-[#6b54c9] flex items-center justify-center">
              <Icon name="pill" size={18} />
            </span>
            <h3 className="relative mt-6 font-serif text-3xl leading-[1.05] text-foreground">
              Two medicines, <span className="font-serif-italic">one quick check.</span>
            </h3>
            <p className="relative mt-3 text-sm text-foreground/60 leading-relaxed">
              Database lookup first, ML prediction as backup — severity in under a second.
            </p>
            <div className="relative mt-5 flex flex-wrap gap-2">
              {['Warfarin', 'Aspirin', 'Metformin'].map((d) => (
                <span key={d} className="rounded-full bg-white/80 dark:bg-white/10 px-3 py-1 text-xs font-semibold text-foreground">{d}</span>
              ))}
            </div>
            <Button variant="primary" icon="medical_services" className="relative mt-6 w-full" onClick={() => navigate(ROUTES.DOCTOR.CHECKER)}>
              Open checker
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <section>{content}</section>;
}

export default DoctorDashboardPage;

