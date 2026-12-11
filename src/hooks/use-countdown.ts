'use client';

import { useEffect, useState } from 'react';

type CountdownSnapshot = { until: number; remaining: number };

// Never read the wall clock during prerender. The countdown starts in the browser.
export function useCountdown(until: number | null): number {
  const [snapshot, setSnapshot] = useState<CountdownSnapshot | null>(null);

  useEffect(() => {
    if (until === null) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setSnapshot({ until, remaining });
      return remaining;
    };

    if (tick() === 0) return;
    const id = window.setInterval(() => {
      if (tick() === 0) window.clearInterval(id);
    }, 500);

    return () => window.clearInterval(id);
  }, [until]);

  if (until === null) return 0;
  // Keep retry disabled until the browser has measured this deadline.
  return snapshot?.until === until ? snapshot.remaining : 1;
}
