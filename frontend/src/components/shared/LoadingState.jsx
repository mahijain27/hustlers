import React from 'react';
import { PillLoader } from '../rx/PrescriptionAnimation.jsx';

function LoadingState({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center py-16">
      <div className="inline-flex items-center gap-3 rounded-full bg-surface border border-border/70 shadow-soft px-5 py-3">
        <PillLoader size={26} />
        <span className="text-sm font-medium text-muted">{label}</span>
      </div>
    </div>
  );
}

export default LoadingState;
