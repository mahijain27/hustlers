import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes.js';
import LoadingState from '../../components/shared/LoadingState.jsx';
import ErrorState from '../../components/shared/ErrorState.jsx';
import EmptyState from '../../components/shared/EmptyState.jsx';
import Card from '../../components/ui/Card.jsx';
import StatCard from '../../components/ui/StatCard.jsx';
import Button from '../../components/ui/Button.jsx';
import Icon from '../../components/ui/Icon.jsx';
import HeroBanner, { HeroButton } from '../../components/ui/HeroBanner.jsx';
import { Plus, CalendarClock } from 'lucide-react';

const mockPatientData = {
  stats: {
    activeMeds: { value: '3', trend: 'Current' },
    adherence: { value: '96%', trend: 'Excellent' },
    nextDose: { value: '8:00 PM', trend: 'In 2h' },
  },
  medications: [
    { name: 'Amoxicillin', dosage: '500mg', frequency: 'Twice daily', remaining: 14, icon: 'pill' },
    { name: 'Lisinopril', dosage: '10mg', frequency: 'Once daily (Morning)', remaining: 22, icon: 'medication' },
    { name: 'Atorvastatin', dosage: '20mg', frequency: 'Once daily (Evening)', remaining: 30, icon: 'favorite' },
  ]
};

function PatientDashboardPage() {
  const [loading] = useState(false);
  const [error] = useState(null);
  const [data] = useState(mockPatientData);
  const navigate = useNavigate();

  let content;
  if (loading) {
    content = <LoadingState label="Loading your medication overview…" />;
  } else if (error) {
    content = (
      <ErrorState
        message="We couldn't load your latest medication summary."
        onRetry={null}
      />
    );
  } else if (!data) {
    content = (
      <EmptyState
        title="No dashboard data yet"
        description="When prescriptions are linked to your profile, adherence and risk insights will show here."
      />
    );
  } else {
    content = (
      <div className="space-y-6">
        <div className="grid grid-cols-1 xl:grid-cols-[1.6fr_1fr] gap-6">
          <HeroBanner
            eyebrow="Your health today"
            subtitle="You're on track — 96% of doses taken this month. Your next dose is at 8:00 PM."
          >
            <HeroButton icon={Plus} onClick={() => navigate(ROUTES.PATIENT.PRESCRIPTIONS)}>Add medication</HeroButton>
            <HeroButton variant="ghost" icon={CalendarClock} onClick={() => navigate(ROUTES.PATIENT.SCHEDULE)}>My schedule</HeroButton>
          </HeroBanner>

          {/* Adherence ring */}
          <div className="rounded-[36px] bg-surface border border-border/70 shadow-soft p-6 flex flex-col items-center justify-center text-center">
            <div className="relative w-40 h-40">
              <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle cx="60" cy="60" r="50" fill="none" stroke="rgb(var(--color-mint))" strokeWidth="14" />
                <circle cx="60" cy="60" r="50" fill="none" stroke="rgb(var(--color-primary))" strokeWidth="14" strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 50 * 0.96} ${2 * Math.PI * 50}`} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-serif text-5xl leading-none text-foreground">{data.stats.adherence.value}</span>
                <span className="text-[11px] text-muted mt-1">adherence</span>
              </div>
            </div>
            <p className="mt-4 text-sm font-bold text-foreground">{data.stats.adherence.trend} streak</p>
            <p className="text-xs text-muted">Keep it going this week</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard icon="pill" label="Active medications" value={data.stats.activeMeds.value} chipLabel={data.stats.activeMeds.trend} tone="primary" />
          <StatCard icon="check_circle" label="Adherence rate" value={data.stats.adherence.value} chipLabel={data.stats.adherence.trend} tone="lilac" />
          <StatCard icon="schedule" label="Next dose" value={data.stats.nextDose.value} chipLabel={data.stats.nextDose.trend} tone="info" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-6">
          <Card noPadding className="!rounded-[32px] flex flex-col">
            <div className="flex items-end justify-between px-6 pt-6 pb-4">
              <div>
                <h3 className="font-serif text-3xl text-foreground leading-none">Current prescriptions</h3>
                <p className="text-sm text-muted mt-1.5">What you're taking right now</p>
              </div>
            </div>
            <div className="px-3 pb-3 space-y-2">
              {data.medications.map((med, i) => {
                const tint = ['bg-mint text-primary', 'bg-sky text-info', 'bg-peach text-danger'][i % 3];
                const pct = Math.min(100, Math.round((med.remaining / 30) * 100));
                return (
                  <div key={med.name} className="p-3 rounded-3xl flex items-center gap-4 hover:bg-surface-muted transition-colors">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${tint}`}>
                      <Icon name={med.icon} size={22} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-foreground">{med.name} <span className="font-medium text-muted">· {med.dosage}</span></h4>
                      <p className="text-sm text-muted">{med.frequency}</p>
                      <div className="mt-2 h-1.5 rounded-full bg-surface-muted overflow-hidden">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-serif text-3xl leading-none text-foreground">{med.remaining}</p>
                      <p className="text-[10px] text-muted uppercase tracking-[0.14em] font-semibold mt-1">left</p>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="p-4 pt-2 mt-auto">
              <Button variant="secondary" className="w-full" onClick={() => navigate(ROUTES.PATIENT.PRESCRIPTIONS)}>View full history</Button>
            </div>
          </Card>

          <div className="relative overflow-hidden rounded-[32px] bg-mint p-8 flex flex-col items-center justify-center text-center">
            <svg className="absolute -left-12 -bottom-12 w-56 h-56 text-white/60 dark:text-white/5" viewBox="0 0 100 100" aria-hidden="true">
              <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <div className="relative w-20 h-20 rounded-[28px] bg-ink text-accent flex items-center justify-center mb-6 rotate-[-6deg] shadow-lift">
              <Icon name="security" size={36} />
            </div>
            <h3 className="relative font-serif text-4xl leading-none text-foreground">All clear</h3>
            <p className="relative text-foreground/60 text-sm leading-relaxed max-w-xs mt-3 mb-6">
              RxGuard checked your current medicines together. No harmful drug interactions were found.
            </p>
            <Button variant="primary" icon="history" className="relative">View safety report</Button>
          </div>
        </div>
      </div>
    );
  }

  return <section>{content}</section>;
}

export default PatientDashboardPage;

