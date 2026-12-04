import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ShieldPlus } from 'lucide-react';
import { EASE_IN_OUT } from './ease.js';
import useReducedMotion from './useReducedMotion.js';

const section = (path) => path.split('/')[1] || 'home';

/**
 * Cinematic curtain when moving between big areas (landing -> a portal, portal -> sign out).
 * In-page navigation inside a portal uses the lighter <PageTransition> instead.
 */
function RouteCurtain() {
  const { pathname } = useLocation();
  const reduced = useReducedMotion();
  const prev = useRef(section(pathname));
  const [show, setShow] = useState(false);

  useEffect(() => {
    const now = section(pathname);
    if (now !== prev.current) {
      prev.current = now;
      if (!reduced) {
        setShow(true);
        const t = setTimeout(() => setShow(false), 650);
        return () => clearTimeout(t);
      }
    }
    return undefined;
  }, [pathname, reduced]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="curtain"
          className="fixed inset-0 z-[100] bg-ink flex items-center justify-center pointer-events-none"
          initial={{ clipPath: 'inset(100% 0 0 0)' }}
          animate={{ clipPath: 'inset(0% 0 0 0)' }}
          exit={{ clipPath: 'inset(0 0 100% 0)' }}
          transition={{ duration: 0.55, ease: EASE_IN_OUT }}
        >
          <motion.div
            className="flex items-center gap-3 text-white"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.4, ease: EASE_IN_OUT }}
          >
            <span className="w-11 h-11 rounded-2xl bg-accent text-ink flex items-center justify-center">
              <ShieldPlus size={22} strokeWidth={2.2} />
            </span>
            <span className="text-xl font-extrabold tracking-tight">
              RxGuard<span className="font-serif-italic text-accent text-2xl"> ai</span>
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default RouteCurtain;
