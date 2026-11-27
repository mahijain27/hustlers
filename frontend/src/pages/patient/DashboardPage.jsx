import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes.js';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import LoadingState from '../../components/shared/LoadingState.jsx';
import ErrorState from '../../components/shared/ErrorState.jsx';
import StatCard from '../../components/ui/StatCard.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import Icon from '../../components/ui/Icon.jsx';
import HeroBanner, { HeroButton } from '../../components/ui/HeroBanner.jsx';
import { ScanLine, CalendarClock } from 'lucide-react';
import { reportPath } from '../../utils/roleRoutes.js';

const SLOT_LABEL = { morning: 'Morning', afternoon: 'Afternoon', night: 'Night', 'as-needed': 'When needed' };

function PatientDashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await api.getPatientOverview());
    } catch (e) {
      setError(e.message || 'Could not load your medicines');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState label="Loading your medicines…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const s = data.stats;
  const next = s.nextDose;
  const latest = data.latestPrescription;
  const risky = latest && latest.riskLevel !== 'low' && (latest.interactions || []).length > 0;
  const adherence = s.adherence;

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-[1.6fr_1fr] gap-6">
        <HeroBanner
          eyebrow="Your health today"
          subtitle={
            data.medicines.length === 0
              ? `No medicines linked to ${user?.email} yet. Ask your doctor or pharmacist to add this email to your prescription, or check one yourself.`
              : next
                ? `Next: ${next.medicine}${next.dosage ? ` ${next.dosage}` : ''} (${SLOT_LABEL[next.slot].toLowerCase()}). ${s.takenToday} of ${s.dosesToday} doses taken today.`
                : `All ${s.dosesToday} doses for today are done. Nice work!`
          }
        >
          <HeroButton icon={CalendarClock} onClick={() => navigate(ROUTES.PATIENT.SCHEDULE)}>Today's schedule</HeroButton>
          <HeroButton variant="ghost" icon={ScanLine} onClick={() => navigate(ROUTES.PATIENT.SCAN)}>Check a prescription</HeroButton>
        </HeroBanner>

        {/* Adherence ring */}
        <div className="rounded-[36px] bg-surface border border-border/70 shadow-soft p-6 flex flex-col items-center justify-center text-center">
          <div className="relative w-40 h-40">
            <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-hidden="true">
              <circle cx="60" cy="60" r="50" fill="none" stroke="rgb(var(--color-mint))" strokeWidth="14" />
              <circle
                cx="60" cy="60" r="50" fill="none" stroke="rgb(var(--color-primary))" strokeWidth="14" strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 50 * ((adherence ?? 0) / 100)} ${2 * Math.PI * 50}`}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-serif text-5xl leading-none text-foreground">{adherence != null ? `${adherence}%` : '—'}</span>
              <span className="text-[11px] text-muted mt-1">last 7 days</span>
            </div>
          </div>
          <p className="mt-4 text-sm font-bold text-foreground">Dose adherence</p>
          <p className="text-xs text-muted">Tick doses in your schedule to track this</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard icon="pill" label="Active medicines" value={s.activeMedicines} tone="primary" />
        <StatCard icon="check_circle" label="Taken today" value={`${s.takenToday}/${s.dosesToday}`} tone="lilac" />
        <StatCard icon="schedule" label="Next dose" value={next ? SLOT_LABEL[next.slot] : '—'} tone="info" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-6">
        <Card noPadding className="!rounded-[32px] flex flex-col">
          <div className="px-6 pt-6 pb-4">
            <h3 className="font-serif text-3xl text-foreground leading-none">Current medicines</h3>
            <p className="text-sm text-muted mt-1.5">From prescriptions linked to your email</p>
          </div>
          <div className="px-3 pb-3 space-y-2">
            {data.medicines.length === 0 && <p className="px-3 pb-3 text-sm text-muted">Nothing here yet.</p>}
            {data.medicines.map((m, i) => (
              <button
                type="button"
                key={`${m.prescriptionId}-${m.name}`}
                onClick={() => navigate(reportPath('patient', m.prescriptionId))}
                className="w-full text-left p-3 rounded-3xl flex items-center gap-4 hover:bg-surface-muted transition-colors"
              >
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${['bg-mint text-primary', 'bg-sky text-info', 'bg-peach text-danger'][i % 3]}`}>
                  <Icon name="pill" size={22} />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-bold text-foreground">
                    {m.name}
                    {m.dosage && <span className="font-medium text-muted"> · {m.dosage}</span>}
                  </h4>
                  <p className="text-sm text-muted truncate">
                    {[m.brand, m.frequency, m.slots.map((x) => SLOT_LABEL[x]).join(' + ')].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  {m.daysLeft != null ? (
                    <>
                      <p className="font-serif text-3xl leading-none text-foreground">{m.daysLeft}</p>
                      <p className="text-[10px] text-muted uppercase tracking-[0.14em] font-semibold mt-1">days left</p>
                    </>
                  ) : (
                    <p className="text-[11px] text-muted">Ongoing</p>
                  )}
                </div>
              </button>
            ))}
          </div>
          <div className="p-4 pt-2 mt-auto">
            <Button variant="secondary" className="w-full" onClick={() => navigate(ROUTES.PATIENT.PRESCRIPTIONS)}>
              All prescriptions ({data.prescriptionsCount})
            </Button>
          </div>
        </Card>

        <div className={`relative overflow-hidden rounded-[32px] p-8 flex flex-col items-center justify-center text-center ${risky ? 'bg-peach' : 'bg-mint'}`}>
          <div className="relative w-20 h-20 rounded-[28px] bg-ink text-accent flex items-center justify-center mb-6 rotate-[-6deg] shadow-lift">
            <Icon name={risky ? 'warning' : 'security'} size={36} />
          </div>
          {latest ? (
            <>
              <h3 className="relative font-serif text-4xl leading-none text-foreground">{risky ? 'Check with your doctor' : 'All clear'}</h3>
              <p className="relative text-foreground/60 text-sm leading-relaxed max-w-xs mt-3 mb-6">
                {risky
                  ? `${latest.interactions[0].drug1} + ${latest.interactions[0].drug2}: ${latest.interactions[0].severity.toLowerCase()} interaction in your latest prescription.`
                  : 'RxGuard checked your latest prescription. No harmful interactions were found.'}
              </p>
              <Button variant="primary" icon="history" className="relative" onClick={() => navigate(reportPath('patient', latest.id))}>
                View safety report
              </Button>
            </>
          ) : (
            <>
              <h3 className="relative font-serif text-4xl leading-none text-foreground">No report yet</h3>
              <p className="relative text-foreground/60 text-sm leading-relaxed max-w-xs mt-3 mb-6">
                Upload a photo of a prescription to get a safety check.
              </p>
              <Button variant="primary" icon="qr_code_scanner" className="relative" onClick={() => navigate(ROUTES.PATIENT.SCAN)}>
                Check a prescription
              </Button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export default PatientDashboardPage;
