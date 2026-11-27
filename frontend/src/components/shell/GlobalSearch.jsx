import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { reportPath } from '../../utils/roleRoutes.js';
import { formatDate, riskLabel } from '../../utils/rx.js';
import Icon from '../ui/Icon.jsx';
import RiskBadge from '../ui/RiskBadge.jsx';

/** Top-bar search over the prescriptions this user can see (patient name, email, medicine, brand). */
function GlobalSearch({ placeholder }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setItems([]);
      return undefined;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await api.searchPrescriptions(term);
        setItems(res.items || []);
        setActive(0);
        setOpen(true);
      } catch {
        setItems([]);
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

  const go = (p) => {
    if (p.status !== 'analyzed') return;
    setOpen(false);
    setQ('');
    navigate(reportPath(user?.role, p.id));
  };

  return (
    <div ref={box} className="relative flex-1 max-w-md">
      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none">
        <Icon name="search" size={16} />
      </span>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => items.length && setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          if (e.key === 'Enter' && items[active]) go(items[active]);
          if (e.key === 'Escape') setOpen(false);
        }}
        placeholder={placeholder}
        aria-label="Search"
        className="w-full pl-11 pr-4 py-2.5 bg-surface-muted border border-transparent rounded-full text-sm text-foreground placeholder:text-muted/80 focus:outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all"
      />
      {loading && <span className="absolute right-4 top-1/2 -translate-y-1/2 h-4 w-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />}
      {open && q.trim().length >= 2 && (
        <div className="absolute z-40 mt-3 w-full min-w-[300px] rounded-3xl bg-surface border border-border shadow-lift overflow-hidden">
          {items.length === 0 && !loading && <p className="px-5 py-4 text-sm text-muted">No prescriptions match “{q.trim()}”.</p>}
          {items.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onMouseEnter={() => setActive(i)}
              onClick={() => go(p)}
              className={`w-full text-left px-5 py-3 flex items-center gap-3 ${i === active ? 'bg-surface-muted' : ''}`}
            >
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-foreground truncate">{p.patientName}</span>
                <span className="block text-xs text-muted truncate">
                  {p.medicines?.join(', ') || (p.status === 'failed' ? 'Scan failed' : '—')} · {formatDate(p.createdAt)}
                </span>
              </span>
              {p.status === 'analyzed' && <RiskBadge level={p.riskLevel}>{riskLabel(p.riskLevel)}</RiskBadge>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default GlobalSearch;
