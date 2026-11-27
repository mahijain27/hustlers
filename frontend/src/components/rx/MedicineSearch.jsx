import React, { useEffect, useRef, useState } from 'react';
import { api } from '../../services/api.js';
import Icon from '../ui/Icon.jsx';

/**
 * Type-ahead over generics + Indian brand names (from the ML service).
 * onPick({ label, generics, type }) — pressing Enter on free text picks it as typed.
 */
function MedicineSearch({ onPick, placeholder = 'Search a medicine or brand…', autoFocus = false, className = '' }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const box = useRef(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults([]);
      setError(null);
      return undefined;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await api.searchDrugs(term, 8);
        setResults(res.results || []);
        setError(null);
        setActive(0);
        setOpen(true);
      } catch (e) {
        setResults([]);
        setError(e.status === 503 ? 'AI engine is waking up — try again in a minute' : 'Search unavailable');
        setOpen(true);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const close = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pick = (item) => {
    onPick(item);
    setQ('');
    setResults([]);
    setOpen(false);
  };

  const onKey = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (results[active]) pick(results[active]);
      else if (q.trim()) pick({ label: q.trim(), generics: [], type: 'typed' });
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div ref={box} className={`relative ${className}`}>
      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none">
        <Icon name="search" size={16} />
      </span>
      <input
        value={q}
        autoFocus={autoFocus}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => results.length && setOpen(true)}
        onKeyDown={onKey}
        placeholder={placeholder}
        aria-label="Search medicine"
        className="w-full pl-11 pr-10 py-2.5 rounded-full border border-border bg-surface-muted text-sm text-foreground placeholder:text-muted/80 focus:outline-none focus:ring-4 focus:ring-primary/15"
      />
      {loading && <span className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />}
      {open && (results.length > 0 || error) && (
        <div className="absolute z-30 mt-2 w-full rounded-2xl bg-surface border border-border shadow-lift overflow-hidden" role="listbox">
          {error && <p className="px-4 py-3 text-xs text-muted">{error}</p>}
          {results.map((r, i) => (
            <button
              type="button"
              key={`${r.type}-${r.label}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(r)}
              className={`w-full text-left px-4 py-2.5 flex items-center gap-3 ${i === active ? 'bg-surface-muted' : ''}`}
            >
              <span className={`text-[10px] font-bold uppercase rounded-full px-2 py-0.5 ${r.type === 'brand' ? 'bg-lilac text-[#6b54c9]' : 'bg-mint text-primary'}`}>
                {r.type}
              </span>
              <span className="text-sm font-semibold text-foreground">{r.label}</span>
              {r.type === 'brand' && <span className="text-xs text-muted truncate">{r.generics.join(' + ')}</span>}
            </button>
          ))}
          {q.trim() && (
            <button type="button" onClick={() => pick({ label: q.trim(), generics: [], type: 'typed' })} className="w-full text-left px-4 py-2.5 text-xs text-muted border-t border-border hover:bg-surface-muted">
              Use “{q.trim()}” as typed
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default MedicineSearch;
