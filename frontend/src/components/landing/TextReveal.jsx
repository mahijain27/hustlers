import React from 'react';
import { motion } from 'framer-motion';
import { EASE_OUT } from '../../motion/ease.js';

/** Word-by-word masked reveal. Pass lines: [{ text, className }]. */
function TextReveal({ lines, as: Tag = 'h1', className = '', delay = 0.15, reduced }) {
  let i = 0;
  return (
    <Tag className={className}>
      {lines.map((line, li) => (
        <span key={li} className="block">
          {line.text.split(' ').map((word, wi) => {
            const d = delay + (i++) * 0.07;
            return (
              <span key={wi} className="inline-block overflow-hidden align-bottom pb-[0.08em] -mb-[0.08em] mr-[0.22em] last:mr-0">
                <motion.span
                  className={`inline-block ${line.className || ''}`}
                  initial={reduced ? false : { y: '110%', rotate: 4 }}
                  animate={{ y: '0%', rotate: 0 }}
                  transition={{ duration: 1.1, ease: EASE_OUT, delay: d }}
                >
                  {word}
                </motion.span>
              </span>
            );
          })}
        </span>
      ))}
    </Tag>
  );
}

export default TextReveal;
