'use client';
import { useEffect, useRef, type ReactNode } from 'react';

export function Modal({ title, onClose, children, drawer = false }: { title: string; onClose: () => void; children: ReactNode; drawer?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return <dialog ref={ref} onClose={onClose} aria-label={title} className={drawer
    ? 'br-motion-dialog m-0 ml-auto h-dvh max-h-dvh w-[min(100vw,44rem)] max-w-none overflow-y-auto bg-surface p-5 shadow-pop backdrop:bg-black/50'
    : 'br-motion-dialog m-auto max-h-[90vh] w-[min(94vw,40rem)] overflow-y-auto rounded-card bg-surface p-5 shadow-pop backdrop:bg-black/50'}>
    <div className="flex items-start justify-between gap-3">
      <h2 className="font-display text-2xl text-primary-dark">{title}</h2>
      <button type="button" onClick={() => ref.current?.close()} className="min-h-11 px-2 text-sm font-semibold text-ink-muted hover:text-primary">Close</button>
    </div>
    {children}
  </dialog>;
}