import React, { useState } from 'react';
import { api } from '../../services/api.js';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';
import MedicineSearch from './MedicineSearch.jsx';

const field =
  'w-full px-3 py-2 rounded-xl border border-border bg-surface text-sm text-foreground focus:outline-none focus:ring-4 focus:ring-primary/15';

/**
 * Human-in-the-loop correction of the medicines the AI read from a prescription.
 * Remove wrong ones, add missed ones, fix dose/frequency/duration, then RxGuard
 * re-checks interactions and the risk score.
 */
function EditMedicines({ prescriptionId, medicines, onSaved, onCancel }) {
  const [rows, setRows] = useState(() =>
    (medicines || []).map((m) => ({
      name: m.name,
      hint: m.detectedAs && m.detectedAs.toLowerCase() !== m.name.toLowerCase() ? `read as “${m.detectedAs}”` : m.category || '',
      dosage: m.dosage || '',
      frequency: m.frequency || '',
      duration: m.duration || '',
    }))
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const add = (item) => {
    if (rows.some((r) => r.name.toLowerCase() === item.label.toLowerCase())) return;
    const hint = item.generics?.length && item.generics.join(' + ').toLowerCase() !== item.label.toLowerCase() ? item.generics.join(' + ') : 'Added by you';
    setRows((p) => [...p, { name: item.label, hint, dosage: '', frequency: '', duration: '' }]);
  };
  const update = (i, k, v) => setRows((p) => p.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const remove = (i) => setRows((p) => p.filter((_, j) => j !== i));

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await api.editMedicines(
        prescriptionId,
        rows.map(({ name, dosage, frequency, duration }) => ({ name, dosage, frequency, duration }))
      );
      window.dispatchEvent(new Event('rxguard:data-changed'));
      onSaved();
    } catch (e) {
      setError(e.status === 503 ? 'The AI engine is waking up — please try again in a minute.' : e.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <p className="text-sm text-muted mb-3">
        Remove anything the AI read wrongly and add what it missed. Interactions and the risk score are re-checked when you save.
      </p>
      <MedicineSearch onPick={add} placeholder="Add a medicine or brand (e.g. Pantocid, Dolo 650)…" />
      <div className="mt-4 space-y-3">
        {rows.length === 0 && <p className="text-sm text-muted">No medicines. Search above to add one.</p>}
        {rows.map((m, i) => (
          <div key={m.name} className="rounded-2xl bg-surface-muted p-4" data-testid="edit-row">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-bold text-foreground">{m.name}</p>
                {m.hint && <p className="text-xs text-muted">{m.hint}</p>}
              </div>
              <button type="button" onClick={() => remove(i)} className="text-muted hover:text-danger p-1" aria-label={`Remove ${m.name}`}>
                <Icon name="delete" size={18} />
              </button>
            </div>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input value={m.dosage} onChange={(e) => update(i, 'dosage', e.target.value)} placeholder="Dose e.g. 500mg" className={field} aria-label={`Dose for ${m.name}`} />
              <input value={m.frequency} onChange={(e) => update(i, 'frequency', e.target.value)} placeholder="Frequency e.g. 1-0-1" className={field} aria-label={`Frequency for ${m.name}`} />
              <input value={m.duration} onChange={(e) => update(i, 'duration', e.target.value)} placeholder="Duration e.g. 5 days" className={field} aria-label={`Duration for ${m.name}`} />
            </div>
          </div>
        ))}
      </div>
      {error && <p className="mt-3 text-xs text-danger">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="primary" icon="check" disabled={saving} onClick={save}>
          {saving ? 'Re-checking…' : 'Save & re-check'}
        </Button>
        <Button variant="ghost" disabled={saving} onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}

export default EditMedicines;
