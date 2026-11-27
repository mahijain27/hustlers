import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes.js';
import { api } from '../../services/api.js';
import LoadingState from '../../components/shared/LoadingState.jsx';
import ErrorState from '../../components/shared/ErrorState.jsx';
import StatCard from '../../components/ui/StatCard.jsx';
import RiskBadge from '../../components/ui/RiskBadge.jsx';
import AlertCard from '../../components/ui/AlertCard.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import Table, { TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from '../../components/ui/Table.jsx';
import Icon from '../../components/ui/Icon.jsx';
import HeroBanner, { HeroButton } from '../../components/ui/HeroBanner.jsx';
import { ScanLine, History } from 'lucide-react';
import { shortId, riskLabel, reviewLabel, formatDate, initials } from '../../utils/rx.js';

const reportPath = (id) => ROUTES.PHARMACIST.SAFETY_REPORT.replace(':id', id);

function alertFor(p) {
  const top = (p.interactions || [])[0];
  if (top) {
    return {
      tone: top.severity === 'High' ? 'danger' : 'warning',
      title: `${top.severity} interaction`,
      subtitle: `${top.drug1} + ${top.drug2}`,
      actionLabel: 'Review interaction',
    };
  }
  return { tone: 'warning', title: 'Needs review', subtitle: `Risk score ${p.riskScore ?? '—'}/100`, actionLabel: 'Open report' };
}

function PharmacistDashboardPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [recent, setRecent] = useState([]);
  const [engine, setEngine] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, l] = await Promise.all([api.getPrescriptionStats(), api.listPrescriptions(8)]);
      setStats(s.stats);
      setAlerts(s.alerts || []);
      setRecent(l.items || []);
    } catch (e) {
      setError(e.message || 'Could not load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    // Wake the AI engine early so the first scan is quick
    api.getEngineStatus().then(setEngine).catch(() => setEngine({ online: false }));
  }, [load]);

  if (loading) return <LoadingState label="Loading pharmacist dashboard…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const pendingCount = stats?.pendingReviews ?? 0;

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-[1.6fr_1fr] gap-6">
        <HeroBanner
          eyebrow="Pharmacist overview"
          subtitle={
            stats?.totalScans
              ? `${pendingCount} prescription${pendingCount === 1 ? '' : 's'} need${pendingCount === 1 ? 's' : ''} your eyes. RxGuard has already read, verified and ranked them by risk.`
              : 'No scans yet. Upload your first prescription and RxGuard will read it, verify every medicine and flag risky combinations.'
          }
        >
          <HeroButton icon={ScanLine} onClick={() => navigate(ROUTES.PHARMACIST.SCAN)}>Start new scan</HeroButton>
          <HeroButton variant="ghost" icon={History} onClick={() => navigate(ROUTES.PHARMACIST.AUDIT)}>View audit log</HeroButton>
        </HeroBanner>

        {/* AI engine status */}
        <div className="rounded-[36px] bg-surface border border-border/70 shadow-soft p-6 flex flex-col">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-foreground">AI engine</h3>
            {engine == null ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-bold text-muted">
                <span className="w-1.5 h-1.5 rounded-full bg-border animate-pulse" /> Checking…
              </span>
            ) : engine.online ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-mint px-2.5 py-1 text-[11px] font-bold text-primary">
                <span className="w-1.5 h-1.5 rounded-full bg-success rx-ping" /> Online
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-peach px-2.5 py-1 text-[11px] font-bold text-danger">
                <span className="w-1.5 h-1.5 rounded-full bg-danger" /> Waking up
              </span>
            )}
          </div>
          <p className="mt-2 text-sm text-muted leading-relaxed">
            OCR → NER → spelling correction → drug validation → interaction model.
          </p>
          <div className="mt-auto pt-5 grid grid-cols-3 gap-2 text-sm">
            {[
              ['Drugs', engine?.drugs ?? '—'],
              ['Brands', engine?.brands ?? '—'],
              ['Interactions', engine?.knownInteractions ?? '—'],
            ].map(([k, v]) => (
              <div key={k} className="rounded-2xl bg-surface-muted px-3 py-2.5">
                <p className="text-[11px] text-muted">{k}</p>
                <p className="font-serif text-2xl leading-none mt-1 text-foreground">{v}</p>
              </div>
            ))}
          </div>
          {engine && !engine.online && (
            <p className="mt-3 text-xs text-muted">The free AI server sleeps when idle. It wakes in about a minute — refresh then.</p>
          )}
        </div>
      </div>

      {/* Stat tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon="receipt_long" label="Total scans" value={stats?.totalScans ?? 0} tone="info" />
        <StatCard icon="warning" label="High risk alerts" value={stats?.highRiskAlerts ?? 0} tone="danger" />
        <StatCard icon="pending_actions" label="Pending reviews" value={pendingCount} tone="lilac" />
        <StatCard icon="verified" label="Avg. OCR confidence" value={stats?.ocrAccuracy != null ? `${stats.ocrAccuracy}%` : '—'} tone="primary" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent prescriptions */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-end justify-between px-1">
            <div>
              <h3 className="font-serif text-3xl text-foreground leading-none">Recent prescriptions</h3>
              <p className="text-sm text-muted mt-1.5">Latest scans, newest first — click a row to open its report</p>
            </div>
            <button
              type="button"
              onClick={() => navigate(ROUTES.PHARMACIST.AUDIT)}
              className="text-sm font-semibold text-foreground underline decoration-accent decoration-4 underline-offset-4"
            >
              View all
            </button>
          </div>

          {recent.length === 0 ? (
            <Card className="!rounded-[32px] text-center py-12">
              <p className="font-serif text-2xl text-foreground">No prescriptions scanned yet</p>
              <p className="text-sm text-muted mt-2 mb-5">Your scans will show up here with their risk level.</p>
              <Button variant="primary" icon="qr_code_scanner" onClick={() => navigate(ROUTES.PHARMACIST.SCAN)}>Scan a prescription</Button>
            </Card>
          ) : (
            <Table>
              <TableHead>
                <TableHeaderCell>Date</TableHeaderCell>
                <TableHeaderCell>Patient</TableHeaderCell>
                <TableHeaderCell>Medicines</TableHeaderCell>
                <TableHeaderCell>Risk</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
              </TableHead>
              <TableBody>
                {recent.map((row) => {
                  const st = reviewLabel(row);
                  const clickable = row.status === 'analyzed';
                  return (
                    <TableRow
                      key={row.id}
                      className={clickable ? 'cursor-pointer' : 'opacity-70'}
                      onClick={clickable ? () => navigate(reportPath(row.id)) : undefined}
                      title={row.errorMessage || (clickable ? 'Open safety report' : '')}
                    >
                      <TableCell className="text-muted whitespace-nowrap">{formatDate(row.createdAt)}</TableCell>
                      <TableCell>
                        <span className="flex items-center gap-3 font-semibold text-foreground">
                          <span className="w-8 h-8 shrink-0 rounded-full bg-lilac text-[11px] font-bold flex items-center justify-center">
                            {initials(row.patientName)}
                          </span>
                          {row.patientName}
                        </span>
                      </TableCell>
                      <TableCell className="text-muted max-w-[180px] truncate">{row.medicines?.join(', ') || '—'}</TableCell>
                      <TableCell>{row.status === 'analyzed' ? <RiskBadge level={row.riskLevel}>{riskLabel(row.riskLevel)}</RiskBadge> : '—'}</TableCell>
                      <TableCell>
                        <span className={`inline-flex items-center gap-1.5 text-[11px] font-bold whitespace-nowrap ${st.tone}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                          {st.text}
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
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
            <span className="text-xs font-bold text-muted">{alerts.length} open</span>
          </div>
          {alerts.length === 0 ? (
            <div className="rounded-2xl bg-mint/70 p-5 text-center">
              <Icon name="check_circle" size={22} className="mx-auto text-primary" />
              <p className="mt-2 text-sm font-bold text-foreground">No open alerts</p>
              <p className="text-xs text-foreground/60 mt-1">Risky prescriptions you scan will appear here until you review them.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {alerts.map((p) => {
                const a = alertFor(p);
                return (
                  <AlertCard
                    key={p.id}
                    tone={a.tone}
                    title={a.title}
                    subtitle={a.subtitle}
                    patient={`${p.patientName} (${shortId(p.id)})`}
                    actionLabel={a.actionLabel}
                    onAction={() => navigate(reportPath(p.id))}
                  />
                );
              })}
            </div>
          )}
          <Button variant="secondary" className="w-full mt-5" onClick={() => navigate(ROUTES.PHARMACIST.AUDIT)}>
            View all prescriptions
          </Button>
        </Card>
      </div>
    </section>
  );
}

export default PharmacistDashboardPage;
