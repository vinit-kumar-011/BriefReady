import type { Job } from '@/lib/contracts/schemas';

export type SectionKey = Job['presentation']['sectionOrder'][number];
export type ExportFormat = 'text' | 'markdown';

// Unicode is written as escapes so these files stay correct whatever encoding a shell assumed when generating them.
export const DASH = '\u2014';
const SEP = ' \u00b7 ';

export const SECTION_TITLES: Record<SectionKey, string> = {
  overview: 'Project Overview',
  confirmed: 'Confirmed Scope & Deliverables',
  responsibilities: 'Responsibilities',
  constraints: 'Constraints & Boundaries',
  pending: 'Pending Decisions',
  exclusions: 'Out of Scope',
  checklist: 'Acceptance Checklist',
  clientQuestions: 'Client Clarifications',
};
export const SECTION_KEYS = Object.keys(SECTION_TITLES) as SectionKey[];

export function utcStamp(ts: string | null | undefined): string {
  if (!ts) return DASH;
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? DASH : `${d.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}

export function verdictLabel(v: Job['compile']['verdict']): string {
  return v === 'failed' ? 'Scope needs attention' : v === 'warning' ? 'Review recommended' : 'Scope checks passed';
}

export function draftNotice(v: Job['compile']['verdict']): string {
  if (v === 'compiled') return 'Configured scope checks have passed. This does not mean every possible requirement has been discovered, and it is not a legal agreement.';
  if (v === 'warning') return 'Review recommended: blocking checks pass, but non-blocking uncertainty remains. Pending items are not agreed scope.';
  return 'Scope needs attention: blocking issues remain. Review them before relying on this draft. Pending items are not agreed scope.';
}

export function sectionLines(job: Job, key: SectionKey): string[] {
  const brief = job.compile.brief;
  if (key === 'clientQuestions') {
    return brief.clientQuestions.map((q, i) => {
      const opts = q.kind === 'choice' && q.options.length ? ` (${q.options.map((o) => o.label).join(' / ')})` : '';
      return `${i + 1}. ${q.wording}${opts}`;
    });
  }
  const tag = key === 'pending' ? '[Pending] ' : key === 'exclusions' ? '[Out of scope] ' : '';
  return brief[key].map((e) => `- ${tag}${e.text}`);
}

export function sectionText(job: Job, key: SectionKey, fmt: ExportFormat = 'text'): string {
  const h = SECTION_TITLES[key];
  const lines = sectionLines(job, key);
  const body = lines.length ? lines.join('\n') : 'None recorded.';
  return fmt === 'markdown' ? `## ${h}\n\n${body}\n` : `${h.toUpperCase()}\n${body}\n`;
}

export function questionsText(job: Job): string {
  return job.compile.brief.clientQuestions.map((q, i) => `${i + 1}. ${q.wording}`).join('\n');
}

// Canonical saved content only: reads the job snapshot, never an unsaved title or section order.
export function buildBriefText(job: Job, fmt: ExportFormat = 'text'): string {
  const c = job.compile;
  const md = fmt === 'markdown';
  const out: string[] = [];
  out.push(md ? `# ${job.title}` : job.title.toUpperCase());
  out.push(`Verdict: ${verdictLabel(c.verdict)}${SEP}Document revision ${job.docRevision}${SEP}Scope revision ${job.scopeRevision}`);
  out.push(`Last computed: ${utcStamp(job.compiledAt)}`);
  out.push(draftNotice(c.verdict));
  const diag = [...c.blockers.map((d) => `- Blocker: ${d.message}`), ...c.warnings.map((d) => `- Warning: ${d.message}`)];
  if (diag.length) out.push((md ? '## Draft status\n\n' : 'DRAFT STATUS\n') + diag.join('\n'));
  for (const key of job.presentation.sectionOrder) out.push(sectionText(job, key, fmt).trimEnd());
  return out.join('\n\n') + '\n';
}

export function downloadName(job: Job, ext: 'md' | 'txt'): string {
  const slug = job.title.normalize('NFKD').replace(/[^\x20-\x7e]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return `${slug || 'project'}-brief.${ext}`;
}

/** Browser-only; call from event handlers. Blob text is encoded as UTF-8. */
export function downloadBrief(job: Job, fmt: ExportFormat): void {
  const ext = fmt === 'markdown' ? 'md' : 'txt';
  const blob = new Blob([buildBriefText(job, fmt)], { type: fmt === 'markdown' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = downloadName(job, ext);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
