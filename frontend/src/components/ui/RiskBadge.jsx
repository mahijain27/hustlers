import React from 'react';

const levelStyles = {
  high: 'bg-peach text-danger',
  medium: 'bg-[#FBF1D6] text-warning dark:bg-[#3d3318]',
  low: 'bg-mint text-success',
};

const dot = { high: 'bg-danger', medium: 'bg-warning', low: 'bg-success' };

function RiskBadge({ level = 'high', children, className = '' }) {
  const variant = levelStyles[level] ?? levelStyles.high;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wide whitespace-nowrap ${variant} ${className}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot[level] ?? dot.high}`} />
      {children}
    </span>
  );
}

export default RiskBadge;
