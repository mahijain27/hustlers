import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api.js';
import { ROUTES } from '../../constants/routes.js';
import LoadingState from '../../components/shared/LoadingState.jsx';
import ErrorState from '../../components/shared/ErrorState.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import RiskBadge from '../../components/ui/RiskBadge.jsx';
import Icon from '../../components/ui/Icon.jsx';
import { riskLabel, formatDate } from '../../utils/rx.js';
import { reportPath } from '../../utils/roleRoutes.js';

function PatientPrescriptionHistoryPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listPrescriptions(100);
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

  if (loading) return <LoadingState label="Loading your prescriptions…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-[2.6rem] leading-none text-foreground">My prescriptions</h1>
          <p className="text-sm text-muted mt-2">Every prescription linked to your email, newest first.</p>
        </div>
        <Button variant="primary" icon="qr_code_scanner" onClick={() => navigate(ROUTES.PATIENT.SCAN)}>Check a prescription</Button>
      </header>

      {items.length === 0 ? (
        <Card className="!rounded-[32px] text-center py-12">
          <p className="font-serif text-2xl text-foreground">No prescriptions yet</p>
          <p className="text-sm text-muted mt-2 max-w-md mx-auto">
            Ask your doctor or pharmacist to enter your email when they write or scan your prescription.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((p) => {
            const ok = p.status === 'analyzed';
            return (
              <button
                key={p.id}
                type="button"
                disabled={!ok}
                onClick={() => navigate(reportPath('patient', p.id))}
                className="w-full text-left rounded-[28px] bg-surface border border-border/70 shadow-soft px-5 py-4 flex flex-wrap items-center gap-4 hover:border-foreground/20 disabled:opacity-60 transition-colors"
              >
                <span className={`w-11 h-11 rounded-2xl flex items-center justify-center ${ok ? 'bg-mint text-primary' : 'bg-peach text-danger'}`}>
                  <Icon name={ok ? 'prescriptions' : 'error'} size={20} />
                </span>
                <span className="flex-1 min-w-[180px]">
                  <span className="block font-bold text-foreground">{ok ? p.medicines?.join(', ') || 'No medicines read' : 'Scan failed'}</span>
                  <span className="block text-xs text-muted">
                    {formatDate(p.createdAt)} · {p.source === 'written' ? 'Written' : 'Scanned'}
                    {p.uploadedByName && p.uploadedByRole !== 'patient' ? ` by ${p.uploadedByRole === 'doctor' ? 'Dr. ' : ''}${p.uploadedByName}` : ' by you'}
                  </span>
                </span>
                {ok && <RiskBadge level={p.riskLevel}>{riskLabel(p.riskLevel)}</RiskBadge>}
                {ok && <Icon name="chevron_right" size={18} className="text-muted" />}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}

export default PatientPrescriptionHistoryPage;
