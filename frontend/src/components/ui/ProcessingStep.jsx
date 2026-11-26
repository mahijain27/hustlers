import React from 'react';
import Icon from './Icon.jsx';

function ProcessingStep({ icon, label, active, completed }) {
  const base = 'flex flex-col items-center justify-center text-center gap-1.5 p-3 rounded-2xl text-[10px] font-bold uppercase tracking-[0.08em] transition-all';

  if (completed) {
    return (
      <div className={`${base} bg-mint text-primary`}>
        <Icon name={icon} size={20} />
        <p>{label}</p>
        <Icon name="check_circle" size={14} />
      </div>
    );
  }

  if (active) {
    return (
      <div className={`${base} bg-ink text-white`}>
        <Icon name={icon} size={20} className="text-accent" />
        <p>{label}</p>
        <span className="w-2 h-2 rounded-full bg-accent rx-ping" />
      </div>
    );
  }

  return (
    <div className={`${base} bg-surface-muted text-muted`}>
      <Icon name={icon} size={20} />
      <p>{label}</p>
      <span className="w-1.5 h-1.5 rounded-full bg-border" />
    </div>
  );
}

export default ProcessingStep;
