import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { api } from '../../services/api.js';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import Icon from '../../components/ui/Icon.jsx';

const field =
  'w-full px-4 py-3 rounded-2xl border border-border bg-surface text-sm text-foreground focus:outline-none focus:ring-4 focus:ring-primary/15';

function SystemSettingsPage() {
  const { user, updateUser, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);
  const [engine, setEngine] = useState(null);

  useEffect(() => {
    api.getEngineStatus().then(setEngine).catch(() => setEngine({ online: false }));
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const u = await api.updateMe({ firstName: firstName.trim(), lastName: lastName.trim() });
      updateUser({ firstName: u.firstName, lastName: u.lastName });
      setMsg({ ok: true, text: 'Profile saved' });
    } catch (err) {
      setMsg({ ok: false, text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-6 max-w-3xl">
      <header>
        <h1 className="font-serif text-[2.6rem] leading-none text-foreground">Settings</h1>
        <p className="text-sm text-muted mt-2">Your profile and app preferences.</p>
      </header>

      <Card className="!rounded-[32px]">
        <h3 className="font-bold text-foreground">Profile</h3>
        <form onSubmit={save} className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="fn" className="block text-xs font-semibold text-foreground/80 mb-1.5">First name</label>
            <input id="fn" value={firstName} onChange={(e) => setFirstName(e.target.value)} className={field} />
          </div>
          <div>
            <label htmlFor="ln" className="block text-xs font-semibold text-foreground/80 mb-1.5">Last name</label>
            <input id="ln" value={lastName} onChange={(e) => setLastName(e.target.value)} className={field} />
          </div>
          <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold text-foreground/80 mb-1.5">Email</p>
              <p className="px-4 py-3 rounded-2xl bg-surface-muted text-sm text-muted">{user?.email || '—'}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-foreground/80 mb-1.5">Role</p>
              <p className="px-4 py-3 rounded-2xl bg-surface-muted text-sm text-muted capitalize">{user?.role}</p>
            </div>
          </div>
          <div className="sm:col-span-2 flex items-center gap-3">
            <Button type="submit" variant="primary" icon="check" disabled={saving || !firstName.trim() || !lastName.trim()}>
              {saving ? 'Saving…' : 'Save profile'}
            </Button>
            {msg && <span className={`text-sm ${msg.ok ? 'text-success' : 'text-danger'}`}>{msg.text}</span>}
          </div>
        </form>
        {user?.role === 'patient' && (
          <p className="mt-4 text-xs text-muted">
            Prescriptions show up in your account when your doctor or pharmacist enters <b>{user?.email}</b> as the patient email.
          </p>
        )}
      </Card>

      <Card className="!rounded-[32px] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-foreground">Appearance</h3>
          <p className="text-sm text-muted">Currently using the {theme} theme.</p>
        </div>
        <Button variant="secondary" icon={theme === 'dark' ? 'light_mode' : 'dark_mode'} onClick={toggleTheme}>
          Switch to {theme === 'dark' ? 'light' : 'dark'}
        </Button>
      </Card>

      <Card className="!rounded-[32px]">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-foreground">AI engine</h3>
            <p className="text-sm text-muted">Mahi's OCR, NER, correction, validation and interaction models.</p>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${engine?.online ? 'bg-mint text-primary' : engine ? 'bg-peach text-danger' : 'bg-surface-muted text-muted'}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${engine?.online ? 'bg-success' : engine ? 'bg-danger' : 'bg-border'}`} />
            {engine == null ? 'Checking…' : engine.online ? 'Online' : 'Offline / waking up'}
          </span>
        </div>
        {engine?.online && (
          <p className="mt-3 text-xs text-muted">
            {engine.drugs?.toLocaleString('en-IN')} generics · {engine.brands?.toLocaleString('en-IN')} brand names · {engine.knownInteractions} known interactions
          </p>
        )}
      </Card>

      <Card className="!rounded-[32px] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-foreground">Sign out</h3>
          <p className="text-sm text-muted">You will need your email and password to sign in again.</p>
        </div>
        <Button variant="danger" icon="logout" onClick={logout}>Sign out</Button>
      </Card>

      <p className="flex items-center gap-2 text-xs text-muted">
        <Icon name="info" size={14} /> RxGuard is decision support, not a replacement for a doctor or pharmacist.
      </p>
    </section>
  );
}

export default SystemSettingsPage;
