import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes.js';
import LoadingState from '../../components/shared/LoadingState.jsx';
import ErrorState from '../../components/shared/ErrorState.jsx';
import EmptyState from '../../components/shared/EmptyState.jsx';
import StatCard from '../../components/ui/StatCard.jsx';
import RiskBadge from '../../components/ui/RiskBadge.jsx';
import AlertCard from '../../components/ui/AlertCard.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import Table, { TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from '../../components/ui/Table.jsx';
import Icon from '../../components/ui/Icon.jsx';
import HeroBanner, { HeroButton } from '../../components/ui/HeroBanner.jsx';
import { ScanLine, History } from 'lucide-react';

const mockDashboardData = {
  stats: {
    totalScans: { value: '1,284', trend: '+12%' },
    highRiskAlerts: { value: '12', trend: '+5%' },
    pendingReviews: { value: '45', trend: '-8%' },
    ocrAccuracy: { value: '99.2%', trend: '+0.1%' },
  },
  recentPrescriptions: [
    {
      id: '#RX-9921',
      date: '2023-10-24',
      patient: 'John Doe',
      risk: 'High Risk',
      riskLevel: 'high',
      status: 'Pending',
    },
  ],
  criticalAlerts: [
    {
      tone: 'danger',
      title: 'Interaction Detected',
      subtitle: 'Warfarin + Aspirin',
      patient: 'John Doe (#RX-9921)',
      actionLabel: 'Review interaction',
    },
    {
      tone: 'primary',
      title: 'Dosage Warning',
      subtitle: 'Lisinopril 80mg (High)',
      patient: 'Jane Smith (#RX-9920)',
      actionLabel: 'Verify dosage',
    },
    {
      tone: 'warning',
      title: 'Duplicate Therapy',
      subtitle: 'Statin overlap detected',
      patient: 'Robert Brown (#RX-9919)',
      actionLabel: 'Manage conflict',
    },
  ],
};

function PharmacistDashboardPage() {
  const [loading] = useState(false);
  const [error] = useState(null);
  const [data] = useState(mockDashboardData);
  const navigate = useNavigate();

  let content;
  if (loading) {
    content = <LoadingState label="Loading pharmacist dashboard…" />;
  } else if (error) {
    content = (
      <ErrorState
        message="We couldn't load the latest prescription activity."
        onRetry={null}
      />
    );
  } else if (!data) {
    content = (
      <EmptyState
        title="No dashboard data yet"
        description="Once RxGuard AI is connected to your pharmacy system, real-time prescription and risk summaries will appear here."
      />
    );
  } else {
    content = (
      <div className="space-y-6">
        <div className="grid grid-cols-1 xl:grid-cols-[1.6fr_1fr] gap-6">
          <HeroBanner
            eyebrow="Pharmacist overview"
            subtitle="12 prescriptions need your eyes today. RxGuard has already read, verified and ranked them by risk."
          >
            <HeroButton icon={ScanLine} onClick={() => navigate(ROUTES.PHARMACIST.SCAN)}>Start new scan</HeroButton>
            <HeroButton variant="ghost" icon={History} onClick={() => navigate(ROUTES.PHARMACIST.AUDIT)}>View audit log</HeroButton>
          </HeroBanner>

          {/* AI engine status */}
          <div className="rounded-[36px] bg-surface border border-border/70 shadow-soft p-6 flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-foreground">AI engine</h3>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-mint px-2.5 py-1 text-[11px] font-bold text-primary">
                <span className="w-1.5 h-1.5 rounded-full bg-success rx-ping" /> Live
              </span>
            </div>
            <div className="mt-5 flex items-end gap-2">
              <p className="font-serif text-6xl leading-none text-foreground">240</p>
              <p className="text-sm text-muted pb-1.5">ms avg. response</p>
            </div>
            {/* mini bar chart */}
            <div className="mt-5 flex items-end gap-1.5 h-16" aria-hidden="true">
              {[38, 52, 44, 70, 58, 64, 48, 80, 62, 74, 56, 68].map((h, i) => (
                <span key={i} className={`flex-1 rounded-full ${i === 7 ? 'bg-accent' : 'bg-mint'}`} style={{ height: `${h}%` }} />
              ))}
            </div>
            <div className="mt-auto pt-5 grid grid-cols-2 gap-2 text-sm">
              {[['OCR engine', 'Online'], ['Interaction DB', 'Synced']].map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-surface-muted px-3 py-2.5">
                  <p className="text-[11px] text-muted">{k}</p>
                  <p className="font-bold text-success">{v}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Stat tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon="receipt_long" label="Total scans" value={data.stats.totalScans.value} chipLabel={data.stats.totalScans.trend} tone="info" />
          <StatCard icon="warning" label="High risk alerts" value={data.stats.highRiskAlerts.value} chipLabel={data.stats.highRiskAlerts.trend} tone="danger" />
          <StatCard icon="pending_actions" label="Pending reviews" value={data.stats.pendingReviews.value} chipLabel={data.stats.pendingReviews.trend} tone="lilac" />
          <StatCard icon="verified" label="OCR accuracy" value={data.stats.ocrAccuracy.value} chipLabel={data.stats.ocrAccuracy.trend} tone="primary" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent prescriptions */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-end justify-between px-1">
              <div>
                <h3 className="font-serif text-3xl text-foreground leading-none">Recent prescriptions</h3>
                <p className="text-sm text-muted mt-1.5">Latest scans, newest first</p>
              </div>
              <button type="button" className="text-sm font-semibold text-foreground underline decoration-accent decoration-4 underline-offset-4">
                View all
              </button>
            </div>
            <Table>
              <TableHead>
                <TableHeaderCell>ID</TableHeaderCell>
                <TableHeaderCell>Date</TableHeaderCell>
                <TableHeaderCell>Patient</TableHeaderCell>
                <TableHeaderCell>Risk level</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
              </TableHead>
              <TableBody>
                {data.recentPrescriptions.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-mono text-xs text-muted">{row.id}</TableCell>
                    <TableCell className="text-muted">{row.date}</TableCell>
                    <TableCell>
                      <span className="flex items-center gap-3 font-semibold text-foreground">
                        <span className="w-8 h-8 rounded-full bg-lilac text-[11px] font-bold flex items-center justify-center">
                          {row.patient.split(' ').map((n) => n[0]).join('')}
                        </span>
                        {row.patient}
                      </span>
                    </TableCell>
                    <TableCell><RiskBadge level={row.riskLevel}>{row.risk}</RiskBadge></TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-bold text-warning">
                        <span className="w-1.5 h-1.5 rounded-full bg-warning" />
                        {row.status}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Critical alerts */}
          <Card className="!rounded-[32px]">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-bold flex items-center gap-2 text-foreground">
                <span className="w-8 h-8 rounded-xl bg-peach text-danger flex items-center justify-center">
                  <Icon name="notification_important" size={16} />
                </span>
                Critical alerts
              </h3>
              <span className="text-xs font-bold text-muted">{data.criticalAlerts.length} open</span>
            </div>
            <div className="space-y-3">
              {data.criticalAlerts.map((alert) => (
                <AlertCard key={alert.subtitle} tone={alert.tone} title={alert.title} subtitle={alert.subtitle} patient={alert.patient} actionLabel={alert.actionLabel} />
              ))}
            </div>
            <Button variant="secondary" className="w-full mt-5">View all alerts</Button>
          </Card>
        </div>
      </div>
    );
  }

  return <section>{content}</section>;
}

export default PharmacistDashboardPage;

