import React from 'react';

const DEFAULT_LINES = [
  ['Metformin 500 mg', '1-0-1'],
  ['Atorvastatin 10 mg', '0-0-1'],
  ['Aspirin 75 mg', '1-0-0'],
];

/**
 * A prescription slip that "writes itself", gets scanned, and verifies each
 * medicine with a tick — then shows the AI result chips. Loops every 6s.
 */
export function PrescriptionAnimation({ lines = DEFAULT_LINES, doctor = 'Dr. Mehta · OPD', compact = false, className = '' }) {
  return (
    <div className={`rounded-[28px] bg-[#FBFAF6] text-ink shadow-2xl shadow-black/30 ${compact ? 'p-3.5' : 'p-4'} ${className}`}>
      <div className="flex items-center justify-between">
        <span className="font-serif-italic text-2xl leading-none">Rx</span>
        <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink/50">{doctor}</span>
      </div>

      <div className="relative mt-3 rounded-2xl border border-dashed border-ink/15 px-3 py-1 overflow-hidden">
        <div className="rx-scan-line" />
        {lines.map(([m, d], i) => (
          <div key={m} className="flex items-center gap-2 py-2 border-b border-dashed border-ink/10 last:border-0">
            <span className="relative flex-1 min-w-0">
              <span
                className="rx-write block whitespace-nowrap text-[15px] text-ink/80"
                style={{ fontFamily: '"Instrument Serif", cursive', fontStyle: 'italic', animationDelay: `${i * 0.55}s` }}
              >
                {m}
                <span className="ml-2 font-mono not-italic text-[10px] text-ink/45">{d}</span>
              </span>
              <span className="rx-pen" style={{ animationDelay: `${i * 0.55}s` }} aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1F6F5C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
              </span>
            </span>
            <span
              className="rx-tick w-4 h-4 shrink-0 rounded-full bg-primary text-white flex items-center justify-center"
              style={{ animationDelay: `${i * 0.35}s` }}
            >
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
            </span>
          </div>
        ))}
      </div>

      <div className="mt-3 flex gap-2">
        <span className="rx-result flex-1 rounded-xl bg-mint px-2.5 py-1.5 text-[10px] font-bold text-primary">{lines.length} verified · 98%</span>
        <span className="rx-result flex-1 rounded-xl bg-peach px-2.5 py-1.5 text-[10px] font-bold text-danger" style={{ animationDelay: '.25s' }}>1 interaction</span>
      </div>
    </div>
  );
}

/** Two-tone capsule whose halves open, spilling a few granules. */
export function Capsule({ className = '', style }) {
  return (
    <div className={`relative ${className}`} style={style} aria-hidden="true">
      <div className="flex w-28 h-12 drop-shadow-2xl">
        <span className="rx-cap-l flex-1 rounded-l-full bg-accent" />
        <span className="rx-cap-r flex-1 rounded-r-full bg-[#FBFAF6]" />
      </div>
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="rx-granule absolute top-1/2 w-1.5 h-1.5 rounded-full bg-accent"
          style={{ left: `${46 + i * 4}%`, animationDelay: `${i * 0.12}s` }}
        />
      ))}
    </div>
  );
}

/** Heartbeat line that keeps drawing across its container. */
export function EcgLine({ className = '', color = 'rgb(var(--color-accent))' }) {
  return (
    <svg className={className} viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 30 H120 L135 30 L145 12 L158 50 L170 4 L182 44 L192 30 H260 L270 22 L280 30 H400" fill="none" stroke="rgb(255 255 255 / .12)" strokeWidth="2" />
      <path className="rx-ecg" d="M0 30 H120 L135 30 L145 12 L158 50 L170 4 L182 44 L192 30 H260 L270 22 L280 30 H400" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Small tilting-capsule loader. */
export function PillLoader({ size = 28 }) {
  return (
    <span className="rx-pill-spin inline-flex" style={{ width: size, height: size / 2.4 }} aria-hidden="true">
      <span className="flex-1 rounded-l-full bg-primary" />
      <span className="flex-1 rounded-r-full bg-accent" />
    </span>
  );
}
