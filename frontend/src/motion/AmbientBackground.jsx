import React, { useEffect, useRef } from 'react';
import useReducedMotion from './useReducedMotion.js';

/**
 * Soft gradient mesh + a few drifting particles, fixed behind the content.
 * - 2D canvas (cheap), capped particle count, pauses when the tab is hidden
 * - reduced motion: static gradient, no particles
 * - never above content (z -10, no pointer events), low contrast for readability
 */
function AmbientBackground({ density = 1, className = '' }) {
  const canvasRef = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return undefined;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, raf = 0, dots = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const ink = () => (document.documentElement.classList.contains('dark') ? '214,242,110' : '31,111,92');

    const resize = () => {
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.min(70, Math.round((w * h) / 26000 * density));
      dots = Array.from({ length: n }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        r: 0.6 + Math.random() * 1.8,
        vx: (Math.random() - 0.5) * 0.12, vy: -0.05 - Math.random() * 0.16,
        a: 0.12 + Math.random() * 0.3, p: Math.random() * Math.PI * 2,
      }));
    };
    const draw = (t) => {
      ctx.clearRect(0, 0, w, h);
      const c = ink();
      for (const d of dots) {
        d.x += d.vx; d.y += d.vy;
        if (d.y < -4) { d.y = h + 4; d.x = Math.random() * w; }
        if (d.x < -4) d.x = w + 4; else if (d.x > w + 4) d.x = -4;
        const alpha = d.a * (0.65 + 0.35 * Math.sin(t / 1400 + d.p));
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${c},${alpha})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    const vis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(draw);
    };
    resize();
    raf = requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', vis);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [reduced, density]);

  return (
    <div aria-hidden="true" className={`pointer-events-none fixed inset-0 -z-10 overflow-hidden ${className}`}>
      <div className="rx-mesh absolute inset-0" />
      {!reduced && <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />}
    </div>
  );
}

export default AmbientBackground;
