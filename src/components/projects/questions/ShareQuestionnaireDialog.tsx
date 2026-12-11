'use client';
import { useState } from 'react';
import { button } from '../SourcesTab';
import { Modal } from './Modal';
import { subtle } from './model';

const field = 'mt-1 w-full rounded-xl border border-line bg-bg p-3 text-sm text-ink';

// The URL lives only in component memory. It is never stored, logged or sent elsewhere.
export function ShareQuestionnaireDialog({ url, onClose }: { url: string; onClose: () => void }) {
  const [note, setNote] = useState('');
  const message = `Hi! I've prepared a few clarification questions to make sure I understand your project requirements correctly. Please review them here: ${url}`;
  async function copy(text: string, label: string) {
    try { await navigator.clipboard.writeText(text); setNote(`${label} copied.`); }
    catch { setNote('Copying failed. Select the text below and copy it manually.'); }
  }
  return <Modal title="Questionnaire published" onClose={onClose}>
    <p className="mt-2 text-sm text-ink">Your questions are live. Send this link to your client.</p>
    <p className="mt-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">This link is shown only now and cannot be recovered later. If it is lost, revoke this questionnaire and publish a new one.</p>
    <label className="mt-3 block text-sm font-semibold text-ink">Questionnaire link<input readOnly value={url} onFocus={(e) => e.currentTarget.select()} className={field} /></label>
    <label className="mt-3 block text-sm font-semibold text-ink">Message for your client<textarea readOnly rows={4} value={message} onFocus={(e) => e.currentTarget.select()} className={field} /></label>
    <p role="status" className="mt-2 min-h-5 text-sm text-primary-dark">{note}</p>
    <div className="mt-2 flex flex-wrap gap-3">
      <button type="button" className={button} onClick={() => void copy(url, 'Link')}>Copy link</button>
      <button type="button" className={button} onClick={() => void copy(message, 'Message')}>Copy client message</button>
      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-semibold text-ink">Open questionnaire</a>
      <button type="button" className={subtle} onClick={onClose}>Close</button>
    </div>
  </Modal>;
}