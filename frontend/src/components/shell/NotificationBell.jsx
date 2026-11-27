import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { reportPath, scanPath, schedulePath } from '../../utils/roleRoutes.js';
import { formatDate } from '../../utils/rx.js';
import Icon from '../ui/Icon.jsx';

const READ_KEY = 'rxguard_read_notifications';
const readSet = () => {
  try {
    return new Set(JSON.parse(localStorage.getItem(READ_KEY) || '[]'));
  } catch {
    return new Set();
  }
};
const saveRead = (set) => {
  try {
    localStorage.setItem(READ_KEY, JSON.stringify([...set].slice(-300)));
  } catch {
    /* storage unavailable */
  }
};

const tone = {
  danger: 'bg-peach text-danger',
  warning: 'bg-[#FBF1D6] text-warning dark:bg-[#3d3318]',
  info: 'bg-sky text-info',
};

function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [read, setRead] = useState(readSet);
  const [error, setError] = useState(null);
  const box = useRef(null);

  const load = useCallback(async () => {
    try {
      const res = await api.getNotifications();
      setItems(res.items || []);
      setError(null);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    const onChange = () => load();
    window.addEventListener('rxguard:data-changed', onChange);
    return () => {
      clearInterval(t);
      window.removeEventListener('rxguard:data-changed', onChange);
    };
  }, [load]);

  useEffect(() => {
    const close = (e) => box.current && !box.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const unread = items.filter((n) => !read.has(n.id)).length;

  const markAll = () => {
    const next = new Set(read);
    items.forEach((n) => next.add(n.id));
    setRead(next);
    saveRead(next);
  };

  const openItem = (n) => {
    const next = new Set(read);
    next.add(n.id);
    setRead(next);
    saveRead(next);
    setOpen(false);
    if (n.link?.to === 'report') navigate(reportPath(user?.role, n.link.id));
    else if (n.link?.to === 'schedule') navigate(schedulePath());
    else if (n.link?.to === 'scan') navigate(scanPath(user?.role));
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          if (!open) load();
        }}
        className="relative w-10 h-10 rounded-full text-muted hover:text-foreground hover:bg-surface-muted flex items-center justify-center transition-colors"
        aria-label={`Notifications${unread ? ` (${unread} unread)` : ''}`}
        aria-expanded={open}
      >
        <Icon name="notifications" size={18} />
        {unread > 0 && (
          <span className="absolute top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-danger text-white text-[10px] font-bold flex items-center justify-center ring-2 ring-surface">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-3 w-[340px] max-w-[calc(100vw-2rem)] z-40 rounded-3xl bg-surface border border-border shadow-lift overflow-hidden">
          <div className="px-5 py-4 flex items-center justify-between border-b border-border/70">
            <p className="font-bold text-foreground">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={markAll} className="text-xs font-semibold text-primary hover:underline">
                Mark all as read
              </button>
            )}
          </div>
          <div className="max-h-[420px] overflow-y-auto">
            {error && <p className="px-5 py-4 text-sm text-muted">Couldn't load notifications.</p>}
            {!error && items.length === 0 && (
              <div className="px-5 py-8 text-center">
                <Icon name="check_circle" size={22} className="mx-auto text-primary" />
                <p className="mt-2 text-sm font-semibold text-foreground">You're all caught up</p>
              </div>
            )}
            {items.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => openItem(n)}
                className={`w-full text-left px-5 py-3.5 flex gap-3 hover:bg-surface-muted transition-colors ${read.has(n.id) ? 'opacity-60' : ''}`}
              >
                <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${tone[n.kind] || tone.info}`}>
                  <Icon name={n.kind === 'danger' ? 'warning' : n.kind === 'warning' ? 'schedule' : 'info'} size={15} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-2">
                    <span className="text-sm font-bold text-foreground">{n.title}</span>
                    {!read.has(n.id) && <span className="mt-1.5 w-2 h-2 rounded-full bg-primary shrink-0" />}
                  </span>
                  <span className="block text-xs text-muted mt-0.5 line-clamp-2">{n.body}</span>
                  <span className="block text-[11px] text-muted/80 mt-1">{formatDate(n.time)}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationBell;
