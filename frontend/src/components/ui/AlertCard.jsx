import React from 'react';
import Icon from './Icon.jsx';
import TiltCard from '../../motion/TiltCard.jsx';

const tones = {
  danger: { wrap: 'bg-peach/70', dot: 'bg-danger', icon: 'text-danger', name: 'warning' },
  warning: { wrap: 'bg-[#FBF1D6] dark:bg-[#3d3318]', dot: 'bg-warning', icon: 'text-warning', name: 'info' },
  primary: { wrap: 'bg-sky/80', dot: 'bg-info', icon: 'text-info', name: 'medication' },
};

function AlertCard({ tone = 'danger', title, subtitle, patient, actionLabel, onAction }) {
  const t = tones[tone] ?? tones.primary;

  return (
    <TiltCard max={3} className={`relative p-4 rounded-2xl ${t.wrap}`}>
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 w-8 h-8 rounded-xl bg-white/80 dark:bg-white/10 flex items-center justify-center shrink-0 ${t.icon}`}>
          <Icon name={t.name} size={16} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground/60">
            <span className={`w-1.5 h-1.5 rounded-full ${t.dot}`} /> {title}
          </p>
          <p className="text-sm font-bold mt-1 text-foreground">{subtitle}</p>
          {patient ? <p className="text-xs text-foreground/60 mt-1">Patient · {patient}</p> : null}
          {actionLabel ? (
            <button type="button" onClick={onAction} className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-foreground hover:gap-2 transition-all">
              {actionLabel} <Icon name="chevron_right" size={14} />
            </button>
          ) : null}
        </div>
      </div>
    </TiltCard>
  );
}

export default AlertCard;
