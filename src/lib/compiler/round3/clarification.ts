import { ClarificationPlan, Recommendation, RoundSummary, type ClarificationPlan as Plan, type ReasonCode, type State } from '@/lib/contracts/schemas';
import { referenceCompiler } from '@/lib/contracts/reference-compiler';
import { included, nextQuestions, publishQuestion } from '@/lib/contracts/templates';
import type { EventRow, QuestionnaireRow, ResponseRow } from '@/lib/backend/repository';

const reasonOrder: ReasonCode[] = ['blocking_decision','open_decision','booking_confirmation','online_payment_selected','explicit_payment_requirement','booking_and_payment_active','requirement_completion','scope_boundary'];
function recommendationReasons(state: State, test: State['tests'][number]): { codes: ReasonCode[]; explanation: string } {
  const codes = new Set<ReasonCode>();
  codes.add(test.blocking ? 'blocking_decision' : 'open_decision');
  if (test.key === 'booking.confirm' || test.key === 'booking.capacity' || test.key === 'booking.cancel' || test.key === 'booking.payment') codes.add('booking_confirmation');
  const explicitPayment = state.requirements.some((r) => included(r) && r.featureKey === 'payments');
  const booking = state.requirements.some((r) => included(r) && r.featureKey === 'booking');
  const onlineSelected = state.tests.some((t) => t.key === 'booking.payment' && t.active && t.state === 'resolved' && t.decision?.optionId === 'online');
  if (test.key.startsWith('payments.')) {
    if (onlineSelected) codes.add('online_payment_selected');
    if (explicitPayment) codes.add('explicit_payment_requirement');
    if (booking && (onlineSelected || explicitPayment)) codes.add('booking_and_payment_active');
  }
  if (test.key === 'generic.done' && test.requirementId && state.requirements.some((requirement) => requirement.id === test.requirementId && included(requirement) && (requirement.category === 'feature' || requirement.category === 'deliverable'))) codes.add('requirement_completion');
  if (test.key.startsWith('boundary.') || test.key === 'generic.deadline' || test.key === 'generic.budget') codes.add('scope_boundary');
  const ordered = reasonOrder.filter((code) => codes.has(code));
  const explanations: Record<ReasonCode, string> = {
    blocking_decision: 'This decision must be resolved before the scope can be compiled without blockers.',
    open_decision: 'This applicable decision is still unresolved in the current scope.',
    booking_confirmation: 'The reviewed scope includes appointment booking, so this part of the booking flow needs clarification.',
    online_payment_selected: 'Online payment was selected in the reviewed booking decision, so payment behavior needs clarification.',
    explicit_payment_requirement: 'The reviewed scope includes a payment requirement, making this decision applicable.',
    booking_and_payment_active: 'The reviewed scope includes booking and an applicable payment flow, so this decision needs clarification.',
    requirement_completion: 'The reviewed scope includes a deliverable whose completion criteria need clarification.',
    scope_boundary: 'This applicable scope boundary remains unresolved and should be clarified.',
  };
  // Select a single explanation that is directly supported by the most specific rule.
  const preferred = ordered.find((code) => code === 'online_payment_selected' || code === 'explicit_payment_requirement' || code === 'booking_and_payment_active')
    ?? ordered.find((code) => code === 'booking_confirmation' || code === 'requirement_completion' || code === 'scope_boundary')
    ?? ordered[0];
  return { codes: ordered, explanation: explanations[preferred] };
}

/** Acceptance provenance is the response_accepted audit event emitted by the trusted SQL RPC
 * after br_review increments scope_revision. Match response identity and resulting revision exactly.
 */
