import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api.js';
import { ROUTES } from '../../constants/routes.js';
import LoadingState from '../../components/shared/LoadingState.jsx';
import ErrorState from '../../components/shared/ErrorState.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import RiskBadge from '../../components/ui/RiskBadge.jsx';
import Icon from '../../components/ui/Icon.jsx';
import { riskLabel, reviewLabel, formatDate, initials } from '../../utils/rx.js';
import { reportPath } from '../../utils/roleRoutes.js';

function PatientHistory({ name }) {
  const navigate = useNavigate();
  const [items, setItems] = useState(null);
  useEffect(() => {
    api.listPrescriptions(50, name).then((r) => setItems(r.items || [])).catch(() => setItems([]));
  }, [name]);
  if (!items) return <p className="text-sm text-muted px-1 py-3">Loading…</p>;
  return (
    <div className="space-y-2">
      {items.map((p) => {
        const st = reviewLabel(p);
        const ok = p.status === 'analyzed';
        return (
          <button
            key={p.id}
            type="button"
            disabled={!ok}
            onClick={() => navigate(reportPath('doctor', p.id))}
            className="w-full text-left rounded-2xl bg-surface-muted hover:bg-mint/50 px-4 py-3 flex flex-wrap items-center gap-3 disabled:opacity-60 transition-colors"
          >
            <span className="text-xs text-muted w-28">{formatDate(p.createdAt)}</span>
            <span className="flex-1 min-w-[160px] text-sm text-foreground">{p.medicines?.join(', ') || p.errorMessage || '—'}</span>
            {ok && <RiskBadge level={p.riskLevel}>{riskLabel(p.riskLevel)}</RiskBadge>}
            <span className={`text-[11px] font-bold ${st.tone}`}>{st.text}</span>
          </button>
        );
      })}
    </div>
  );
}

function DoctorPatientRecordsPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [q, setQ] = useState('');
  const [risk, setRisk] = useState('all');
  const [openKey, setOpenKey] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listPatients();
      setItems(res.items || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return items.filter(
      (p) =>
        (risk === 'all' || p.riskLevel === risk) &&
        (!t || p.name.toLowerCase().includes(t) || (p.email || '').includes(t) || p.currentMedicines.some((m) => m.toLowerCase().includes(t)))
    );
  }, [items, q, risk]);

  if (loading) return <LoadingState label="Loading patient registry…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-[2.6rem] leading-none text-foreground">Patient records</h1>
          <p className="text-sm text-muted mt-2">Everyone you have written or scanned a prescription for. Click a patient to see their history.</p>
        </div>
        <Button variant="primary" icon="prescriptions" onClick={() => navigate(ROUTES.DOCTOR.PRESCRIBE)}>Write prescription</Button>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {[['all', 'All'], ['high', 'High risk'], ['medium', 'Medium'], ['low', 'Low']].map(([k, l]) => (
          <button
            key={k}
            type="button"
            onClick={() => setRisk(k)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold ${risk === k ? 'bg-ink text-white dark:bg-primary dark:text-ink' : 'bg-surface border border-border text-muted hover:text-foreground'}`}
          >
            {l}
          </button>
        ))}
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, email or medicine…"
          className="ml-auto w-full sm:w-72 px-4 py-2 rounded-full border border-border bg-surface text-sm text-foreground focus:outline-none focus:ring-4 focus:ring-primary/15"
        />
      </div>

      {shown.length === 0 ? (
        <Card className="!rounded-[32px] text-center py-12">
          <p className="font-serif text-2xl text-foreground">{items.length ? 'No patients match' : 'No patients yet'}</p>
          {!items.length && <p className="text-sm text-muted mt-2">Write a prescription and the patient will appear here.</p>}
        </Card>
      ) : (
        <div className="space-y-3">
          {shown.map((p, i) => {
            const open = openKey === p.key;
            return (
              <Card key={p.key} noPadding className="!rounded-[28px]">
                <button
                  type="button"
                  onClick={() => setOpenKey(open ? null : p.key)}
                  aria-expanded={open}
                  className="w-full text-left px-5 py-4 flex flex-wrap items-center gap-4"
                >
                  <span className={`w-11 h-11 rounded-full text-sm font-bold flex items-center justify-center ${['bg-lilac', 'bg-sky', 'bg-mint', 'bg-peach'][i % 4]}`}>
                    {initials(p.name)}
                  </span>
                  <span className="min-w-[160px] flex-1">
                    <span className="block font-bold text-foreground">{p.name}</span>
                    <span className="block text-xs text-muted">{p.email || 'No email linked'} · {p.prescriptions} prescription{p.prescriptions === 1 ? '' : 's'}</span>
                  </span>
                  <span className="hidden md:block text-sm text-muted max-w-[260px] truncate">{p.currentMedicines.join(', ') || '—'}</span>
                  <span className="text-xs text-muted whitespace-nowrap">Last: {formatDate(p.lastVisit)}</span>
                  <RiskBadge level={p.riskLevel}>{riskLabel(p.riskLevel)}</RiskBadge>
                  {p.pending > 0 && <span className="text-[11px] font-bold text-warning">{p.pending} to review</span>}
                  <Icon name="expand_more" size={18} className={`text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
                </button>
                {open && (
                  <div className="px-5 pb-5">
                    <PatientHistory name={p.name} />
                    <div className="mt-3 flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        icon="prescriptions"
                        onClick={() => navigate(ROUTES.DOCTOR.PRESCRIBE, { state: { patientName: p.name, patientEmail: p.email } })}
                      >
                        New prescription for {p.name.split(' ')[0]}
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default DoctorPatientRecordsPage;
