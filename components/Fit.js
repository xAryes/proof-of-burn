'use client';
import { useEffect, useRef, useState } from 'react';
import FoilCard from './FoilCard';
import { CARD_W, CARD_H } from './drawCard';

// FoilCard sized to fit its box in both directions.
export default function Fit({ max = 900, ...props }) {
  const box = useRef(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = box.current;
    const ro = new ResizeObserver(([e]) => {
      const { width, height } = e.contentRect;
      setW(Math.floor(Math.min(max, width, height > 0 ? height * CARD_W / CARD_H : width)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [max]);
  return (
    <div ref={box} className="fitbox">
      {w > 0 && <FoilCard width={w} {...props} />}
    </div>
  );
}
