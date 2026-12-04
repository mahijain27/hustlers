import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import useReducedMotion from './useReducedMotion.js';

gsap.registerPlugin(ScrollTrigger);

const LenisContext = createContext(null);
/** The active Lenis instance (or null when reduced motion / not mounted). */
export const useLenis = () => useContext(LenisContext);

/**
 * Smooth (inertial) scrolling with Lenis, kept in sync with GSAP ScrollTrigger.
 * `wrapperRef` = a scrolling element (the app shell's <main>); omit for the window.
 * Nested scroll areas (dropdowns, tables) keep native scrolling.
 */
export function SmoothScroll({ wrapperRef, children }) {
  const reduced = useReducedMotion();
  const [lenis, setLenis] = useState(null);
  const tick = useRef(null);

  useEffect(() => {
    if (reduced) return undefined;
    const wrapper = wrapperRef?.current || undefined;
    const instance = new Lenis({
      wrapper,
      content: wrapper?.firstElementChild || undefined,
      duration: 1.15,
      easing: (t) => 1 - Math.pow(1 - t, 4), // quart-out
      smoothWheel: true,
      allowNestedScroll: true,
      prevent: (node) => !!node.closest?.('[data-lenis-prevent]'),
    });
    if (wrapper) ScrollTrigger.defaults({ scroller: wrapper });
    instance.on('scroll', ScrollTrigger.update);
    tick.current = (time) => instance.raf(time * 1000);
    gsap.ticker.add(tick.current);
    gsap.ticker.lagSmoothing(0);
    setLenis(instance);
    return () => {
      gsap.ticker.remove(tick.current);
      instance.destroy();
      if (wrapper) ScrollTrigger.defaults({ scroller: window });
      setLenis(null);
    };
  }, [reduced, wrapperRef]);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}
