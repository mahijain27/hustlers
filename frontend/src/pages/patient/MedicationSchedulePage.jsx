import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api.js';
import { ROUTES } from '../../constants/routes.js';
import LoadingState from '../../components/shared/LoadingState.jsx';
import ErrorState from '../../components/shared/ErrorState.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import Icon from '../../components/ui/Icon.jsx';
import { reportPath } from '../../utils/roleRoutes.js';
import { formatDate } from '../../utils/rx.js';

const SLOTS = [
  { key: 'morning', label: 'Morning', icon: 'light_mode', tint: 'bg-[#FBF1D6] dark:bg-[#3d3318]' },
  { key: 'afternoon', label: 'Afternoon', icon: 'schedule', tint: 'bg-sky' },
  { key: 'night', label: 'Night', icon: 'dark_mode', tint: 'bg-lilac' },
  { key: 'as-needed', label: 'Only when needed (SOS)', icon: 'info', tint: 'bg-surface-muted' },
];

function PatientMedicationSchedulePage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await api.getPatientOverview());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggle = async (d) => {
    const key = `${d.prescriptionId}-${d.medicine}-${d.slot}`;
    setBusy(key);
    // optimistic update
    setData((prev) => ({ ...prev, doses: prev.doses.map((x) => (x === d ? { ...x, taken: !x.taken } : x)) }));
    try {
      await api.markDose({ prescriptionId: d.prescriptionId, medicine: d.medicine, slot: d.slot, taken: !d.taken });
      window.dispatchEvent(new Event('rxguard:data-changed'));
    } catch (e) {
      setError(e.message);
      load();
    } finally {
      setBusy(null);
    }
  };

  if (loading) return <LoadingState label="Loading today's schedule…" />;
  if (error && !data) return <ErrorState message={error} onRetry={load} />;

  const doses = data.doses || [];
  const due = doses.filter((d) => d.slot !== 'as-needed');
  const taken = due.filter((d) => d.taken).length;

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-[2.6rem] leading-none text-foreground">Today's medicines</h1>
          <p className="text-sm text-muted mt-2">
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })} · tick each dose when you take it
          </p>
        </div>
        {due.length > 0 && (
          <div className="rounded-full bg-mint px-4 py-2 text-sm font-bold text-primary">
            {taken} of {due.length} taken
          </div>
        )}
      </header>

      {error && <p className="text-sm text-danger">{error}</p>}

      {doses.length === 0 ? (
        <Card className="!rounded-[32px] text-center py-12">
          <p className="font-serif text-2xl text-foreground">No medicines scheduled</p>
          <p className="text-sm text-muted mt-2 mb-5 max-w-md mx-auto">
            Prescriptions linked to your email appear here automatically. You can also check a prescription yourself.
          </p>
          <Button variant="primary" icon="qr_code_scanner" onClick={() => navigate(ROUTES.PATIENT.SCAN)}>Check a prescription</Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SLOTS.map((slot) => {
            const list = doses.filter((d) => d.slot === slot.key);
            if (!list.length) return null;
            return (
              <Card key={slot.key} className="!rounded-[32px]">
                <div className="flex items-center gap-3 mb-4">
                  <span className={`w-10 h-10 rounded-2xl flex items-center justify-center ${slot.tint}`}>
                    <Icon name={slot.icon} size={18} />
                  </span>
                  <h3 className="font-bold text-foreground">{slot.label}</h3>
                </div>
                <div className="space-y-2">
                  {list.map((d) => {
                    const key = `${d.prescriptionId}-${d.medicine}-${d.slot}`;
                    return (
                      <label
                        key={key}
                        className={`flex items-center gap-3 rounded-2xl px-4 py-3 cursor-pointer transition-colors ${d.taken ? 'bg-mint' : 'bg-surface-muted hover:bg-mint/40'}`}
                      >
                        <input
                          type="checkbox"
                          checked={d.taken}
                          disabled={busy === key}
                          onChange={() => toggle(d)}
                          className="w-5 h-5 accent-[rgb(var(--color-primary))]"
                        />
                        <span className="flex-1">
                          <span className={`block text-sm font-bold ${d.taken ? 'text-foreground/60 line-through' : 'text-foreground'}`}>
                            {d.medicine}
                            {d.dosage && <span className="font-medium"> · {d.dosage}</span>}
                          </span>
                          {d.brand && <span className="block text-xs text-muted">{d.brand}</span>}
                        </span>
                        {d.taken && <Icon name="check_circle" size={18} className="text-primary" />}
                      </label>
                    );
                  })}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {data.medicines.length > 0 && (
        <Card className="!rounded-[32px]">
          <h3 className="font-bold text-foreground mb-3">Courses</h3>
          <div className="space-y-2">
            {[...data.medicines, ...(data.finished || [])].map((m) => (
              <button
                key={`${m.prescriptionId}-${m.name}`}
                type="button"
                onClick={() => navigate(reportPath('patient', m.prescriptionId))}
                className="w-full text-left rounded-2xl bg-surface-muted hover:bg-mint/40 px-4 py-3 flex flex-wrap items-center gap-3"
              >
                <span className="font-bold text-foreground">{m.name}</span>
                <span className="text-xs text-muted">{[m.dosage, m.frequency, m.duration].filter(Boolean).join(' · ') || 'As prescribed'}</span>
                <span className="ml-auto text-xs text-muted">
                  {m.active ? (m.daysLeft != null ? `${m.daysLeft} days left` : 'Ongoing') : 'Finished'} · from {formatDate(m.prescribedOn)}
                </span>
              </button>
            ))}
          </div>
        </Card>
      )}
    </section>
  );
}

export default PatientMedicationSchedulePage;
