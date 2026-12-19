'use client';
import { useState } from 'react';
import { LIMITS } from '@/lib/contracts/protocol';
import type { Project } from '@/hooks/useProject';
import { button } from '../SourcesTab';
import { Modal } from './Modal';
import { normalizeQuestionSelection, OWNER, subtle, toggleQuestionSelection, type Item } from './model';

export function PrepareQuestionnaireDialog({ project, items, selected, onSelect, onPublish, onClose }: {
  project: Project; items: Item[]; selected: string[]; onSelect: (ids: string[]) => void;
  onPublish: (ids: string[], expectedScopeRevision: number) => Promise<void>; onClose: () => void;
}) {
  const { job, canWrite, busy } = project;
  const [step, setStep] = useState<'select' | 'preview'>('select');
  const [opened, setOpened] = useState(() => job?.scopeRevision ?? -1);
  const eligibleIds = items.map((item) => item.test.id);
  const live = normalizeQuestionSelection(selected, eligibleIds);
  const dropped = selected.length - live.length;
  const chosen = items.filter((i) => live.includes(i.test.id)); // server order
  const moved = !!job && job.scopeRevision !== opened;
  const blocked = !job || job.questionnaires.some((q) => q.status !== 'revoked');
  const full = live.length >= LIMITS.questions;
  const toggle = (id: string) => onSelect(toggleQuestionSelection(live, id, eligibleIds));
  const canPublish = canWrite && !busy && !moved && !blocked && chosen.length >= 1 && chosen.length <= LIMITS.questions;
  const wording = (i: Item) => i.test.clientQuestion ?? i.question?.wording ?? i.test.question;

  return <Modal title={step === 'select' ? 'Prepare questionnaire' : 'Preview questionnaire'} onClose={onClose}>
    {project.message && <p role="alert" className="mt-2 text-sm text-status-error">{project.message}</p>}
    {moved && <div role="alert" className="mt-3 rounded-xl border border-status-warning-border bg-status-warning-surface p-3 text-sm text-status-warning">The project changed while this was open (scope revision {opened} to {job?.scopeRevision}). Check the selection again before publishing.
      <button type="button" onClick={() => setOpened(job?.scopeRevision ?? -1)} className="mt-1 block min-h-11 font-semibold underline">I have reviewed the changes</button></div>}
    {blocked && job && <p className="mt-3 text-sm text-status-warning">A questionnaire is already open. Revoke it before publishing another.</p>}
    {step === 'select' ? <>
      <p className="mt-2 text-sm text-ink-muted">Choose 1 to {LIMITS.questions} questions. Only client-eligible decisions from the compiler are listed, in the server&apos;s order. Wording and options cannot be edited.</p>
      <p className="mt-2 text-sm font-semibold text-ink">{live.length} of {LIMITS.questions} selected</p>
      {dropped > 0 && <p className="text-sm text-status-warning">{dropped} earlier selection{dropped > 1 ? 's are' : ' is'} no longer eligible and will not be sent.</p>}
      <ul className="mt-3 space-y-2">
        {items.map((i) => {
          const on = live.includes(i.test.id);
          return <li key={i.test.id}><label className={`flex gap-3 rounded-xl border p-3 ${on ? 'border-primary bg-lavenderSoft' : 'border-line'}`}>
            <input type="checkbox" className="mt-1" checked={on} disabled={!on && full} onChange={() => toggle(i.test.id)} />
            <span className="min-w-0">
              <span className="block break-words text-sm font-semibold text-ink">{wording(i)}</span>
              <span className="block text-xs text-ink-muted">{OWNER[i.test.owner]}, {i.test.blocking ? 'blocking' : 'non-blocking'}, priority {i.test.priority}{i.recommended ? ', recommended next' : ''}</span>
              <span className="block break-words text-xs text-ink-muted">{i.question?.kind === 'choice' ? `Options: ${i.question.options.map((o) => o.label).join(' / ')}` : 'Free-text answer'}</span>
            </span>
          </label></li>;
        })}
      </ul>
      {!items.length && <p className="mt-3 text-sm text-ink-muted">No client-eligible questions right now.</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className={button} disabled={!live.length} onClick={() => setStep('preview')}>Preview questionnaire</button>
        <button type="button" className={subtle} onClick={onClose}>Cancel</button>
      </div>
    </> : <>
      <p className="mt-2 text-sm text-ink-muted">Preview only: nothing is published yet. The questionnaire will represent scope revision {opened}. If the scope changes after publishing, its answers become stale and cannot be accepted. The server fixes the final wording and options when it publishes.</p>
      <div className="mt-3 rounded-card border border-line bg-bg p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">What your client will be asked</p>
        <p className="mt-1 break-words font-display text-xl text-primary-dark">{job?.title}</p>
        <ol className="mt-3 space-y-4">
          {chosen.map((i, n) => <li key={i.test.id}>
            <p className="break-words text-sm font-semibold text-ink">{n + 1}. {wording(i)} <span className="text-xs font-normal text-status-error">(answer required)</span></p>
            {i.question?.kind === 'choice'
              ? <ul className="mt-2 space-y-1">{i.question.options.map((o) => <li key={o.id} className="flex items-center gap-2 text-sm text-ink"><input type="radio" disabled aria-label={o.label} />{o.label}{o.requiresText && <span className="text-xs text-ink-muted">(asks for details)</span>}</li>)}</ul>
              : <textarea disabled rows={2} aria-label="Answer field" className="mt-2 w-full rounded-xl border border-line bg-surface p-2 text-sm" />}
          </li>)}
        </ol>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className={button} disabled={!canPublish} onClick={() => void onPublish(chosen.map((i) => i.test.id), opened)}>{busy ? 'Publishing...' : 'Publish questionnaire'}</button>
        <button type="button" className={subtle} onClick={() => setStep('select')}>Back to selection</button>
      </div>
    </>}
  </Modal>;
}