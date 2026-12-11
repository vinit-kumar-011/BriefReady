'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { FileText, MessageSquare, ScanSearch } from 'lucide-react';
import { request } from '@/lib/api-client';
import { CreateJob } from '@/lib/contracts/schemas';
import { LIMITS } from '@/lib/contracts/protocol';
import { classifyError } from '@/lib/dashboard/errors';
import { LOGIN_PATH } from '@/lib/dashboard/routes';
import { useJobs } from '@/hooks/use-jobs';
import { useCountdown } from '@/hooks/use-countdown';

export function CreateProjectForm() {
  const router = useRouter();
  const server = useJobs(); // listJobs doubles as the availability check
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [unsure, setUnsure] = useState(false);
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const wait = useCountdown(retryAt);
  const lock = useRef(false);
  const visit = useRef(0);
  // Cache Components keeps hidden routes alive, so reset the form on leaving.
  useLayoutEffect(() => () => { visit.current += 1; lock.current = false; setBusy(false); setTitle(''); setError(''); setUnsure(false); }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (lock.current || server.loading || server.error || unsure || wait > 0) return;
    const input = CreateJob.safeParse({ title });
    if (!input.success) return setError(`Enter a project title of 1 to ${LIMITS.title} characters.`);
    lock.current = true; setBusy(true); setError('');
    const started = visit.current;
    try {
      const started = visit.current;
      const job = await request('createJob', {}, input.data);
      if (started !== visit.current) return;
      router.push(`/jobs/${encodeURIComponent(job.id)}?tab=overview`);
    } catch (err) {
      const info = classifyError(err);
      if (started !== visit.current) return;
      if (info.retryAfterSeconds) setRetryAt(Date.now() + info.retryAfterSeconds * 1000);
      if (!['validation', 'rate_limited', 'unauthorized'].includes(info.kind)) { setUnsure(true); void server.refresh(); }
      setError(info.fieldErrors?.title?.join(' ') ?? info.message);
      lock.current = false; setBusy(false);
    }
  }

  return <div className="space-y-5">
    <Link href="/dashboard" className="text-sm font-semibold text-primary hover:underline">Back to dashboard</Link>
    <div className="grid items-start gap-6 lg:grid-cols-2">
      <form onSubmit={submit} noValidate className="rounded-card border border-line bg-surface p-6 shadow-card">
        <h1 className="font-display text-4xl text-primary-dark">Start with a little clarity.</h1>
        <p className="mt-3 text-sm text-ink-muted">Every project begins with understanding what the client needs.</p>
        {server.error && <div role="alert" className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">{server.error.message} {server.error.kind === 'unauthorized' ? <Link href={LOGIN_PATH} className="font-semibold underline">Sign in</Link> : <button type="button" onClick={server.refresh} className="font-semibold underline">Retry</button>}</div>}
        <label htmlFor="title" className="mt-6 block text-sm font-semibold text-ink">Project title</label>
        <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={LIMITS.title} aria-invalid={!!error} aria-describedby="title-error" className="mt-2 min-h-12 w-full rounded-xl border border-line bg-surface px-4 text-ink focus:outline-none focus:ring-2 focus:ring-primary" />
        <p id="title-error" role="alert" className="mt-2 text-sm text-red-700">{error}</p>
        {wait > 0 && <p className="text-sm text-amber-700">Try again in {wait}s.</p>}
        {unsure && <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">The project may already have been created. <Link href="/dashboard" className="underline">Check the dashboard</Link> before trying again.
          {server.jobs?.filter((j) => j.title === title).map((j) => <Link key={j.id} href={`/jobs/${j.id}`} className="block font-semibold underline">Open the existing project with this title</Link>)}
          <button type="button" disabled={server.loading || !!server.error} onClick={() => setUnsure(false)} className="block min-h-11 font-semibold underline">I checked, let me submit again</button></div>}
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="submit" disabled={busy || server.loading || !!server.error || unsure || wait > 0} className="min-h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50">{busy ? 'Creating project…' : 'Create project'}</button>
          <Link href="/dashboard" className="inline-flex min-h-11 items-center rounded-xl border border-line px-5 text-sm font-semibold text-ink">Cancel</Link>
        </div>
      </form>
      <aside className="rounded-card bg-gradient-sidebar p-6 text-white">
        <ol className="space-y-5">
          {([['Capture', 'Add what the client has told you.', FileText], ['Clarify', 'Resolve what is vague or missing.', MessageSquare], ['Compile', 'Turn the scope into a checked brief.', ScanSearch]] as const).map(([name, text, Icon]) => <li key={name} className="flex gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10"><Icon aria-hidden className="h-5 w-5" /></span><div><p className="font-display text-xl">{name}</p><p className="text-sm text-white/70">{text}</p></div></li>)}
        </ol>
        <p className="mt-6 border-t border-white/10 pt-4 text-sm text-white/70">After creation you land in the project’s workspace. Adding requirements and compiling arrive in the next stage.</p>
      </aside>
    </div>
  </div>;
}