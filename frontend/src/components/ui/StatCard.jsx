import React from 'react';
import Icon from './Icon.jsx';
import TiltCard from '../../motion/TiltCard.jsx';

// Pastel bento tiles — each tone gets its own soft wash and ink-coloured icon chip.
const toneStyles = {
  primary: { tile: 'bg-mint', icon: 'bg-white/80 text-primary dark:bg-white/10' },
  success: { tile: 'bg-mint', icon: 'bg-white/80 text-success dark:bg-white/10' },
  danger: { tile: 'bg-peach', icon: 'bg-white/80 text-danger dark:bg-white/10' },
  warning: { tile: 'bg-[#FBF1D6] dark:bg-[#3d3318]', icon: 'bg-white/80 text-warning dark:bg-white/10' },
  info: { tile: 'bg-sky', icon: 'bg-white/80 text-info dark:bg-white/10' },
  lilac: { tile: 'bg-lilac', icon: 'bg-white/80 text-[#6b54c9] dark:bg-white/10' },
};

function StatCard({ icon, label, value, chipLabel, tone = 'primary', className = '' }) {
  const s = toneStyles[tone] ?? toneStyles.primary;

  return (
    <TiltCard max={5} className={`group relative overflow-hidden rounded-3xl ${s.tile} p-5 ${className}`}>
      <svg className="absolute -right-6 -bottom-8 w-36 h-36 text-white/50 dark:text-white/5" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="48" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="50" cy="50" r="32" fill="none" stroke="currentColor" strokeWidth="1.2" />
      </svg>
      <div className="relative flex items-start justify-between">
        <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${s.icon}`}>
          <Icon name={icon} size={20} />
        </div>
        {chipLabel && (
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white/70 text-foreground/70 dark:bg-white/10">
            {chipLabel}
          </span>
        )}
      </div>
      <p className="relative mt-7 text-[13px] font-medium text-foreground/60">{label}</p>
      <h3 className="relative font-serif text-[2.6rem] leading-none mt-1 text-foreground">{value}</h3>
    </TiltCard>
  );
}

export default StatCard;
