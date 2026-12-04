import { useLayoutEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from './useReducedMotion.js';

gsap.registerPlugin(ScrollTrigger);

/**
 * Attaches GSAP ScrollTrigger animations to markup inside `rootRef` via data attributes:
 *   [data-section]                      soft settle-in of the whole section
 *   [data-reveal="heading"]             headings/kicker lines, staggered per section
 *   [data-stagger] > [data-reveal=item] cards/steps, staggered as the group enters
 *   [data-progress]                     line that draws while the section scrolls (scrub)
 *   [data-parallax="speed"]             background element drift (scrub)
 * Reduced motion: nothing is animated, content is simply visible.
 */
export default function useScrollReveal(rootRef) {
  useLayoutEffect(() => {
    if (!rootRef.current || prefersReducedMotion()) return undefined;
    const ctx = gsap.context(() => {
      const ease = 'expo.out';

      gsap.utils.toArray('[data-section]').forEach((sec) => {
        const heads = sec.querySelectorAll('[data-reveal="heading"]');
        if (heads.length) {
          gsap.from(heads, {
            yPercent: 40, opacity: 0, duration: 1.2, ease, stagger: 0.1,
            scrollTrigger: { trigger: sec, start: 'top 78%', once: true },
          });
        }
        sec.querySelectorAll('[data-stagger]').forEach((group) => {
          const items = group.querySelectorAll('[data-reveal="item"]');
          gsap.from(items, {
            y: 70, opacity: 0, scale: 0.96, duration: 1.1, ease, stagger: 0.09,
            scrollTrigger: { trigger: group, start: 'top 82%', once: true },
            clearProps: 'transform,opacity', // leave hover/tilt transforms free afterwards
          });
        });
        const bar = sec.querySelector('[data-progress]');
        if (bar) {
          const vertical = window.matchMedia('(max-width: 767px)').matches;
          gsap.fromTo(bar, { [vertical ? 'scaleY' : 'scaleX']: 0 }, {
            [vertical ? 'scaleY' : 'scaleX']: 1, ease: 'none',
            scrollTrigger: { trigger: sec, start: 'top 65%', end: 'bottom 70%', scrub: 0.8 },
          });
        }
      });

      gsap.utils.toArray('[data-parallax]').forEach((el) => {
        const speed = parseFloat(el.dataset.parallax) || 0.2;
        gsap.to(el, {
          y: () => speed * window.innerHeight, ease: 'none',
          scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true },
        });
      });

      // Hero: copy drifts up and fades as the page leaves it
      const hero = document.querySelector('[data-hero-copy]');
      if (hero) {
        gsap.to(hero, {
          y: -120, opacity: 0, ease: 'none',
          scrollTrigger: { trigger: hero.closest('header'), start: 'top top', end: 'bottom 20%', scrub: true },
        });
      }
    }, rootRef);
    // images/fonts can change heights after first paint
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener('load', refresh);
    document.fonts?.ready.then(refresh);
    return () => {
      window.removeEventListener('load', refresh);
      ctx.revert();
    };
  }, [rootRef]);
}
