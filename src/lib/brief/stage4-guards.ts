import type { Job } from '@/lib/contracts/schemas';

type Test = Job['state']['tests'][number];
type Source = Job['state']['sources'][number];
type Option = Job['compile']['nextQuestions'][number]['options'][number];

/** Correction 1: client/both-owned decisions need reviewed client-attributed evidence; freelancer-owned need freelancer-attributed. */
export function sourceCanSupportDecision(test: Pick<Test, 'owner'>, source: Pick<Source, 'reviewed' | 'speaker'>): boolean {
  if (!source.reviewed) return false;
  return test.owner === 'freelancer' ? source.speaker === 'freelancer' : source.speaker === 'client';
}
export function eligibleDecisionSources(job: Job, test: Pick<Test, 'owner'>): Job['state']['sources'] {
  return job.state.sources.filter((s) => sourceCanSupportDecision(test, s));
}

/** Correction 3: accept only with a matching, nonstale, submitted response and a server preview for that response. */
export function canAcceptResponse(job: Job, responseId: string): boolean {
  const r = job.responses.find((x) => x.id === responseId);
  return !!r && r.reviewState === 'submitted' && !r.stale && job.reviewPreview !== null && job.reviewPreview.responseId === responseId;
}

/** Correction 4: a temporary share URL survives only while its questionnaire is still the active one. */
export function liveShareUrl(job: Job, shared: { questionnaireId: string; url: string } | null): string | null {
  if (!shared) return null;
  const q = job.questionnaires.find((x) => x.id === shared.questionnaireId);
  return q && q.status === 'active' && q.revokedAt === null ? shared.url : null;
}

/** Correction 5: actionable submitted responses are counted apart from stale history. */
export function responseCounts(job: Job) {
  let actionable = 0, stale = 0, reviewed = 0;
  for (const r of job.responses) {
    if (r.reviewState !== 'submitted') reviewed++;
    else if (r.stale) stale++;
    else actionable++;
  }
  return { actionable, stale, reviewed, total: job.responses.length };
}

/** Correction 6: risk notice before resolving an unlimited-revisions option (only when canonical data says so). */
export const UNLIMITED_REVISIONS_NOTICE = 'Unlimited revisions are open-ended work with no agreed limit. Resolving this test with that option records it as the agreed position and can put your time and budget at risk. Continue only if you intend to accept it.';
export function isUnlimitedRevisionsOption(test: Pick<Test, 'key'>, option: Pick<Option, 'id' | 'label'>): boolean {
  return test.key === 'boundary.revisions' && /unlimited|open[\s_-]?ended|no[\s_-]?limit/i.test(`${option.id} ${option.label}`);
}
