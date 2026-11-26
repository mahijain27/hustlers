import React, { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Menu, X, ShieldPlus, Sparkles } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import Icon from '../components/ui/Icon.jsx';

/**
 * Shared portal shell used by the Pharmacist, Doctor and Patient layouts.
 * Floating ivory sidebar with pill navigation + a soft glass top bar.
 *
 * nav: [{ to, label, icon }]
 */
function AppShell({ portal, nav, searchPlaceholder = 'Search…', tip }) {
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);

  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Guest';
  const initials = name.split(' ').map((s) => s[0]).join('').slice(0, 2).toUpperCase();

  const sidebar = (
    <div className="h-full flex flex-col rounded-[32px] bg-surface border border-border/70 shadow-soft p-4">
      {/* Brand */}
      <div className="flex items-center gap-3 px-2 pt-2 pb-7">
        <div className="w-10 h-10 rounded-2xl bg-ink text-accent flex items-center justify-center">
          <ShieldPlus size={20} strokeWidth={2} />
        </div>
        <div className="leading-tight">
          <p className="text-[17px] font-extrabold tracking-tight text-foreground">
            RxGuard<span className="font-serif-italic text-primary text-[19px]"> ai</span>
          </p>
          <p className="text-[11px] text-muted font-medium">{portal}</p>
        </div>
      </div>

      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted/80 px-3 mb-2">Menu</p>
      <nav className="flex-1 space-y-1">
        {nav.map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              [
                'group flex items-center gap-3 pl-2 pr-3 py-2 rounded-full text-sm font-semibold transition-all',
                isActive ? 'bg-ink text-white dark:bg-primary dark:text-ink' : 'text-muted hover:text-foreground hover:bg-surface-muted',
              ].join(' ')
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                    isActive ? 'bg-accent text-ink' : 'bg-surface-muted group-hover:bg-white dark:group-hover:bg-white/5'
                  }`}
                >
                  <Icon name={icon} size={17} />
                </span>
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {tip && (
        <div className="relative overflow-hidden mt-6 rounded-3xl bg-lilac p-4">
          <svg className="absolute -right-6 -top-6 w-24 h-24 text-white/60 dark:text-white/5" viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
          <div className="relative w-8 h-8 rounded-xl bg-white/80 dark:bg-white/10 text-[#6b54c9] flex items-center justify-center mb-3">
            <Sparkles size={16} />
          </div>
          <p className="relative text-sm font-bold text-foreground">{tip.title}</p>
          <p className="relative text-xs text-foreground/60 mt-1 leading-relaxed">{tip.text}</p>
        </div>
      )}

      <button
        type="button"
        onClick={logout}
        className="mt-3 flex items-center gap-3 pl-2 pr-3 py-2 rounded-full text-sm font-semibold text-muted hover:text-danger hover:bg-peach/60 transition-all"
      >
        <span className="w-9 h-9 rounded-full bg-surface-muted flex items-center justify-center">
          <Icon name="logout" size={17} />
        </span>
        Sign out
      </button>
    </div>
  );

  return (
    <div className="rx-canvas flex h-screen overflow-hidden font-display text-foreground">
      <aside className="hidden lg:block w-[264px] shrink-0 p-4 pr-0">{sidebar}</aside>

      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-ink/30 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div className="relative w-[272px] p-3">{sidebar}</div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="shrink-0 px-4 lg:px-8 pt-4">
          <div className="rx-glass rounded-full border border-white/80 dark:border-white/10 shadow-soft h-16 flex items-center gap-3 pl-3 pr-2 lg:pl-5">
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="lg:hidden w-10 h-10 rounded-full bg-surface-muted flex items-center justify-center text-muted"
              aria-label="Open menu"
            >
              {open ? <X size={18} /> : <Menu size={18} />}
            </button>
            <div className="relative flex-1 max-w-md">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted pointer-events-none">
                <Icon name="search" size={16} />
              </span>
              <input
                type="text"
                placeholder={searchPlaceholder}
                className="w-full pl-11 pr-4 py-2.5 bg-surface-muted border border-transparent rounded-full text-sm text-foreground placeholder:text-muted/80 focus:outline-none focus:border-primary/40 focus:ring-4 focus:ring-primary/10 transition-all"
              />
            </div>
            <div className="ml-auto flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleTheme}
                className="w-10 h-10 rounded-full text-muted hover:text-foreground hover:bg-surface-muted flex items-center justify-center transition-colors"
                aria-label="Toggle theme"
              >
                <Icon name={theme === 'dark' ? 'light_mode' : 'dark_mode'} size={18} />
              </button>
              <button
                type="button"
                className="relative w-10 h-10 rounded-full text-muted hover:text-foreground hover:bg-surface-muted flex items-center justify-center transition-colors"
                aria-label="Notifications"
              >
                <Icon name="notifications" size={18} />
                <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-danger ring-2 ring-surface" />
              </button>
              <div className="hidden sm:flex items-center gap-3 pl-2 pr-1.5 py-1.5 ml-1 rounded-full bg-surface border border-border/70">
                <div className="w-9 h-9 rounded-full bg-accent text-ink text-sm font-bold flex items-center justify-center">
                  {initials}
                </div>
                <div className="leading-tight pr-2">
                  <p className="text-sm font-bold">{name}</p>
                  <p className="text-[11px] text-muted capitalize">{user?.role || 'member'}</p>
                </div>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-7xl px-4 lg:px-8 py-6 lg:py-8 rx-rise">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

export default AppShell;
