import React from 'react';
import Icon from './Icon.jsx';

const variants = {
    primary: 'bg-ink text-white hover:bg-primary shadow-[0_10px_24px_-12px_rgb(14_42_39/0.6)] dark:bg-primary dark:text-ink dark:hover:brightness-110',
    accent: 'bg-accent text-ink hover:brightness-95 shadow-[0_10px_24px_-12px_rgb(150_180_40/0.7)]',
    secondary: 'bg-surface text-foreground border border-border hover:border-foreground/30 hover:bg-surface-muted',
    ghost: 'bg-transparent text-muted hover:text-foreground hover:bg-surface-muted',
    danger: 'bg-danger text-white hover:brightness-110 shadow-[0_10px_24px_-12px_rgb(225_72_72/0.6)]',
};

const sizes = {
    sm: 'px-3.5 py-1.5 text-xs',
    md: 'px-5 py-2.5 text-sm',
    lg: 'px-6 py-3.5 text-base',
};

function Button({ children, variant = 'primary', size = 'md', className = '', icon, disabled, ...props }) {
    const base =
        'inline-flex items-center justify-center gap-2 font-semibold rounded-full transition-all duration-200 active:scale-[0.98] focus:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none';
    const iconSize = size === 'sm' ? 14 : size === 'lg' ? 20 : 17;

    return (
        <button
            className={`${base} ${variants[variant] ?? variants.primary} ${sizes[size] ?? sizes.md} ${className}`}
            disabled={disabled}
            {...props}
        >
            {icon && <Icon name={icon} size={iconSize} className="shrink-0" />}
            {children}
        </button>
    );
}

export default Button;
