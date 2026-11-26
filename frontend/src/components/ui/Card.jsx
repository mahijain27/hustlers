import React from 'react';

/** Soft, generously rounded surface card. */
function Card({ children, className = '', noPadding = false, ...props }) {
    return (
        <div
            className={`bg-surface rounded-3xl border border-border/70 overflow-hidden shadow-soft ${noPadding ? '' : 'p-6'} ${className}`}
            {...props}
        >
            {children}
        </div>
    );
}

export default Card;
