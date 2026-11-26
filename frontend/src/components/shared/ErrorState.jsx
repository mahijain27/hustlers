import React from 'react';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';

function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="max-w-md w-full rounded-3xl bg-surface border border-border/70 p-8 shadow-soft text-center">
        <div className="mx-auto mb-5 w-14 h-14 bg-peach rounded-2xl flex items-center justify-center text-danger">
          <Icon name="warning" size={24} />
        </div>
        <h2 className="font-serif text-2xl text-foreground mb-1">{title}</h2>
        {message && <p className="text-sm text-muted mb-6">{message}</p>}
        {onRetry && <Button variant="primary" icon="refresh" onClick={onRetry}>Retry</Button>}
      </div>
    </div>
  );
}

export default ErrorState;
