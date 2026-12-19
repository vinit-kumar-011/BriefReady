'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, request } from '@/lib/api-client';
import type { RequestFor, ResultFor } from '@/lib/contracts/schemas';
import { LIMITS } from '@/lib/contracts/protocol';
import { useCountdown } from '@/hooks/use-countdown';
import { AppButton } from '@/components/ui/app-button';
import { QuestionnaireError } from './QuestionnaireError';
import { QuestionnaireFooter } from './QuestionnaireFooter';
import { QuestionnaireHeader } from './QuestionnaireHeader';
import { QuestionnaireIntro } from './QuestionnaireIntro';
import { QuestionnaireLoading } from './QuestionnaireLoading';
import { QuestionnaireUnavailable } from './QuestionnaireUnavailable';

type Form = ResultFor<'getQuestionnaire'>;
type Answer = RequestFor<'submitQuestionnaire'>['answers'][number];
type View = 'loading' | 'ready' | 'unavailable' | 'error' | 'received';
type Draft = { optionId?: string; text?: string };
const codeOf = (e: unknown) => e instanceof ApiError ? e.code : '';

export function QuestionnairePage({ token }: { token: string | null }) {
  return <QuestionnairePageForToken key={token ?? 'no-token'} token={token} />;
}

function QuestionnairePageForToken({ token }: { token: string | null }) {
  const [view, setView] = useState<View>('loading');
  const [form, setForm] = useState<Form | null>(null);
  const [draft, setDraft] = useState<Record<string, Draft>>({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const wait = useCountdown(retryAt);
  const until = useRef(0);
  const lock = useRef(false);
  const epoch = useRef(0);

  const cool = (e: unknown) => {
    if (codeOf(e) !== 'RATE_LIMITED') return;
    const seconds = (e as ApiError).details as { retryAfterSeconds?: number } | null;
    until.current = Date.now() + Math.max(1, seconds?.retryAfterSeconds ?? 60) * 1000;
    setRetryAt(until.current);
  };
  const load = useCallback(async () => {
    if (!token || lock.current || Date.now() < until.current) return;
    const generation = epoch.current;
    lock.current = true;
    setBusy(true);
    setView('loading');
    try {
      const data = await request('getQuestionnaire', { token }, undefined);
      if (generation !== epoch.current) return;
      setForm(data);
      setView('ready');
      setUncertain(false);
      setMessage('');
    } catch (e) {
      if (generation !== epoch.current) return;
      cool(e);
      const code = codeOf(e);
      setView(code === 'NOT_FOUND' ? 'unavailable' : code === 'ALREADY_SUBMITTED' ? 'received' : 'error');
    } finally {
      if (generation === epoch.current) { lock.current = false; setBusy(false); }
    }
  }, [token]);
  useEffect(() => {
    epoch.current++;
    lock.current = false;
    const generation = epoch.current;
    if (token && !lock.current && Date.now() >= until.current) {
      lock.current = true;
      request('getQuestionnaire', { token }, undefined).then((data) => {
        if (generation !== epoch.current) return;
        setForm(data);
        setView('ready');
        setUncertain(false);
        setMessage('');
      }).catch((error: unknown) => {
        if (generation !== epoch.current) return;
        cool(error);
        const code = codeOf(error);
        setView(code === 'NOT_FOUND' ? 'unavailable' : code === 'ALREADY_SUBMITTED' ? 'received' : 'error');
      }).finally(() => {
        if (generation === epoch.current) { lock.current = false; setBusy(false); }
      });
    }
    const requestEpoch = epoch;
    const requestLock = lock;
    return () => { requestEpoch.current++; requestLock.current = false; };
  }, [load, token]);

  const answers: Answer[] | null = form ? (() => {
    const out: Answer[] = [];
    for (const q of form.questions) {
      const value = draft[q.id];
      if (!value) return null;
      const text = value.text?.trim();
      if (q.kind === 'text') {
        if (!text) return null;
        out.push({ questionId: q.id, text });
      } else {
        const option = q.options.find(o => o.id === value.optionId);
        if (!option || (option.requiresText && !text)) return null;
        out.push({ questionId: q.id, optionId: option.id, ...(option.requiresText ? { text: text! } : {}) });
      }
    }
    return out;
  })() : null;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || !answers || lock.current || uncertain || Date.now() < until.current) return;
    const generation = epoch.current;
    lock.current = true;
    setBusy(true);
    setMessage('');
    try {
      await request('submitQuestionnaire', { token }, { answers });
      if (generation !== epoch.current) return;
      setDraft({});
      setView('received');
    } catch (e) {
      if (generation !== epoch.current) return;
      const code = codeOf(e);
      cool(e);
      if (code === 'ALREADY_SUBMITTED') { setDraft({}); setView('received'); }
      else if (code === 'NOT_FOUND') setView('unavailable');
      else if (code === 'VALIDATION_ERROR' || code === 'PAYLOAD_TOO_LARGE') setMessage('Please check your answers and try again.');
      else if (code === 'RATE_LIMITED') setMessage('Too many requests. Please wait before trying again.');
      else { setUncertain(true); setMessage('We could not confirm whether your answers were received. Check the link status before submitting again.'); }
    } finally {
      if (generation === epoch.current) { lock.current = false; setBusy(false); }
    }
  }

  const field = 'br-motion-field br-field br-questionnaire-field mt-2 bg-bg';
  return (
    <div className="relative isolate flex min-h-screen flex-col overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -right-24 -top-28 size-80 rounded-full bg-accent/40 blur-3xl" />
        <div className="absolute -left-28 top-72 size-72 rounded-full bg-lavenderSoft blur-3xl" />
      </div>
      <QuestionnaireHeader />
      <main id="main" className="mx-auto w-full max-w-2xl flex-1 px-4 pb-12 pt-4 sm:px-6 sm:pt-8">
        {view === 'unavailable' ? <QuestionnaireUnavailable /> : view === 'received' ? (
          <section role="status" className="br-motion-enter rounded-card border border-line bg-surface p-8 text-center shadow-card">
            <h1 className="font-display text-3xl text-sidebar">Answers received</h1>
            <p className="mt-3 text-ink-muted">Thank you. Your freelancer will review your answers and decide whether any project details need updating.</p>
          </section>
        ) : <>
          <QuestionnaireIntro title={form?.displayTitle ?? null} questionCount={form?.questions.length ?? null} loading={view === 'loading'} />
          <section aria-labelledby="questions-heading" className="mt-6">
            <h2 id="questions-heading" className="sr-only">Questions</h2>
            {view === 'loading' ? <QuestionnaireLoading /> : view === 'error' ? (
              <QuestionnaireError onRetry={() => void load()} retrying={busy} retryIn={wait} />
            ) : form && (
              <form onSubmit={submit} className="br-motion-stagger space-y-4">
                <p className="text-sm text-ink-muted">Please answer each question before sending your responses.</p>
                {form.questions.map((q, i) => {
                  const value = draft[q.id] ?? {};
                  const option = q.options.find(o => o.id === value.optionId);
                  return <fieldset key={q.id} disabled={busy || uncertain} className="min-w-0 rounded-card border border-line bg-surface p-5 shadow-card">
                    <legend className="max-w-full break-words px-2 text-base font-semibold text-sidebar">{i + 1}. {q.wording} <span className="text-xs font-medium text-ink-muted">(Required)</span></legend>
                    {q.kind === 'choice' && q.options.map(o => (
                      <label key={o.id} className="br-motion-option my-2 flex min-h-11 items-start gap-3 rounded-xl border border-line p-3 text-sm text-ink">
                        <input className="mt-0.5 size-5 shrink-0" type="radio" name={q.id} required checked={value.optionId === o.id} onChange={() => setDraft(d => ({ ...d, [q.id]: { optionId: o.id } }))} />
                        {o.label}
                      </label>
                    ))}
                    {(q.kind === 'text' || option?.requiresText) && <label className="block text-sm text-ink">
                      {q.kind === 'text' ? 'Your answer' : 'Please specify'}
                      <textarea rows={3} required maxLength={LIMITS.answer} className={`${field} min-h-24`} value={value.text ?? ''} onChange={e => setDraft(d => ({ ...d, [q.id]: { ...d[q.id], text: e.target.value } }))} />
                    </label>}
                  </fieldset>;
                })}
                {message && <p role="alert" className="rounded-xl border border-line bg-surface p-3 text-sm text-ink">{message}</p>}
                {uncertain ? <AppButton onClick={() => void load()} disabled={wait > 0} loading={busy}>Check link status</AppButton> :
                  <AppButton type="submit" loading={busy} disabled={!answers || wait > 0}>{wait > 0 ? 'Retry in ' + wait + 's' : 'Send answers'}</AppButton>}
              </form>
            )}
          </section>
        </>}
      </main>
      <QuestionnaireFooter />
    </div>
  );
}
