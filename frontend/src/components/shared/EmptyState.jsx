import React from 'react';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';

function EmptyState({ title = 'No data yet', description, actionLabel, onAction }) {
  return (
    <div className="flex items-center justify-center py-16">
      <div className="max-w-md w-full text-center">
        <div className="relative mx-auto mb-6 w-20 h-20">
          <div className="absolute inset-0 rounded-[28px] bg-mint rotate-6" />
          <div className="absolute inset-0 rounded-[28px] bg-surface border border-border/70 shadow-soft flex items-center justify-center text-primary">
            <Icon name="pill" size={30} />
          </div>
        </div>
        <h2 className="font-serif text-3xl text-foreground mb-2">{title}</h2>
        {description && <p className="text-sm text-muted mb-6 leading-relaxed">{description}</p>}
        {onAction && actionLabel && (
          <Button variant="primary" onClick={onAction}>{actionLabel}</Button>
        )}
      </div>
    </div>
  );
}

export default EmptyState;
