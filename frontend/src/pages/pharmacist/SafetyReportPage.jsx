import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../services/api.js';
import LoadingState from '../../components/shared/LoadingState.jsx';
import ErrorState from '../../components/shared/ErrorState.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import RiskBadge from '../../components/ui/RiskBadge.jsx';
import Icon from '../../components/ui/Icon.jsx';
import { shortId, riskLabel, formatDate } from '../../utils/rx.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { dashboardPath, scanPath } from '../../utils/roleRoutes.js';
import EditMedicines from '../../components/rx/EditMedicines.jsx';
import PossibleMedicines from '../../components/rx/PossibleMedicines.jsx';

const sevStyle = {
  High: { wrap: 'bg-peach', chip: 'bg-danger text-white', icon: 'text-danger' },
  Moderate: { wrap: 'bg-[#FBF1D6] dark:bg-[#3d3318]', chip: 'bg-warning text-white', icon: 'text-warning' },
  Low: { wrap: 'bg-mint', chip: 'bg-success text-white', icon: 'text-success' },
};

const verdict = {
  high: { title: 'Do not dispense without checking', body: 'A high-risk combination was found. Confirm with the prescriber before dispensing.', cls: 'bg-ink text-white', icon: 'warning', iconCls: 'text-accent' },
  medium: { title: 'Dispense with caution', body: 'A moderate interaction was found. Counsel the patient or confirm with the prescriber.', cls: 'bg-[#FBF1D6] dark:bg-[#3d3318] text-foreground', icon: 'info', iconCls: 'text-warning' },
  low: { title: 'No significant interactions', body: 'RxGuard found no high or moderate risk between the medicines it read.', cls: 'bg-mint text-foreground', icon: 'check_circle', iconCls: 'text-primary' },
};

const patientVerdict = {
  high: { ...verdict.high, title: 'Check with your doctor first', body: 'Some of these medicines can be risky together. Please confirm with your doctor or pharmacist before taking them.' },
  medium: { ...verdict.medium, title: 'Take with care', body: 'There is a moderate interaction. Ask your pharmacist how to space or take these medicines.' },
  low: { ...verdict.low, title: 'No risky combinations found', body: 'RxGuard found no high or moderate risk between the medicines it read.' },
};

function PharmacistSafetyReportPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isPatient = user?.role === 'patient';
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [r, setR] = useState(null);
  const [saving, setSaving] = useState(null);
  const [note, setNote] = useState('');
  const [showText, setShowText] = useState(false);
  const [editing, setEditing] = useState(false);

  const load = async ({ quiet = false } = {}) => {
    if (!quiet) setLoading(true);
    setError(null);
    try {
      const res = await api.getPrescriptionReport(id);
      setR(res);
      setNote(res.reviewNote || '');
    } catch (e) {
      setError(e.message || 'Failed to load report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const decide = async (decision) => {
    setSaving(decision);
    try {
      const res = await api.reviewPrescription(id, decision, note);
      setR((prev) => ({ ...prev, reviewStatus: res.item.reviewStatus, reviewNote: note, reviewedAt: new Date().toISOString() }));
      window.dispatchEvent(new Event('rxguard:data-changed'));
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(null);
    }
  };

  if (loading) return <LoadingState label="Loading safety report…" />;
  if (error && !r) return <ErrorState title="Report unavailable" message={error} onRetry={load} />;
  if (!r) return null;

  const v = isPatient ? patientVerdict[r.riskLevel] || patientVerdict.low : verdict[r.riskLevel] || verdict.low;
  const canReview = !isPatient && r.isOwner;
  const meds = r.medicines || [];
  const ix = r.interactions || [];
  const reviewed = ['approved', 'rejected'].includes(r.reviewStatus);
  const canEdit = r.isOwner;
  const aiOnly = (r.aiMedicines || []).filter((n) => !meds.some((m) => m.name.toLowerCase() === n.toLowerCase()));

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <button type="button" onClick={() => navigate(dashboardPath(user?.role))} className="text-sm font-semibold text-muted hover:text-foreground inline-flex items-center gap-1">
            <Icon name="chevron_left" size={16} /> Dashboard
          </button>
          <p className="mt-3 font-mono text-xs text-primary font-bold uppercase tracking-wider">{shortId(r._id)} · {r.patientName}</p>
          <h1 className="font-serif text-4xl md:text-5xl leading-none text-foreground mt-1">Safety analysis report</h1>
          <p className="text-sm text-muted mt-2">
            {r.source === 'written' ? `Written by ${r.uploadedByName || 'doctor'}` : `Scanned${r.uploadedByName ? ` by ${r.uploadedByName}` : ''}`} · {formatDate(r.createdAt)}
            {r.source !== 'written' && ` · ${r.ocrMethod || 'EasyOCR'}`}
            {r.processingMs ? ` · ${(r.processingMs / 1000).toFixed(1)}s` : ''}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <RiskBadge level={r.riskLevel} className="!text-sm !px-4 !py-2">{riskLabel(r.riskLevel)} · {r.riskScore}/100</RiskBadge>
        </div>
      </div>

      {/* Verdict */}
      <div className={`relative overflow-hidden rounded-[32px] p-6 sm:p-8 flex items-start gap-4 ${v.cls}`}>
        <span className="w-12 h-12 rounded-2xl bg-white/15 dark:bg-white/10 flex items-center justify-center shrink-0">
          <Icon name={v.icon} size={24} className={v.iconCls} />
        </span>
        <div>
          <h2 className="font-serif text-3xl leading-none">{v.title}</h2>
          <p className="mt-2 text-sm opacity-80 max-w-2xl">{v.body}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: image + OCR */}
        <div className="lg:col-span-5 space-y-6">
          {r.doctorNotes && (
            <Card className="!rounded-[32px]">
              <h3 className="font-bold text-foreground">Doctor's notes</h3>
              <p className="mt-2 text-sm text-muted whitespace-pre-wrap">{r.doctorNotes}</p>
            </Card>
          )}
          {r.source !== 'written' && (
          <Card noPadding className="!rounded-[32px]">
            <div className="px-6 pt-5 pb-3 flex items-center justify-between">
              <h3 className="font-bold text-foreground">Scanned prescription</h3>
              {r.ocrConfidence != null && (
                <span className="text-[11px] font-bold rounded-full bg-mint text-primary px-2.5 py-1">
                  OCR confidence {Math.round(r.ocrConfidence * 100)}%
                </span>
              )}
            </div>
            <div className="px-3 pb-3">
              {r.imagePreview ? (
                <img src={r.imagePreview} alt="Scanned prescription" className="w-full max-h-[460px] object-contain rounded-2xl bg-surface-muted" />
              ) : (
                <div className="h-48 rounded-2xl bg-surface-muted flex flex-col items-center justify-center text-muted">
                  <Icon name="insert_drive_file" size={36} className="opacity-40" />
                  <span className="text-xs mt-2">Image too large to store a preview</span>
                </div>
              )}
            </div>
            <div className="border-t border-border/70 px-6 py-4">
              <button type="button" onClick={() => setShowText((s) => !s)} className="text-sm font-semibold text-foreground inline-flex items-center gap-1">
                <Icon name="expand_more" size={16} className={`transition-transform ${showText ? 'rotate-180' : ''}`} />
                {showText ? 'Hide' : 'Show'} text read by OCR
              </button>
              {showText && (
                <pre className="mt-3 whitespace-pre-wrap text-xs font-mono text-muted bg-surface-muted rounded-2xl p-4 max-h-64 overflow-auto">
                  {r.ocrText || '(no text found)'}
                </pre>
              )}
            </div>
          </Card>
          )}
          {r.source === 'written' && !r.doctorNotes && (
            <Card className="!rounded-[32px] text-sm text-muted">Typed prescription — no scanned image.</Card>
          )}
        </div>

        {/* Right: medicines, interactions, review */}
        <div className="lg:col-span-7 space-y-6">
          <Card className="!rounded-[32px] !overflow-visible">
            <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
              <h3 className="font-serif text-3xl leading-none text-foreground">{editing ? 'Edit medicines' : 'Medicines found'}</h3>
              {!editing && (
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-muted">{meds.length} verified</span>
                  {canEdit && (
                    <Button variant="secondary" icon="edit" className="!py-1.5 !px-3 !text-xs" onClick={() => setEditing(true)}>
                      Edit medicines
                    </Button>
                  )}
                </div>
              )}
            </div>
            {!editing && r.editedAt && (
              <div className="mb-4 rounded-2xl bg-sky/60 dark:bg-white/5 px-4 py-3 text-xs text-foreground/80" data-testid="edited-note">
                <span className="font-bold">Corrected by {r.editedByName || 'staff'}</span> · {formatDate(r.editedAt)}
                {r.source !== 'written' && (
                  <> · AI originally read: {(r.aiMedicines || []).length ? r.aiMedicines.join(', ') : 'no medicines'}
                    {aiOnly.length > 0 && <> (removed: {aiOnly.join(', ')})</>}</>
                )}
              </div>
            )}
            {editing ? (
              <EditMedicines
                prescriptionId={r._id}
                medicines={meds}
                onCancel={() => setEditing(false)}
                onSaved={async () => {
                  setEditing(false);
                  await load({ quiet: true });
                }}
              />
            ) : meds.length === 0 ? (
              <div className="rounded-2xl bg-surface-muted p-5 text-sm text-muted">
                No known medicines were recognised. Handwriting is hard for the AI — {canEdit ? 'use “Edit medicines” to add them, or try' : 'try'} a sharper, well-lit photo.
              </div>
            ) : (
              <div className="space-y-2">
                {meds.map((m, i) => (
                  <div key={m.name} className="flex items-start gap-4 p-3 rounded-2xl hover:bg-surface-muted transition-colors">
                    <span className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${['bg-mint text-primary', 'bg-sky text-info', 'bg-lilac text-[#6b54c9]', 'bg-peach text-danger'][i % 4]}`}>
                      <Icon name="pill" size={20} />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-foreground">
                        {m.name}
                        {m.dosage && <span className="font-medium text-muted"> · {m.dosage}</span>}
                      </p>
                      <p className="text-xs text-muted mt-0.5">
                        {m.category || 'Medicine'}
                        {m.detectedAs && m.detectedAs.toLowerCase() !== m.name.toLowerCase() && (
                          <> · read as “{m.detectedAs}”</>
                        )}
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {m.frequency && <span className="text-[11px] font-semibold rounded-full bg-surface-muted px-2 py-0.5 text-foreground/70">{m.frequency}</span>}
                        {m.duration && <span className="text-[11px] font-semibold rounded-full bg-surface-muted px-2 py-0.5 text-foreground/70">{m.duration}</span>}
                        {m.sideEffects && <span className="text-[11px] rounded-full bg-surface-muted px-2 py-0.5 text-muted">Side effects: {m.sideEffects}</span>}
                        {String(m.source || '').startsWith('Added by') && <span className="text-[11px] font-bold rounded-full bg-sky text-info px-2 py-0.5">{m.source}</span>}
                        {m.approved === false && <span className="text-[11px] font-bold rounded-full bg-peach text-danger px-2 py-0.5">Not approved / withdrawn</span>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {!editing && canEdit && (
              <div className="mt-5">
                <PossibleMedicines prescriptionId={r._id} suggestions={r.suggestions} medicines={meds} onChanged={() => load({ quiet: true })} />
              </div>
            )}
          </Card>

          <Card className="!rounded-[32px]">
            <h3 className="font-serif text-3xl leading-none text-foreground mb-4">Interactions</h3>
            {ix.length === 0 ? (
              <div className="rounded-2xl bg-mint p-5 text-sm text-foreground/70 flex items-center gap-2">
                <Icon name="check_circle" size={18} className="text-primary" /> No high or moderate interactions between these medicines.
              </div>
            ) : (
              <div className="space-y-3">
                {ix.map((p) => {
                  const s = sevStyle[p.severity] || sevStyle.Low;
                  return (
                    <div key={`${p.drug1}-${p.drug2}`} className={`rounded-2xl p-4 ${s.wrap}`}>
                      <div className="flex items-center justify-between gap-3">
                        <p className="font-bold text-foreground">{p.drug1} + {p.drug2}</p>
                        <span className={`text-[11px] font-bold rounded-full px-2.5 py-1 ${s.chip}`}>{p.severity}</span>
                      </div>
                      {p.description && <p className="text-sm text-foreground/70 mt-1.5">{p.description}</p>}
                      <p className="text-[11px] text-foreground/50 mt-2">
                        Source: {p.source} · risk {Math.round((p.riskScore || 0) * 100)}/100
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Review */}
          {canReview ? (
          <Card className="!rounded-[32px]">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-bold text-foreground">Pharmacist decision</h3>
              {reviewed && (
                <span className={`text-[11px] font-bold rounded-full px-2.5 py-1 ${r.reviewStatus === 'approved' ? 'bg-mint text-primary' : 'bg-peach text-danger'}`}>
                  {r.reviewStatus === 'approved' ? 'Approved to dispense' : 'Rejected'} · {formatDate(r.reviewedAt)}
                </span>
              )}
            </div>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note (optional) — e.g. spoke to Dr. Mehta, aspirin stopped"
              rows={2}
              className="mt-4 w-full rounded-2xl border border-border bg-surface-muted px-4 py-3 text-sm text-foreground placeholder:text-muted/70 focus:outline-none focus:ring-4 focus:ring-primary/15"
            />
            {error && <p className="mt-2 text-xs text-danger">{error}</p>}
            <div className="mt-4 flex flex-wrap gap-3">
              <Button variant="primary" icon="check" disabled={!!saving} onClick={() => decide('approved')}>
                {saving === 'approved' ? 'Saving…' : 'Approve to dispense'}
              </Button>
              <Button variant="danger" icon="flag" disabled={!!saving} onClick={() => decide('rejected')}>
                {saving === 'rejected' ? 'Saving…' : 'Reject / hold'}
              </Button>
              {reviewed && (
                <Button variant="ghost" disabled={!!saving} onClick={() => decide('pending')}>Undo</Button>
              )}
              <Button variant="secondary" icon="qr_code_scanner" className="ml-auto" onClick={() => navigate(scanPath(user?.role))}>
                Scan another
              </Button>
            </div>
            <p className="mt-4 text-[11px] text-muted">
              RxGuard is a decision-support tool built on a limited drug database. Always use professional judgement.
            </p>
          </Card>
          ) : (
            <Card className="!rounded-[32px] flex flex-wrap items-center gap-3 justify-between">
              <p className="text-sm text-muted">
                {isPatient
                  ? 'RxGuard is a safety helper, not a doctor. Never stop or change a medicine without asking your doctor.'
                  : `Review status: ${r.reviewStatus}${r.uploadedByName ? ` · handled by ${r.uploadedByName}` : ''}`}
              </p>
              <Button variant="secondary" icon="qr_code_scanner" onClick={() => navigate(scanPath(user?.role))}>
                {isPatient ? 'Check another' : 'Scan another'}
              </Button>
            </Card>
          )}
        </div>
      </div>
    </section>
  );
}

export default PharmacistSafetyReportPage;
