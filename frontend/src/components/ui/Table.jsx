import React from 'react';

function Table({ children, className = '' }) {
    return (
        <div className={`bg-surface rounded-3xl border border-border/70 overflow-hidden shadow-soft ${className}`}>
            <div className="overflow-x-auto">
                <table className="w-full text-left text-sm border-collapse">{children}</table>
            </div>
        </div>
    );
}

export function TableHead({ children }) {
    return (
        <thead>
            <tr className="text-muted text-[11px] uppercase tracking-[0.12em] border-b border-border/70">{children}</tr>
        </thead>
    );
}

export function TableBody({ children }) {
    return <tbody className="divide-y divide-border/60">{children}</tbody>;
}

export function TableRow({ children, className = '', ...props }) {
    return <tr className={`hover:bg-surface-muted transition-colors ${className}`} {...props}>{children}</tr>;
}

export function TableCell({ children, className = '' }) {
    return <td className={`px-6 py-4 ${className}`}>{children}</td>;
}

export function TableHeaderCell({ children, className = '' }) {
    return <th className={`px-6 py-3.5 font-semibold ${className}`}>{children}</th>;
}

export default Table;
