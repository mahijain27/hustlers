import React from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { Capsule, EcgLine } from '../rx/PrescriptionAnimation.jsx';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Deep-pine welcome card with editorial serif greeting and a capsule illustration. */
function HeroBanner({ eyebrow, title, subtitle, prefix = '', children, aside }) {
  const { user } = useAuth();
  const first = user?.firstName ? user.firstName.charAt(0).toUpperCase() + user.firstName.slice(1) : '';

  return (
    <section className="relative overflow-hidden rounded-[36px] bg-ink text-white rx-grain px-7 pt-8 pb-16 sm:px-10 sm:pt-10 sm:pb-16">
      <div className="absolute inset-0 rx-dots opacity-50" />
      <div className="absolute -top-28 right-0 w-96 h-96 rounded-full bg-primary/60 blur-[100px]" />

      {/* Capsule illustration */}
      <div className="hidden md:block absolute right-10 top-1/2 -translate-y-1/2 w-64 h-44 pointer-events-none" aria-hidden="true">
        <div className="absolute right-2 top-0 w-40 h-40 rounded-full border border-white/15" />
        <div className="absolute right-14 top-10 w-28 h-28 rounded-full border border-white/10" />
        <div className="absolute right-16 top-8 rx-float" style={{ '--r': '-24deg' }}>
          <Capsule />
        </div>
        <div className="absolute right-4 bottom-4 rx-float w-14 h-14 rounded-full bg-lilac shadow-xl flex items-center justify-center" style={{ animationDelay: '1.4s' }}>
          <span className="w-8 h-1 rounded-full bg-ink/25" />
        </div>
        <div className="absolute right-44 bottom-2 rx-float w-9 h-9 rounded-full bg-mint shadow-lg" style={{ animationDelay: '.7s' }} />
      </div>

      <div className="relative max-w-xl">
        {eyebrow && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">{eyebrow}</p>
        )}
        <h1 className="mt-3 font-serif text-[2.6rem] sm:text-[3.2rem] leading-[1] tracking-tight">
          {title || (
            <>
              {greeting()}
              {first ? ',' : ''}
              <br />
              <span className="font-serif-italic text-accent">{first ? `${prefix}${first}` : 'welcome back'}</span>
            </>
          )}
        </h1>
        {subtitle && <p className="mt-4 text-sm sm:text-base text-white/65 leading-relaxed max-w-md">{subtitle}</p>}
        {children && <div className="mt-7 flex flex-wrap items-center gap-3">{children}</div>}
      </div>
      <EcgLine className="absolute left-0 right-0 bottom-2 w-full h-9 opacity-70" />
      {aside}
    </section>
  );
}

export function HeroButton({ children, onClick, variant = 'solid', icon: I }) {
  const cls =
    variant === 'solid'
      ? 'bg-accent text-ink hover:brightness-95'
      : 'bg-white/10 text-white border border-white/20 hover:bg-white/15';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold transition-all active:scale-[0.98] ${cls}`}
    >
      {I && <I size={16} />}
      {children}
    </button>
  );
}

export default HeroBanner;
