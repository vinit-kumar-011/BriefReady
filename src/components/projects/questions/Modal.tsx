'use client';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { showNativeDialog } from '@/lib/brief/native-dialog';

export function Modal({ title, onClose, children, drawer = false }: { title: string; onClose: () => void; children: ReactNode; drawer?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    // Do not close the native dialog in effect cleanup. React Strict Mode replays
    // effects in development; close() queues a native close event which can then
    // call onClose and reset the parent state immediately after the replay.
    showNativeDialog(ref.current);
  }, []);
  return <dialog ref={ref} onClose={onClose} aria-labelledby={titleId} className={drawer
    ? 'br-motion-dialog m-0 ml-auto h-dvh max-h-dvh w-[min(100vw,44rem)] max-w-none overscroll-contain overflow-y-auto bg-surface p-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-pop backdrop:bg-black/50'
    : 'br-motion-dialog m-auto max-h-[90dvh] w-[min(94vw,40rem)] overflow-y-auto overscroll-contain rounded-card bg-surface p-5 shadow-pop backdrop:bg-black/50'}>
    <div className="flex items-start justify-between gap-3">
      <h2 id={titleId} tabIndex={-1} autoFocus className="min-w-0 break-words font-display text-2xl text-primary-dark">{title}</h2>
      <button type="button" onClick={() => ref.current?.close()} aria-label={`Close ${title}`} className="min-h-11 min-w-11 shrink-0 px-2 text-sm font-semibold text-ink-muted hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">Close</button>
    </div>
    {children}
  </dialog>;
}
