import React from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { EASE_OUT } from './ease.js';
import useReducedMotion from './useReducedMotion.js';

/** Soft lift + fade for each page inside a portal (enter only, so navigation never waits). */
function PageTransition({ children }) {
  const { pathname } = useLocation();
  const reduced = useReducedMotion();
  if (reduced) return children;
  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

export default PageTransition;
