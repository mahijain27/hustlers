import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../services/api.js';
import { reportPath } from '../../utils/roleRoutes.js';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import RiskBadge from '../../components/ui/RiskBadge.jsx';
import Icon from '../../components/ui/Icon.jsx';
import MedicineSearch from '../../components/rx/MedicineSearch.jsx';

const FREQUENCIES = ['OD (once daily)', 'BD (twice daily)', 'TDS (thrice daily)', 'HS (at night)', 'SOS (when needed)', '1-0-1', '1-1-1', '0-0-1'];
const field =
  'w-full px-3 py-2 rounded-xl border border-border bg-surface text-sm text-foreground focus:outline-none focus:ring-4 focus:ring-primary/15';

function WritePrescriptionPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [patientName, setPatientName] = useState(state?.patientName || '');
  const [patientEmail, setPatientEmail] = useState(state?.patientEmail || '');
  const [notes, setNotes] = useState('');
  const [meds, setMeds] = useState([]);
  const [check, setCheck] = useState(null);
  const [checking, setChecking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const addMed = (item) => {
    if (meds.some((m) => m.name.toLowerCase() === item.label.toLowerCase())) return;
    setMeds((p) => [...p, { name: item.label, generics: item.generics, dosage: '', frequency: '', duration: '' }]);
  };
  const update = (i, k, v) => setMeds((p) => p.map((m, j) => (j === i ? { ...m, [k]: v } : m)));
  const remove = (i) => setMeds((p) => p.filter((_, j) => j !== i));

  // live interaction check whenever the medicine list changes
  useEffect(() => {
    if (meds.length < 2) {
      setCheck(null);
      return undefined;
    }
    setChecking(true);
    const t = setTimeout(async () => {
      try {
        const res = await api.checkInteractions(meds.map((m) => m.name));
        setCheck((res.data?.interactions || []).filter((p) => p.severity !== 'Low'));
      } catch {
        setCheck(undefined);
      } finally {
        setChecking(false);
      }
    }, 400);
    return () => clearTimeout(t);
  }, [meds.map((m) => m.name).join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    setError(null);
    if (patientName.trim().length < 2) return setError('Enter the patient name');
    if (!meds.length) return setError('Add at least one medicine');
    setSaving(true);
    try {
      const res = await api.writePrescription({
        patientName: patientName.trim(),
        patientEmail: patientEmail.trim(),
        notes,
        medicines: meds.map(({ name, dosage, frequency, duration }) => ({ name, dosage, frequency, duration })),
      });
      if (res.status !== 'analyzed') throw new Error(res.errorMessage || 'Could not save the prescription');
      window.dispatchEvent(new Event('rxguard:data-changed'));
      navigate(reportPath('doctor', res.prescriptionId));
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-6">
      <header>
        <h1 className="font-serif text-[2.6rem] leading-none text-foreground">Write prescription</h1>
        <p className="text-sm text-muted mt-2">
          Add medicines by brand or generic name. RxGuard checks every combination before you save.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          <Card className="!rounded-[32px] grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pname" className="block text-xs font-semibold text-foreground/80 mb-1.5">Patient name</label>
              <input id="pname" value={patientName} onChange={(e) => setPatientName(e.target.value)} placeholder="e.g. Ramesh Kumar" className={field} />
            </div>
            <div>
              <label htmlFor="pemail" className="block text-xs font-semibold text-foreground/80 mb-1.5">Patient email (optional)</label>
              <input id="pemail" type="email" value={patientEmail} onChange={(e) => setPatientEmail(e.target.value)} placeholder="Shows it in their RxGuard app" className={field} />
            </div>
          </Card>

          <Card className="!rounded-[32px] !overflow-visible">
            <div className="flex items-end justify-between mb-4">
              <h3 className="font-serif text-3xl leading-none text-foreground">Medicines</h3>
              <span className="text-xs font-bold text-muted">{meds.length} added</span>
            </div>
            <MedicineSearch onPick={addMed} placeholder="Search e.g. Dolo, Pan 40, Azithromycin…" />

            <div className="mt-4 space-y-3">
              {meds.length === 0 && <p className="text-sm text-muted">No medicines yet — search above and pick from the list.</p>}
              {meds.map((m, i) => (
                <div key={m.name} className="rounded-2xl bg-surface-muted p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-bold text-foreground">{m.name}</p>
                      {m.generics?.length > 0 && m.generics.join(' + ').toLowerCase() !== m.name.toLowerCase() && (
                        <p className="text-xs text-muted">{m.generics.join(' + ')}</p>
                      )}
                    </div>
                    <button type="button" onClick={() => remove(i)} className="text-muted hover:text-danger p-1" aria-label={`Remove ${m.name}`}>
                      <Icon name="delete" size={18} />
                    </button>
                  </div>
                  <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input value={m.dosage} onChange={(e) => update(i, 'dosage', e.target.value)} placeholder="Dose e.g. 500mg" className={field} aria-label="Dose" />
                    <input list="freq-list" value={m.frequency} onChange={(e) => update(i, 'frequency', e.target.value)} placeholder="Frequency e.g. BD" className={field} aria-label="Frequency" />
                    <input value={m.duration} onChange={(e) => update(i, 'duration', e.target.value)} placeholder="Duration e.g. 5 days" className={field} aria-label="Duration" />
                  </div>
                </div>
              ))}
              <datalist id="freq-list">
                {FREQUENCIES.map((f) => <option key={f} value={f.split(' ')[0]}>{f}</option>)}
              </datalist>
            </div>
          </Card>

          <Card className="!rounded-[32px]">
            <label htmlFor="notes" className="block text-xs font-semibold text-foreground/80 mb-1.5">Notes for the patient / pharmacist (optional)</label>
            <textarea id="notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className={`${field} !rounded-2xl`} placeholder="e.g. Review after 5 days. Avoid alcohol." />
          </Card>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <Card className="!rounded-[32px] lg:sticky lg:top-4">
            <h3 className="font-bold text-foreground">Interaction check</h3>
            <div className="mt-3 space-y-2 min-h-[80px]">
              {meds.length < 2 && <p className="text-sm text-muted">Add two or more medicines to check them together.</p>}
              {checking && <p className="text-sm text-muted">Checking…</p>}
              {!checking && check === undefined && <p className="text-sm text-danger">AI engine unavailable — the check will run again when you save.</p>}
              {!checking && Array.isArray(check) && check.length === 0 && (
                <div className="rounded-2xl bg-mint p-3 text-sm text-foreground/70 flex items-center gap-2">
                  <Icon name="check_circle" size={16} className="text-primary" /> No high or moderate interactions
                </div>
              )}
              {!checking && Array.isArray(check) && check.map((p) => (
                <div key={`${p.drug1}-${p.drug2}`} className={`rounded-2xl p-3 ${p.severity === 'High' ? 'bg-peach' : 'bg-[#FBF1D6] dark:bg-[#3d3318]'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-foreground">{p.drug1} + {p.drug2}</p>
                    <RiskBadge level={p.severity === 'High' ? 'high' : 'medium'}>{p.severity}</RiskBadge>
                  </div>
                  {p.description && <p className="text-xs text-foreground/70 mt-1">{p.description}</p>}
                </div>
              ))}
            </div>
            {error && <p className="mt-3 text-sm text-danger">{error}</p>}
            <Button variant="primary" icon="check" className="w-full mt-5" disabled={saving} onClick={save}>
              {saving ? 'Saving…' : 'Save prescription'}
            </Button>
            <p className="mt-3 text-[11px] text-muted">Decision support only — use your clinical judgement.</p>
          </Card>
        </div>
      </div>
    </section>
  );
}

export default WritePrescriptionPage;