export function hasCurrentAcceptanceProvenance(args: {
  ownerId: string; jobId: string; scopeRevision: number; questionnaire: QuestionnaireRow;
  response: ResponseRow | undefined; events: EventRow[];
}): boolean {
  if (!args.response || args.response.review_state !== 'accepted' || args.questionnaire.job_id !== args.jobId ||
      args.questionnaire.scope_revision >= args.scopeRevision || args.questionnaire.revoked_at !== null) return false;
  return args.events.some((event) => {
    const payload = event.payload as Record<string, unknown> | null;
    return event.job_id === args.jobId && event.actor_id === args.ownerId && event.actor_kind === 'owner' &&
      event.type === 'response_accepted' && event.scope_revision === args.scopeRevision &&
      payload?.responseId === args.response!.id;
  });
}

export function createClarificationPlan(args: {
  ownerId: string; jobId: string; scopeRevision: number; state: State; questionnaires: QuestionnaireRow[]; responses: ResponseRow[]; events: EventRow[];
}): Plan {
  const canonicalState = referenceCompiler.deriveTests(args.jobId, args.state);
  const canonicalQuestions = nextQuestions(canonicalState);
  const candidates = canonicalQuestions.map((question) => {
    const test = canonicalState.tests.find((candidate) => candidate.id === question.testIds[0]);
    if (!test || !test.active || test.state !== 'unresolved' || test.owner === 'freelancer' || test.clientQuestion === null) return null;
    const reasons = recommendationReasons(canonicalState, test);
    return Recommendation.parse({ question, testId: test.id, reasonCodes: reasons.codes, explanation: reasons.explanation, blocking: test.blocking });
  }).filter((item): item is NonNullable<typeof item> => item !== null).slice(0, 3);

  const responses = new Map(args.responses.map((response) => [response.questionnaire_id, response]));
  const ordered = [...args.questionnaires].sort((a, b) => (Date.parse(a.created_at) - Date.parse(b.created_at)) || a.id.localeCompare(b.id));
  const rounds = ordered.map((questionnaire, index) => RoundSummary.parse({
    roundNumber: index + 1,
    questionnaireId: questionnaire.id,
    scopeRevision: questionnaire.scope_revision,
    status: questionnaire.revoked_at !== null ? 'revoked' : responses.has(questionnaire.id) ? 'answered' : 'active',
    responseState: responses.get(questionnaire.id)?.review_state ?? null,
    createdAt: new Date(questionnaire.created_at).toISOString(),
  }));
  const currentRows = ordered.filter((questionnaire) => questionnaire.revoked_at === null);
  if (currentRows.length > 1) throw new Error('Invalid non-revoked questionnaire state');
  const current = currentRows[0];
  const response = current ? responses.get(current.id) : undefined;
  const continuationEligible = Boolean(current && response && (
    response.review_state === 'reopened' && current.scope_revision === args.scopeRevision ||
    hasCurrentAcceptanceProvenance({ ownerId: args.ownerId, jobId: args.jobId, scopeRevision: args.scopeRevision, questionnaire: current, response, events: args.events })
  ));
  const canPublishNext = continuationEligible && candidates.length > 0;
  return ClarificationPlan.parse({
    scopeRevision: args.scopeRevision,
    nextRoundNumber: ordered.length + 1,
    rounds,
    currentQuestionnaireId: current?.id ?? null,
    currentResponseState: response?.review_state ?? null,
    canPublishNext,
    recommendations: candidates,
  });
}

export function canonicalQuestionsForSelectedTests(jobId: string, state: State, ids: string[]) {
  const canonical = referenceCompiler.deriveTests(jobId, state);
  const byId = new Map(canonical.tests.map((test) => [test.id, test]));
  if (new Set(ids).size !== ids.length || ids.length < 1 || ids.length > 3) throw new Error('Invalid selected test IDs');
  const questions = ids.map((id) => {
    const test = byId.get(id);
    if (!test || !test.active || test.state !== 'unresolved' || test.owner === 'freelancer' || test.clientQuestion === null) throw new Error('Ineligible selected test');
    return publishQuestion(test);
  });
  return { canonical, questions };
}
