import React from 'react';
import Icon from './Icon.jsx';

function Input({ label, icon, className = '', error, ...props }) {
    return (
        <div className={`w-full ${className}`}>
            {label && <label className="block text-xs font-semibold text-foreground/80 mb-1.5">{label}</label>}
            <div className="relative">
                {icon && (
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted flex items-center pointer-events-none">
                        <Icon name={icon} size={17} />
                    </span>
                )}
                <input
                    className={`w-full bg-surface-muted border ${error ? 'border-danger focus:ring-danger/15' : 'border-border focus:border-primary/60 focus:ring-primary/15'} rounded-2xl ${icon ? 'pl-11' : 'pl-4'} pr-4 py-3 text-sm text-foreground placeholder:text-muted/70 focus:ring-4 focus:outline-none transition-all`}
                    {...props}
                />
            </div>
            {error && <p className="mt-1.5 text-xs text-danger font-medium">{error}</p>}
        </div>
    );
}

export default Input;
