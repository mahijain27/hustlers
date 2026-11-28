import React, { useState } from 'react';
import { api } from '../../services/api.js';
import Icon from '../ui/Icon.jsx';

/**
 * Names the AI read on a handwritten prescription but did not add by itself
 * (no "Tab"/strength next to them, or only a close match). One click adds the
 * right option (interactions are re-checked); "Not a medicine" hides it.
 */
function PossibleMedicines({ prescriptionId, suggestions, medicines, onChanged }) {
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  if (!suggestions?.length) return null;

  const add = async (sg, opt) => {
    setBusy(sg.readAs);
    setError(null);
    try {
      const current = (medicines || []).map(({ name, dosage, frequency, duration }) => ({ name, dosage, frequency, duration }));
      await api.editMedicines(prescriptionId, [...current, { name: opt.name }]);
      window.dispatchEvent(new Event('rxguard:data-changed'));
      await onChanged();
    } catch (e) {
      setError(e.message || 'Could not add');
    } finally {
      setBusy(null);
    }
  };
  const dismiss = async (sg) => {
    setBusy(sg.readAs);
    try {
      await api.dismissSuggestion(prescriptionId, sg.readAs);
      await onChanged();
    } catch (e) {
      setError(e.message || 'Could not dismiss');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rounded-[28px] border-2 border-dashed border-warning/50 bg-warning/5 p-5" data-testid="possible-medicines">
      <div className="flex items-center gap-2">
        <Icon name="search" size={18} className="text-warning" />
        <h4 className="font-bold text-foreground">Possible medicines — please confirm</h4>
      </div>
      <p className="mt-1 text-xs text-muted">
        The AI read these words in the handwriting but was not sure enough to add them. Check the prescription and add only what is really written.
      </p>
      <div className="mt-4 space-y-3">
        {suggestions.map((sg) => (
          <div key={sg.readAs} className="rounded-2xl bg-surface p-3" data-testid="suggestion">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm text-foreground">
                Read as <span className="font-mono font-bold">“{sg.readAs}”</span>
                {sg.line && sg.line !== sg.readAs && <span className="text-xs text-muted"> · in “{sg.line}”</span>}
              </p>
              <button
                type="button"
                disabled={busy === sg.readAs}
                onClick={() => dismiss(sg)}
                className="shrink-0 text-xs font-semibold text-muted hover:text-danger disabled:opacity-50"
              >
                Not a medicine
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {(sg.options || []).map((o) => (
                <button
                  key={o.name}
                  type="button"
                  disabled={!!busy}
                  onClick={() => add(sg, o)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3 py-1.5 text-xs font-semibold text-foreground hover:border-primary hover:text-primary disabled:opacity-50"
                  aria-label={`Add ${o.name}`}
                >
                  <Icon name="add" size={14} />
                  {o.name}
                  {o.generics?.length > 0 && o.generics.join(' + ').toLowerCase() !== o.name.toLowerCase() && (
                    <span className="font-normal text-muted">({o.generics.join(' + ')})</span>
                  )}
                  <span className="font-normal text-muted">{Math.round((o.score || 0) * 100)}%</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {busy && <p className="mt-3 text-xs text-muted">Re-checking interactions…</p>}
      {error && <p className="mt-3 text-xs text-danger">{error}</p>}
    </div>
  );
}

export default PossibleMedicines;
