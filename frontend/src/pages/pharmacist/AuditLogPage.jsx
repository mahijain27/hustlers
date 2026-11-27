import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api.js';
import { ROUTES } from '../../constants/routes.js';
import LoadingState from '../../components/shared/LoadingState.jsx';
import ErrorState from '../../components/shared/ErrorState.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import RiskBadge from '../../components/ui/RiskBadge.jsx';
import Table, { TableBody, TableCell, TableHead, TableHeaderCell, TableRow } from '../../components/ui/Table.jsx';
import { shortId, riskLabel, reviewLabel, formatDate } from '../../utils/rx.js';

const FILTERS = [
  ['all', 'All'],
  ['pending', 'Needs review'],
  ['high', 'High risk'],
  ['approved', 'Approved'],
  ['rejected', 'Rejected'],
  ['failed', 'Failed'],
];

function PharmacistAuditLogPage() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');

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

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return items.filter((p) => {
      if (filter === 'pending' && !(p.status === 'analyzed' && p.reviewStatus === 'pending')) return false;
      if (filter === 'high' && p.riskLevel !== 'high') return false;
      if (filter === 'approved' && p.reviewStatus !== 'approved') return false;
      if (filter === 'rejected' && p.reviewStatus !== 'rejected') return false;
      if (filter === 'failed' && p.status !== 'failed') return false;
      if (!term) return true;
      return (
        p.patientName?.toLowerCase().includes(term) ||
        shortId(p.id).toLowerCase().includes(term) ||
        (p.medicines || []).some((m) => m.toLowerCase().includes(term))
      );
    });
  }, [items, filter, q]);

  if (loading) return <LoadingState label="Loading audit log…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-[2.6rem] leading-none text-foreground">Audit log</h1>
          <p className="text-sm text-muted mt-2">Every prescription you have scanned, with its risk and your decision.</p>
        </div>
        <Button variant="primary" icon="qr_code_scanner" onClick={() => navigate(ROUTES.PHARMACIST.SCAN)}>New scan</Button>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              filter === k ? 'bg-ink text-white dark:bg-primary dark:text-ink' : 'bg-surface border border-border text-muted hover:text-foreground'
            }`}
          >
            {label}
          </button>
        ))}
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search patient, ID or medicine…"
          className="ml-auto w-full sm:w-72 px-4 py-2 rounded-full border border-border bg-surface text-sm text-foreground focus:outline-none focus:ring-4 focus:ring-primary/15"
        />
      </div>

      {shown.length === 0 ? (
        <Card className="!rounded-[32px] text-center py-12">
          <p className="font-serif text-2xl text-foreground">{items.length ? 'Nothing matches this filter' : 'No prescriptions yet'}</p>
        </Card>
      ) : (
        <Table>
          <TableHead>
            <TableHeaderCell>ID</TableHeaderCell>
            <TableHeaderCell>Scanned</TableHeaderCell>
            <TableHeaderCell>Patient</TableHeaderCell>
            <TableHeaderCell>Medicines</TableHeaderCell>
            <TableHeaderCell>Top interaction</TableHeaderCell>
            <TableHeaderCell>Risk</TableHeaderCell>
            <TableHeaderCell>Decision</TableHeaderCell>
          </TableHead>
          <TableBody>
            {shown.map((p) => {
              const st = reviewLabel(p);
              const ok = p.status === 'analyzed';
              const top = (p.interactions || [])[0];
              return (
                <TableRow
                  key={p.id}
                  className={ok ? 'cursor-pointer' : ''}
                  onClick={ok ? () => navigate(ROUTES.PHARMACIST.SAFETY_REPORT.replace(':id', p.id)) : undefined}
                  title={p.errorMessage || ''}
                >
                  <TableCell className="font-mono text-xs text-muted">{shortId(p.id)}</TableCell>
                  <TableCell className="text-muted whitespace-nowrap">{formatDate(p.createdAt)}</TableCell>
                  <TableCell className="font-semibold text-foreground">{p.patientName}</TableCell>
                  <TableCell className="text-muted max-w-[220px] truncate">{ok ? p.medicines?.join(', ') || '—' : p.errorMessage || '—'}</TableCell>
                  <TableCell className="text-muted whitespace-nowrap">{top ? `${top.drug1} + ${top.drug2} (${top.severity})` : '—'}</TableCell>
                  <TableCell>{ok ? <RiskBadge level={p.riskLevel}>{riskLabel(p.riskLevel)}</RiskBadge> : '—'}</TableCell>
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
    </section>
  );
}

export default PharmacistAuditLogPage;
