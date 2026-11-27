// Shared helpers for prescription data coming from the API
export const shortId = (id) => `#RX-${String(id || '').slice(-6).toUpperCase()}`;

export const riskLabel = (level) => ({ high: 'High risk', medium: 'Medium risk', low: 'Low risk' }[level] || 'Unknown');

export const reviewLabel = (p) => {
  if (p.status === 'failed') return { text: 'Failed', tone: 'text-danger', dot: 'bg-danger' };
  if (p.status !== 'analyzed') return { text: 'Processing', tone: 'text-info', dot: 'bg-info' };
  return {
    pending: { text: 'Needs review', tone: 'text-warning', dot: 'bg-warning' },
    approved: { text: 'Approved', tone: 'text-success', dot: 'bg-success' },
    rejected: { text: 'Rejected', tone: 'text-danger', dot: 'bg-danger' },
    clear: { text: 'Clear', tone: 'text-success', dot: 'bg-success' },
  }[p.reviewStatus] || { text: p.reviewStatus, tone: 'text-muted', dot: 'bg-border' };
};

export const formatDate = (d) =>
  d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';

export const initials = (name = '') =>
  name.split(/\s+/).filter(Boolean).map((n) => n[0]).join('').slice(0, 2).toUpperCase() || '?';
