'use client';
import { useState } from 'react';
import type { Job } from '@/lib/contracts/schemas';
import type { Project } from '@/hooks/useProject';
import { VerdictBadge } from '@/components/dashboard/VerdictBadge';
import { formatAbsolute, shortId } from '@/lib/dashboard/format';
import { button } from '../SourcesTab';
import { Modal } from './Modal';
import { REVIEW, chip, subtle } from './model';
import { canAcceptResponse } from '@/lib/brief/stage4-guards';

const OUTCOME = { applied: 'Applied', unresolved_unknown: 'Left unresolved (unknown answer)', needs_manual_review: 'Needs your manual review', dismissed: 'Dismissed' } as const;

// Shows the server's reviewPreview projection. Nothing is simulated or computed here.
export function ImpactPreview({ job, responseId }: { job: Job; responseId?: string }) {
  const p = job.reviewPreview;
  if (!p || (responseId && p.responseId !== responseId)) return <p className="text-sm text-ink-muted">No server impact preview is available{responseId ? ' for this response' : ''}. Refresh the project to load the latest projection.</p>;
  const label = (id: string) => job.state.tests.find((t) => t.id === id)?.question ?? id;
  const now = new Set(job.compile.blockers.map((b) => b.id));
  const next = new Set(p.blockers.map((b) => b.id));
  const added = p.blockers.filter((b) => !now.has(b.id));
  const cleared = job.compile.blockers.filter((b) => !next.has(b.id));
  const groups: [string, string[]][] = [['Would resolve', p.resolvedTestIds], ['Would activate', p.activatedTestIds], ['Would deactivate', p.deactivatedTestIds], ['Would reopen', p.reopenedTestIds]];
  return <div className="space-y-3 text-sm text-ink">
    <p className="rounded-xl border border-dashed border-primary bg-lavenderSoft/40 p-2 text-xs font-semibold text-primary-dark">Proposed change projected by the server. Nothing has been applied.</p>
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-ink-muted">Verdict now</span>{job.compiledAt ? <VerdictBadge verdict={job.compile.verdict} /> : <span>Not compiled</span>}
      <span aria-hidden>{'\u2192'}</span><span className="text-xs text-ink-muted">if accepted</span><VerdictBadge verdict={p.verdict} />
    </div>
    <p>Blockers: {job.compile.blockers.length} now, {p.blockers.length} if accepted.</p>
    {groups.filter(([, ids]) => ids.length).map(([title, ids]) => <div key={title}><p className="font-semibold">{title} ({ids.length})</p><ul className="ml-4 list-disc">{ids.map((id) => <li key={id} className="break-words">{label(id)}</li>)}</ul></div>)}
    {added.length > 0 && <div><p className="font-semibold text-status-error">New blockers</p><ul className="ml-4 list-disc">{added.map((b) => <li key={b.id} className="break-words">{b.message}</li>)}</ul></div>}
    {cleared.length > 0 && <div><p className="font-semibold text-verdict-compiled">Blockers cleared</p><ul className="ml-4 list-disc">{cleared.map((b) => <li key={b.id} className="break-words">{b.message}</li>)}</ul></div>}
  </div>;
}

