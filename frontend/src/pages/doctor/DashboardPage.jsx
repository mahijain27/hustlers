import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes.js';
import { api } from '../../services/api.js';
import LoadingState from '../../components/shared/LoadingState.jsx';
import ErrorState from '../../components/shared/ErrorState.jsx';
import StatCard from '../../components/ui/StatCard.jsx';
import RiskBadge from '../../components/ui/RiskBadge.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import Table, { TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from '../../components/ui/Table.jsx';
import Icon from '../../components/ui/Icon.jsx';
import HeroBanner, { HeroButton } from '../../components/ui/HeroBanner.jsx';
import { Stethoscope, UserSearch } from 'lucide-react';
import { riskLabel, reviewLabel, formatDate, initials } from '../../utils/rx.js';
import { reportPath } from '../../utils/roleRoutes.js';

function DoctorDashboardPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [s, l] = await Promise.all([api.getPrescriptionStats(), api.listPrescriptions(8)]);
      setStats(s.stats);
      setRecent(l.items || []);
    } catch (e) {
      setError(e.message || 'Could not load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState label="Loading clinical dashboard…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const highRisk = stats?.highRiskAlerts ?? 0;

  return (
    <section className="space-y-6">
      <HeroBanner
        eyebrow="Clinical dashboard"
        prefix="Dr. "
        subtitle={
          stats?.totalScans
            ? `${highRisk} prescription${highRisk === 1 ? ' is' : 's are'} flagged high-risk. Review those first, then check new combinations before prescribing.`
            : 'Write your first prescription — RxGuard checks every combination for interactions before you send it.'
        }
      >
        <HeroButton icon={Stethoscope} onClick={() => navigate(ROUTES.DOCTOR.PRESCRIBE)}>New prescription</HeroButton>
        <HeroButton variant="ghost" icon={UserSearch} onClick={() => navigate(ROUTES.DOCTOR.PATIENTS)}>Find patient</HeroButton>
      </HeroBanner>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon="group" label="Patients" value={stats?.patients ?? 0} tone="info" />
        <StatCard icon="receipt_long" label="Prescriptions" value={stats?.totalScans ?? 0} tone="primary" />
        <StatCard icon="warning" label="High risk" value={highRisk} tone="danger" />
        <StatCard icon="pending_actions" label="Awaiting review" value={stats?.pendingReviews ?? 0} tone="lilac" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-end justify-between px-1">
            <div>
              <h3 className="font-serif text-3xl text-foreground leading-none">Recent patient activity</h3>
              <p className="text-sm text-muted mt-1.5">Your latest prescriptions — click a row to open it</p>
            </div>
            <button
              type="button"
              onClick={() => navigate(ROUTES.DOCTOR.PATIENTS)}
              className="text-sm font-semibold text-foreground underline decoration-accent decoration-4 underline-offset-4"
            >
              View all
            </button>
          </div>
          {recent.length === 0 ? (
            <Card className="!rounded-[32px] text-center py-12">
              <p className="font-serif text-2xl text-foreground">No prescriptions yet</p>
              <p className="text-sm text-muted mt-2 mb-5">Write or scan one and it will appear here.</p>
              <div className="flex justify-center gap-3">
                <Button variant="primary" icon="prescriptions" onClick={() => navigate(ROUTES.DOCTOR.PRESCRIBE)}>Write prescription</Button>
                <Button variant="secondary" icon="qr_code_scanner" onClick={() => navigate(ROUTES.DOCTOR.SCAN)}>Scan a photo</Button>
              </div>
            </Card>
          ) : (
            <Table>
              <TableHead>
                <TableHeaderCell>Patient</TableHeaderCell>
                <TableHeaderCell>Date</TableHeaderCell>
                <TableHeaderCell>Medicines</TableHeaderCell>
                <TableHeaderCell>Risk</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
              </TableHead>
              <TableBody>
                {recent.map((row, i) => {
                  const st = reviewLabel(row);
                  const ok = row.status === 'analyzed';
                  return (
                    <TableRow
                      key={row.id}
                      className={ok ? 'cursor-pointer' : 'opacity-70'}
                      onClick={ok ? () => navigate(reportPath('doctor', row.id)) : undefined}
                      title={row.errorMessage || ''}
                    >
                      <TableCell>
                        <span className="flex items-center gap-3">
                          <span className={`w-9 h-9 shrink-0 rounded-full text-[11px] font-bold flex items-center justify-center ${['bg-lilac', 'bg-sky', 'bg-mint'][i % 3]}`}>
                            {initials(row.patientName)}
                          </span>
                          <span>
                            <span className="block font-semibold text-foreground">{row.patientName}</span>
                            <span className="block text-[11px] text-muted">{row.patientEmail || (row.source === 'written' ? 'Written' : 'Scanned')}</span>
                          </span>
                        </span>
                      </TableCell>
                      <TableCell className="text-muted whitespace-nowrap">{formatDate(row.createdAt)}</TableCell>
                      <TableCell className="text-muted max-w-[200px] truncate">{row.medicines?.join(', ') || '—'}</TableCell>
                      <TableCell>{ok ? <RiskBadge level={row.riskLevel}>{riskLabel(row.riskLevel)}</RiskBadge> : '—'}</TableCell>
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
            Any medicines, <span className="font-serif-italic">one quick check.</span>
          </h3>
          <p className="relative mt-3 text-sm text-foreground/60 leading-relaxed">
            Search 2.5 lakh Indian brands and 1,700 generics. Known-interaction database first, Mahi's ML model as backup.
          </p>
          <Button variant="primary" icon="medical_services" className="relative mt-6 w-full" onClick={() => navigate(ROUTES.DOCTOR.CHECKER)}>
            Open checker
          </Button>
        </div>
      </div>
    </section>
  );
}

export default DoctorDashboardPage;
