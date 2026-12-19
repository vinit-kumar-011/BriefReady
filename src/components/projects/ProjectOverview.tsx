import Link from 'next/link';
import type { ReactNode } from 'react';
import { FileText, ScanSearch, MessageSquare, ScrollText } from 'lucide-react';
import type { Job } from '@/lib/contracts/schemas';
import { VerdictBadge } from '@/components/dashboard/VerdictBadge';
import { ActivityTimeline } from './ActivityTimeline';
import { projectGuidance } from '@/lib/dashboard/project-guidance';

export const card = 'rounded-card border border-line bg-surface p-5 shadow-card';
const Title = ({ children }: { children: ReactNode }) => <h2 className="mb-3 font-display text-xl text-primary-dark">{children}</h2>;

export function ProjectOverview({ job, loading, base, stale = false, busy = false }: { job: Job | null; loading: boolean; base: string; stale?: boolean; busy?: boolean }) {
  const compiled = job?.compiledAt ? job.compile : null;
  const waiting = job?.responses.filter((r) => r.reviewState === 'submitted').length;
  const guidance = projectGuidance(job, { stale, busy });
  const next = guidance.tab && guidance.action ? { tab: guidance.tab, text: guidance.action } : null;
  const diagnostics = compiled ? [...compiled.blockers.map((d) => ({ ...d, kind: 'Blocker' })), ...compiled.warnings.map((d) => ({ ...d, kind: 'Warning' }))] : [];
  const unknown = loading ? 'Loading project…' : 'Project data is unavailable.';
  const stats: [string, number | undefined][] = [
    ['Captured sources', job?.state.sources.length],
    ['Confirmed requirements', job?.state.requirements.filter((r) => r.status === 'confirmed').length],
    ['Unresolved decisions', compiled?.brief.pending.length],
    ['Pending client responses', waiting],
  ];
  const steps: [string, string, string | null][] = [
    ['Capture', 'Collect what the client said.', job?.state.sources.length ? 'Sources captured' : null],
    ['Clarify', 'Settle open questions.', null],
    ['Compile', 'Check the scope and build the brief.', compiled ? 'Compiler has run' : null],
  ];
  const actions = [
    ['sources', 'Add client requirements', FileText], ['compile', 'Review scope', ScanSearch],
    ['questions', 'Manage client questions', MessageSquare], ['brief', 'View project brief', ScrollText],
  ] as const;
  return <div className="space-y-5">
    <section className={`${card} bg-gradient-soft`}>
      <Title>Scope readiness</Title>
      {compiled ? <VerdictBadge verdict={compiled.verdict} /> : <p className="font-semibold text-ink">{job ? 'Not compiled yet' : '—'}</p>}
      <p className="mt-3 text-sm text-ink-muted">{guidance.why}</p>
      <p className="mt-2 text-sm text-ink-muted">{!job ? unknown : !compiled ? 'A verdict appears after the first compilation.' : `${compiled.blockers.length} blockers and ${compiled.warnings.length} warnings reported.`}</p>
      {diagnostics[0] && <p className="mt-2 break-words text-sm text-ink">{diagnostics[0].message}</p>}
      {next && <Link href={`${base}?tab=${next.tab}`} className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark">{next.text}</Link>}
    </section>
    <dl className="br-motion-stagger grid grid-cols-2 gap-3 lg:grid-cols-4">
      {stats.map(([label, value]) => <div key={label} className={card}><dt className="text-xs text-ink-muted">{label}</dt><dd className="mt-2 font-display text-3xl text-primary-dark">{value ?? '—'}</dd></div>)}
    </dl>
    <section className={card}>
      <Title>Project journey</Title>
      <ol className="grid gap-3 sm:grid-cols-3">
        {steps.map(([name, hint, status], i) => <li key={name} className={`rounded-xl border p-4 ${status ? 'border-primary bg-lavenderSoft' : 'border-line'}`}><p className="font-semibold text-ink">{i + 1}. {name}</p><p className="text-sm text-ink-muted">{hint}</p>{status && <p className="mt-2 text-xs font-semibold text-primary-dark">{status}</p>}</li>)}
      </ol>
    </section>
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <section className={card}>
        <Title>Outstanding decisions</Title>
        {diagnostics.length ? <ul className="max-h-96 space-y-3 overflow-y-auto">
          {diagnostics.map((d) => {
            const answered = d.testId ? job?.effectiveTestStates[d.testId] === 'submitted' : false;
            return <li key={d.id} className="rounded-xl border border-line p-3">
              <p className={`text-xs font-semibold ${d.kind === 'Blocker' ? 'text-status-error' : 'text-status-warning'}`}>{d.kind}{answered && ', answer submitted'}</p>
              <p className="break-words text-sm text-ink">{d.message}</p>
              <Link href={answered ? `${base}?tab=questions` : `${base}?tab=compile${d.requirementId ? `&focus=${encodeURIComponent(d.requirementId)}` : d.testId ? `&focus=${encodeURIComponent(d.testId)}` : ''}`} className="text-sm font-semibold text-primary hover:underline">{answered ? 'Review answer' : 'Review affected item in Compile'}</Link>
            </li>;
          })}
        </ul> : <p className="text-sm text-ink-muted">{!job ? unknown : compiled ? 'No blockers or warnings.' : 'Decisions will appear after compilation.'}</p>}
      </section>
      <section className={card}><Title>Recent activity</Title><ActivityTimeline key={job?.id} job={job} loading={loading} /></section>
    </div>
    <section>
      <Title>Quick actions</Title>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {actions.map(([tab, label, Icon]) => <Link key={tab} href={`${base}?tab=${tab}`} className={`br-motion-card ${card} hover:border-primary`}><Icon aria-hidden className="h-6 w-6 text-primary" /><p className="mt-3 font-semibold text-ink">{label}</p><p className="text-xs text-ink-muted">{'Open workspace'}</p></Link>)}
      </div>
    </section>
  </div>;
}