export function ResponseReviewDrawer({ project, responseId, onClose }: { project: Project; responseId: string; onClose: () => void }) {
  const { job, canWrite, busy } = project;
  const [confirm, setConfirm] = useState<'accept' | 'reopen' | null>(null);
  const [opened, setOpened] = useState(() => job?.scopeRevision ?? -1);
  // Accepting always needs the server's impact preview for this response (canAcceptResponse).
  const response = job?.responses.find((r) => r.id === responseId);
  const questionnaire = job?.questionnaires.find((q) => q.id === response?.questionnaireId);
  if (!job || !response) return <Modal drawer title="Client response" onClose={onClose}><p className="mt-3 text-sm text-ink-muted">{job ? 'This response is not part of this project.' : 'Unavailable until the project loads. Use Refresh above.'}</p></Modal>;

  const moved = job.scopeRevision !== opened;
  const pending = response.reviewState === 'submitted';
  const hasPreview = job.reviewPreview?.responseId === response.id;
  const answers = response.answers.map((a) => {
    const question = questionnaire?.questions.find((q) => q.id === a.questionId);
    const option = question?.options.find((o) => o.id === a.optionId);
    const test = job.state.tests.find((t) => t.id === question?.testIds[0]);
    const result = response.applicationResults.find((r) => r.questionId === a.questionId);
    const kind = option ? (option.semantics === 'value' ? (option.requiresText ? 'Option with details' : 'Valid option') : option.semantics === 'unknown' ? 'Unknown answer' : 'Other or custom answer')
      : a.optionId ? 'Unrecognised option' : 'Free-text answer';
    return { a, question, option, test, result, kind, unknown: option?.semantics === 'unknown', check: !option || option.semantics === 'other' || option.requiresText };
  });
  const unknownCount = answers.filter((x) => x.unknown).length;
  const checkCount = answers.filter((x) => x.check).length;
  const canAccept = canWrite && !moved && canAcceptResponse(job, response.id);
  const canDismiss = canWrite && pending && !moved;

  async function review(action: 'accept' | 'reopen') {
    if (!response) return;
    const r = await project.mutate({ type: 'review', body: { expectedScopeRevision: opened, responseId: response.id, action } });
    if (r.job) setConfirm(null);
  }

  return <Modal drawer title={`Response ${shortId(response.id)}`} onClose={onClose}>
    {project.message && <p role="alert" className="mt-2 text-sm text-status-error">{project.message}</p>}
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
      <span className={chip}>{REVIEW[response.reviewState]}</span>
      <span>Submitted {formatAbsolute(response.submittedAt)}</span>
      {response.reviewedAt && <span>Reviewed {formatAbsolute(response.reviewedAt)}</span>}
      <span>Questionnaire {shortId(response.questionnaireId)}{questionnaire ? `, scope revision ${questionnaire.scopeRevision}` : ''}</span>
    </div>
    {response.stale && <p className="mt-3 rounded-xl border border-status-warning-border bg-status-warning-surface p-3 text-sm text-status-warning">Stale: the scope changed after this questionnaire was published, so this response cannot be accepted. It stays in history. You can dismiss it, then revoke the questionnaire and publish a new one for the current scope.</p>}
    {moved && pending && <div role="alert" className="mt-3 rounded-xl border border-status-warning-border bg-status-warning-surface p-3 text-sm text-status-warning">The project changed while this was open (scope revision {opened} to {job.scopeRevision}). Review the answers and the impact preview again.
      <button type="button" onClick={() => { setOpened(job.scopeRevision); }} className="mt-1 block min-h-11 font-semibold underline">I have reviewed the changes</button></div>}

    <h3 className="mt-5 font-display text-xl text-primary-dark">Answers</h3>
    <ol className="mt-2 space-y-3">
      {answers.map(({ a, question, option, test, result, kind, check }) => <li key={a.questionId} className="rounded-xl border border-line p-3">
        <p className="break-words text-sm font-semibold text-ink">{question?.wording ?? 'Question not found in this questionnaire.'}</p>
        <p className="mt-1 break-words text-sm text-ink">{option ? option.label : ''}{option && a.text ? ': ' : ''}{a.text ?? ''}</p>
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          <span className={check ? 'rounded-full bg-status-warning-surface px-2 py-0.5 font-semibold text-status-warning' : chip}>{kind}</span>
          {result && <span className="rounded-full bg-bg px-2 py-0.5 font-semibold text-ink">{OUTCOME[result.outcome]}</span>}
        </div>
        {test && <p className="mt-1 break-words text-xs text-ink-muted">Decision: {test.question} (owner {test.owner}, {test.blocking ? 'blocking' : 'non-blocking'})</p>}
      </li>)}
    </ol>
    {pending && <p className="mt-2 text-xs text-ink-muted">A submitted answer does not resolve anything by itself. The server decides each answer&apos;s outcome when you accept.</p>}

    <h3 className="mt-5 font-display text-xl text-primary-dark">Impact preview</h3>
    <div className="mt-2">{pending ? <ImpactPreview job={job} responseId={response.id} /> : <p className="text-sm text-ink-muted">This response has been reviewed; the outcomes above are what the server applied.</p>}</div>

    {pending && <div className="mt-5 space-y-3 border-t border-line pt-4">
      {!hasPreview && !response.stale && <p className="text-sm text-status-warning">Accepting needs the server&apos;s impact preview for this response. Refresh the project to load it.</p>}
      <div className="flex flex-wrap gap-3">
        <button type="button" className={button} disabled={!canAccept} onClick={() => setConfirm('accept')}>Accept response</button>
        <button type="button" className={subtle} disabled={!canDismiss} onClick={() => setConfirm('reopen')}>Dismiss response</button>
      </div>
    </div>}

    {confirm === 'accept' && <Modal title="Accept this response?" onClose={() => setConfirm(null)}>
      {project.message && <p role="alert" className="mt-2 text-sm text-status-error">{project.message}</p>}
      <ul className="mt-3 ml-4 list-disc space-y-1 text-sm text-ink">
        <li>The whole response is applied by the server, creating a new scope revision.</li>
        {unknownCount > 0 && <li>{unknownCount} unknown answer{unknownCount > 1 ? 's' : ''} will stay unresolved.</li>}
        {checkCount > 0 && <li>{checkCount} answer{checkCount > 1 ? 's' : ''} may need your manual review afterwards.</li>}
        <li>{hasPreview ? `Projected verdict: ${job.reviewPreview?.verdict}.` : 'No projected impact was available.'}</li>
      </ul>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className={button} disabled={!canAccept} onClick={() => void review('accept')}>{busy ? 'Accepting...' : 'Accept response'}</button>
        <button type="button" className={subtle} onClick={() => setConfirm(null)}>Cancel</button>
      </div>
    </Modal>}
    {confirm === 'reopen' && <Modal title="Dismiss this response?" onClose={() => setConfirm(null)}>
      {project.message && <p role="alert" className="mt-2 text-sm text-status-error">{project.message}</p>}
      <p className="mt-3 text-sm text-ink">Dismissing marks the response as reopened. Its answers are not applied to your scope, and it stays in history. To collect new answers, revoke the questionnaire and publish a new one.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className={button} disabled={!canDismiss} onClick={() => void review('reopen')}>{busy ? 'Dismissing...' : 'Dismiss response'}</button>
        <button type="button" className={subtle} onClick={() => setConfirm(null)}>Cancel</button>
      </div>
    </Modal>}
  </Modal>;
}
