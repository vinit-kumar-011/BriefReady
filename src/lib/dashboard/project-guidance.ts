import type { Job } from '@/lib/contracts/schemas';

type GuidanceJob = {
  responses: Pick<Job['responses'][number], 'reviewState'>[];
  questionnaires: Pick<Job['questionnaires'][number], 'status' | 'scopeRevision'>[];
  scopeRevision: Job['scopeRevision'];
  state: {
    sources: Pick<Job['state']['sources'][number], 'speaker'>[];
    tests: Pick<Job['state']['tests'][number], 'id' | 'active' | 'blocking' | 'state'>[];
    requirements: Pick<Job['state']['requirements'][number], 'reviewed' | 'conflict'>[];
    unsupported: unknown[];
  };
  effectiveTestStates: Record<string, string>;
  compile: Pick<Job['compile'], 'verdict' | 'blockers' | 'warnings'>;
  compiledAt: Job['compiledAt'];
};
type GuidanceContext = { stale?: boolean; busy?: boolean; unavailable?: boolean };

/** Priority is deliberate: recovery/busy > submitted review > unresolved compiler blockers > warnings > human review > client wait > brief. */
export function projectGuidance(job: GuidanceJob | null, context: GuidanceContext = {}) {
  if (!job || context.unavailable) return { tab: null, action: null, why: 'Project details are not available yet.', state: 'unavailable' as const };
  if (context.busy) return { tab: null, action: null, why: 'A project change is in progress. Wait for it to finish before choosing the next step.', state: 'busy' as const };
  if (context.stale) return { tab: null, action: null, why: 'This project snapshot is out of date. Use Refresh above before acting on the displayed state.', state: 'stale' as const };
  if (job.responses.some((response) => response.reviewState === 'submitted')) return { tab: 'questions', action: 'Review the client response', why: 'A response is submitted and needs your review before any changes are applied.', state: 'response' as const };
  const activeQuestionnaire = job.questionnaires.find((questionnaire) => questionnaire.status === 'active');
  if (activeQuestionnaire && activeQuestionnaire.scopeRevision !== job.scopeRevision) return { tab: 'questions', action: 'Review the stale questionnaire', why: 'The active questionnaire was published for an earlier scope revision. Review its status and decide what to do; nothing is republished automatically.', state: 'questionnaire-stale' as const };
  if (!job.state.sources.length) return { tab: 'sources', action: 'Add client requirements', why: 'There are no captured source statements in this project yet.', state: 'sources' as const };
  if (!job.state.sources.some((source) => source.speaker === 'client')) return { tab: 'sources', action: 'Review source attribution', why: 'Saved sources are not attributed to the client, so they are not available for scope analysis.', state: 'sources-unattributed' as const };
  if (!job.compiledAt) return { tab: 'sources', action: 'Analyze source material', why: 'Client-attributed source material is saved, but has not yet been analyzed for requirements.', state: 'uncompiled' as const };
  const conflicted = job.compile.blockers.some((item) => item.code === 'CONFLICT' || item.code === 'PAYMENT_CONFLICT') || job.state.requirements.some((requirement) => requirement.conflict);
  if (conflicted) return { tab: 'compile', action: 'Review conflicting scope items', why: 'Conflicting information is present. Review the affected requirement and its available evidence before continuing.', state: 'conflict' as const };
  const unresolved = job.state.tests.some((test) => test.active && test.blocking && (job.effectiveTestStates[test.id] ?? test.state) === 'unresolved');
  if (unresolved || job.compile.blockers.length > 0) return { tab: 'compile', action: 'Review blocking decisions', why: 'The current compiler result reports blocking decisions that need attention.', state: 'blocking' as const };
  if (job.compile.warnings.length > 0) return { tab: 'compile', action: 'Review scope warnings', why: 'The current compiler result includes non-blocking warnings worth reviewing.', state: 'warning' as const };
  const review = job.state.requirements.some((requirement) => !requirement.reviewed) || job.state.unsupported.length > 0;
  if (review) return { tab: 'compile', action: 'Review requirements and assumptions', why: 'Some requirements or assumptions are still awaiting human review.', state: 'human-review' as const };
  if (job.questionnaires.some((questionnaire) => questionnaire.status === 'active')) return { tab: 'questions', action: 'Check questionnaire status', why: 'A questionnaire is active and awaiting a client response; it does not need to be republished.', state: 'client-wait' as const };
  return { tab: 'brief', action: 'Review the project brief', why: 'Configured checks passed. Review the brief before sharing or using it.', state: 'ready' as const };
}
