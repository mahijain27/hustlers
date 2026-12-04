import { prefersReducedMotion, hasFinePointer } from './useReducedMotion.js';

/**
 * 3D tilt for one element: follows the pointer with perspective, a soft glare and lift.
 * Writes CSS variables only (styles live in .rx-tilt in index.css), one rAF per move.
 * Skipped on touch screens and for reduced motion. Returns a cleanup function.
 */
export function attachTilt(el, { max = 8 } = {}) {
  if (!el || prefersReducedMotion() || !hasFinePointer()) return () => {};
  el.classList.add('rx-tilt');
  let raf = 0;
  let pending = null;
  const apply = () => {
    raf = 0;
    if (!pending) return;
    const { x, y } = pending;
    el.style.setProperty('--rx', `${(0.5 - y) * max * 2}deg`);
    el.style.setProperty('--ry', `${(x - 0.5) * max * 2}deg`);
    el.style.setProperty('--gx', `${x * 100}%`);
    el.style.setProperty('--gy', `${y * 100}%`);
  };
  const move = (e) => {
    const r = el.getBoundingClientRect();
    pending = { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
    if (!raf) raf = requestAnimationFrame(apply);
  };
  const enter = () => el.classList.add('is-tilting');
  const leave = () => {
    pending = null;
    el.classList.remove('is-tilting');
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };
  el.addEventListener('pointerenter', enter);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  return () => {
    cancelAnimationFrame(raf);
    el.removeEventListener('pointerenter', enter);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerleave', leave);
    el.classList.remove('rx-tilt', 'is-tilting');
  };
}

/** Attach tilt to every [data-tilt] inside root (data-tilt="6" sets the max angle). */
export function attachTiltAll(root) {
  if (!root) return () => {};
  const offs = [...root.querySelectorAll('[data-tilt]')].map((el) => attachTilt(el, { max: parseFloat(el.dataset.tilt) || 8 }));
  return () => offs.forEach((off) => off());
}
