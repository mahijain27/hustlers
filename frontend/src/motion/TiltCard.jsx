import React, { useEffect, useRef } from 'react';
import { attachTilt } from './tilt.js';

/** Wrapper that gives any card a subtle 3D tilt. `max` = degrees (keep small on dashboards). */
function TiltCard({ as: Tag = 'div', max = 5, className = '', children, ...props }) {
  const ref = useRef(null);
  useEffect(() => attachTilt(ref.current, { max }), [max]);
  return (
    <Tag ref={ref} className={className} {...props}>
      {children}
    </Tag>
  );
}

export default TiltCard;
