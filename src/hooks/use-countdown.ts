'use client';

import { useEffect, useState } from 'react';

// Seconds remaining until `until` (epoch ms). Returns 0 when null or elapsed.
export function useCountdown(until: number | null): number {
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    if (until === null) return;
    setNow(Date.now());
    const id = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= until) window.clearInterval(id);
    }, 500);
    return () => window.clearInterval(id);
  }, [until]);

  if (until === null) return 0;
  return Math.max(0, Math.ceil((until - now) / 1000));
}
