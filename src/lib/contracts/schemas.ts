import { z } from 'zod';
import { CONTRACT_VERSION, LIMITS, ERROR_STATUS, STATE_VERSION, TEMPLATE_VERSION, CATEGORY_KEYS, BOUNDARY_KEYS, TEMPLATE_KEYS } from './protocol';
// Canonical runtime schemas. Infer types from these; never recreate parallel interfaces.
const uuid = z.string().uuid();
const revision = z.number().int().min(0).max(2147483647);
const timestamp = z.string().datetime({offset:true});
const text = (max:number) => z.string().min(1).max(max).refine(s=>s.trim().length>0,'Blank text');
const strict = <T extends z.ZodRawShape>(shape:T) => z.object(shape).strict();
export const Owner = z.enum(['client','freelancer','both']);
export const RStatus = z.enum(['confirmed','unclear']);
export const TStatus = z.enum(['unresolved','resolved','not_applicable']);
export const Verdict = z.enum(['failed','warning','compiled']);
export const FeatureKey = z.enum(['booking','payments','ecommerce','cms']);
export const Source = strict({id:uuid,text:text(LIMITS.source),kind:z.enum(['original','clarification']),speaker:z.enum(['client','freelancer','unknown']),reviewed:z.boolean(),createdAt:timestamp,responseId:uuid.optional()});
export const Evidence = strict({sourceId:uuid,quote:text(LIMITS.source),start:revision,end:revision}).refine(e=>e.end>e.start,'Invalid evidence offsets');
export const Category = z.enum(CATEGORY_KEYS);
export const Boundary = z.enum(BOUNDARY_KEYS);
export const EvidenceCandidate = strict({sourceId:uuid,quote:text(LIMITS.source),start:revision,end:revision,mode:z.enum(['exact','normalized'])});
export const Requirement = strict({id:uuid,title:text(160),description:text(2000),category:Category,status:RStatus,reviewed:z.boolean(),evidence:z.array(Evidence),evidenceCandidates:z.array(EvidenceCandidate),evidenceAmbiguous:z.boolean(),conflict:z.boolean(),featureKey:FeatureKey.nullable(),disposition:z.enum(['included','excluded','undecided']),vagueTerms:z.array(z.string()),boundaryFlags:z.array(Boundary)});
export const Decision = strict({optionId:z.string().nullable(),text:text(2000),sourceId:uuid,recordedBy:uuid,decidedBy:Owner,decidedAt:timestamp});
export const Test = strict({id:text(300),key:z.enum(TEMPLATE_KEYS),templateVersion:z.literal(TEMPLATE_VERSION),dependencySignature:z.string(),requirementId:uuid.nullable(),active:z.boolean(),blocking:z.boolean(),priority:revision,owner:Owner,state:TStatus,decision:Decision.nullable(),question:text(500),clientQuestion:text(500).nullable()});
export const Option = strict({id:z.string().regex(/^[a-z][a-z0-9_]{0,59}$/),label:text(200),semantics:z.enum(['value','unknown','other']),requiresText:z.boolean()});
export const Question = strict({id:z.string().regex(/^[a-f0-9]{64}$/),testIds:z.array(text(300)).length(1),wording:text(500),kind:z.enum(['choice','text']),options:z.array(Option).max(8)});
export const PublishedQuestion = Question.extend({optionMappings:z.record(z.string(),z.array(strict({testId:text(300),optionId:text(60)})))});
export const JobState = strict({version:z.literal(STATE_VERSION),sources:z.array(Source),requirements:z.array(Requirement),tests:z.array(Test),unsupported:z.array(strict({id:uuid,description:text(2000),reason:text(1000)}))});
export const BriefEntry = strict({id:text(300),text:text(4000),requirementId:uuid.nullable(),testId:z.string().nullable()});
export const Brief = strict({overview:z.array(BriefEntry),confirmed:z.array(BriefEntry),responsibilities:z.array(BriefEntry),constraints:z.array(BriefEntry),pending:z.array(BriefEntry),exclusions:z.array(BriefEntry),checklist:z.array(BriefEntry),clientQuestions:z.array(Question),safeReply:z.string()});
export const Presentation = strict({sectionOrder:z.array(z.enum(['overview','confirmed','responsibilities','constraints','pending','exclusions','checklist','clientQuestions'])).length(8)}).refine(p=>new Set(p.sectionOrder).size===8,'Duplicate section');
export const Diagnostic = strict({id:text(350),code:z.enum(['NO_VERIFIED_DELIVERABLE','UNRESOLVED_TEST','REQUIREMENT_REVIEW','CONFLICT','PAYMENT_CONFLICT','OPEN_COMMITMENT']),message:text(500),requirementId:uuid.nullable(),testId:z.string().nullable()});
export const Compile = strict({verdict:Verdict,blockers:z.array(Diagnostic),warnings:z.array(Diagnostic),brief:Brief,nextQuestions:z.array(Question).max(3),manualQuestions:z.array(Question)});
export const Answer = strict({questionId:z.string().regex(/^[a-f0-9]{64}$/),optionId:Option.shape.id.optional(),text:text(LIMITS.answer).optional()}).refine(a=>a.optionId!==undefined||a.text!==undefined,'Answer required');
export const Answers = z.array(Answer).min(1).max(3).refine(a=>new Set(a.map(x=>x.questionId)).size===a.length,'Duplicate question');
export const PublicQuestion = Question.omit({testIds:true});
export const PublicForm = strict({displayTitle:text(LIMITS.title),questions:z.array(PublicQuestion).min(1).max(3)});
export const ApplicationResult = strict({questionId:z.string().regex(/^[a-f0-9]{64}$/),outcome:z.enum(['applied','unresolved_unknown','needs_manual_review','dismissed'])});
export const Response = strict({id:uuid,questionnaireId:uuid,answers:Answers,applicationResults:z.array(ApplicationResult),reviewState:z.enum(['submitted','accepted','reopened']),submittedAt:timestamp,reviewedAt:timestamp.nullable(),stale:z.boolean()});
export const QuestionnaireSummary = strict({id:uuid,scopeRevision:revision,status:z.enum(['active','answered','revoked']),createdAt:timestamp,revokedAt:timestamp.nullable(),questions:z.array(Question).min(1).max(3)});
export const Event = strict({id:uuid,actorId:uuid.nullable(),actorKind:z.enum(['owner','link_respondent','system']),type:z.enum(['job_created','source_added','analysis_applied','scope_updated','document_updated','questionnaire_published','questionnaire_revoked','response_submitted','response_accepted','response_reopened']),summary:text(500),scopeRevision:revision,docRevision:revision,createdAt:timestamp});
export const JobDTO = strict({id:uuid,title:text(LIMITS.title),scopeRevision:revision,docRevision:revision,updatedAt:timestamp,compiledAt:timestamp.nullable(),state:JobState,presentation:Presentation,effectiveTestStates:z.record(z.string(),z.enum(['unresolved','resolved','not_applicable','submitted'])),compile:Compile,questionnaires:z.array(QuestionnaireSummary),responses:z.array(Response),events:z.array(Event),reviewPreview:strict({responseId:uuid,resolvedTestIds:z.array(z.string()),activatedTestIds:z.array(z.string()),deactivatedTestIds:z.array(z.string()),reopenedTestIds:z.array(z.string()),verdict:Verdict,blockers:z.array(Diagnostic)}).nullable()});
export const JobSummary = strict({id:uuid,title:text(LIMITS.title),scopeRevision:revision,docRevision:revision,updatedAt:timestamp,verdict:Verdict,pendingResponse:z.boolean()});
export const CreateJob = strict({title:text(LIMITS.title)});
export const CompileRequest = z.union([strict({text:text(LIMITS.source),expectedScopeRevision:revision}),strict({sourceId:uuid,expectedScopeRevision:revision})]);
// Material changes are explicit commands, never raw state replacement.
export const PatchJob = z.discriminatedUnion('action',[
 strict({action:z.literal('appendClarification'),expectedScopeRevision:revision,text:text(LIMITS.source),speaker:Source.shape.speaker,attest:z.literal(true)}),
 strict({action:z.literal('reviewRequirement'),expectedScopeRevision:revision,requirementId:uuid,disposition:Requirement.shape.disposition,evidence:z.array(Evidence),status:RStatus,title:text(160).optional(),description:text(2000).optional(),category:Category.optional(),amendment:z.literal(true).optional(),featureKey:FeatureKey.nullable(),boundaryFlags:z.array(Boundary),conflict:z.boolean()}),
 strict({action:z.literal('proposeRequirement'),expectedScopeRevision:revision,title:text(160),description:text(2000),category:Category,featureKey:FeatureKey.nullable(),evidence:z.array(Evidence)}),
 strict({action:z.literal('resolveTest'),expectedScopeRevision:revision,testId:text(300),sourceId:uuid,optionId:Option.shape.id.nullable(),text:text(2000)}),
 strict({action:z.literal('reopenTest'),expectedScopeRevision:revision,testId:text(300)}),
 strict({action:z.literal('editPresentation'),expectedDocRevision:revision,title:text(LIMITS.title).optional(),presentation:Presentation}),
]);
export const PublishRequest = strict({expectedScopeRevision:revision,selectedTestIds:z.array(text(300)).min(1).max(3).refine(ids=>new Set(ids).size===ids.length,'Duplicate test'),});
export const ReviewRequest = strict({expectedScopeRevision:revision,responseId:uuid,action:z.enum(['accept','reopen'])});
export const RevokeRequest = strict({questionnaireId:uuid});
export const SubmitRequest = strict({answers:Answers});
export const PublishResult = strict({job:JobDTO,questionnaireId:uuid,url:z.string().url()});
export const Receipt = strict({responseId:uuid,message:z.literal('Answers received')});
export const ErrorCode = z.enum(Object.keys(ERROR_STATUS) as [keyof typeof ERROR_STATUS,...(keyof typeof ERROR_STATUS)[]]);
export const Failure = strict({ok:z.literal(false),contractVersion:z.literal(CONTRACT_VERSION),error:strict({code:ErrorCode,message:z.string(),currentScopeRevision:revision.optional(),currentDocRevision:revision.optional(),savedSourceId:uuid.optional(),retryable:z.boolean().optional(),retryAfterSeconds:revision.optional(),fieldErrors:z.record(z.string(),z.array(z.string())).optional()})});
export const envelope = <T extends z.ZodTypeAny>(data:T)=>z.union([strict({ok:z.literal(true),contractVersion:z.literal(CONTRACT_VERSION),data}),Failure]);
// Round 3 additive contract schemas. Three baseline HTTP operations remain planned.
export const Speaker = Source.shape.speaker;
export type Speaker = z.infer<typeof Speaker>;
export const ReviewedSegment = strict({ speaker: Speaker, text: text(2000) });
export type ReviewedSegment = z.infer<typeof ReviewedSegment>;
export const DraftSegment = strict({ speaker: Speaker, text: text(2000), uncertain: z.boolean() });
export type DraftSegment = z.infer<typeof DraftSegment>;
const validSegments = (segments: { text: string }[], ctx: z.RefinementCtx) => {
  const total = segments.reduce((sum, segment) => sum + segment.text.length, 0);
  if (total > 10_000) ctx.addIssue({ code: 'custom', message: 'Combined segment text exceeds 10000 UTF-16 units' });
};
export const ReviewedSegments = z.array(ReviewedSegment).min(1).max(12).superRefine(validSegments);
export const DraftSegments = z.array(DraftSegment).min(1).max(12).superRefine(validSegments);
const MAX_IMAGE_BASE64 = 2_796_204;
const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const CanonicalBase64 = z.string().min(4).max(MAX_IMAGE_BASE64).regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/, 'Invalid base64');
const imageBase64 = CanonicalBase64.superRefine((value, ctx) => {
  if (value.endsWith('==') && (BASE64_ALPHABET.indexOf(value[value.length - 3]) & 15) !== 0) {
    ctx.addIssue({ code: 'custom', message: 'Non-canonical base64 padding bits' });
  } else if (value.endsWith('=') && !value.endsWith('==') && (BASE64_ALPHABET.indexOf(value[value.length - 2]) & 3) !== 0) {
    ctx.addIssue({ code: 'custom', message: 'Non-canonical base64 padding bits' });
  }
});
export const ExtractConversation = strict({
  expectedScopeRevision: revision,
  mimeType: z.enum(['image/jpeg', 'image/png']),
  imageBase64,
  consent: z.literal(true),
});
export type ExtractConversation = z.infer<typeof ExtractConversation>;
export const TranscriptDraft = strict({
  scopeRevision: revision,
  segments: DraftSegments,
  notices: z.array(z.string().max(200)).max(5),
});
export type TranscriptDraft = z.infer<typeof TranscriptDraft>;
export const ImportConversation = strict({
  expectedScopeRevision: revision,
  segments: ReviewedSegments,
  attest: z.literal(true),
});
export type ImportConversation = z.infer<typeof ImportConversation>;
export const ImportedConversation = strict({
  job: JobDTO,
  importedSourceIds: z.array(uuid).min(1).max(12).refine((ids) => new Set(ids).size === ids.length, 'Duplicate imported source ID'),
});
export type ImportedConversation = z.infer<typeof ImportedConversation>;

export const ReasonCode = z.enum([
  'blocking_decision', 'open_decision', 'booking_confirmation', 'online_payment_selected',
  'explicit_payment_requirement', 'booking_and_payment_active', 'requirement_completion', 'scope_boundary',
]);
export type ReasonCode = z.infer<typeof ReasonCode>;
const testIdentity = z.string().max(300).refine((value) => {
  const parts = value.split(':');
  return parts.length === 3 && uuid.safeParse(parts[0]).success &&
    (parts[1] === 'project' || uuid.safeParse(parts[1]).success) &&
    (TEMPLATE_KEYS as readonly string[]).includes(parts[2]);
}, 'Invalid canonical test identity');
export const Recommendation = strict({
  question: Question,
  testId: testIdentity,
  reasonCodes: z.array(ReasonCode).min(1).max(8).refine((codes) => new Set(codes).size === codes.length, 'Duplicate reason code'),
  explanation: text(500),
  blocking: z.boolean(),
}).superRefine((recommendation, ctx) => {
  if (recommendation.question.testIds[0] !== recommendation.testId) {
    ctx.addIssue({ code: 'custom', path: ['testId'], message: 'Recommendation test does not match question test' });
  }
});
export type Recommendation = z.infer<typeof Recommendation>;
export const RoundSummary = strict({
  roundNumber: z.number().int().positive(),
  questionnaireId: QuestionnaireSummary.shape.id,
  scopeRevision: revision,
  status: QuestionnaireSummary.shape.status,
  responseState: Response.shape.reviewState.nullable(),
  createdAt: QuestionnaireSummary.shape.createdAt,
});
export type RoundSummary = z.infer<typeof RoundSummary>;
export const ClarificationPlan = strict({
  scopeRevision: revision,
  nextRoundNumber: z.number().int().positive(),
  rounds: z.array(RoundSummary),
  currentQuestionnaireId: QuestionnaireSummary.shape.id.nullable(),
  currentResponseState: Response.shape.reviewState.nullable(),
  canPublishNext: z.boolean(),
  recommendations: z.array(Recommendation).max(3),
});
export type ClarificationPlan = z.infer<typeof ClarificationPlan>;
export const PublishNext = strict({
  expectedScopeRevision: revision,
  previousQuestionnaireId: QuestionnaireSummary.shape.id,
  selectedTestIds: z.array(text(300)).min(1).max(3).refine((ids) => new Set(ids).size === ids.length, 'Duplicate test ID'),
  confirmReplace: z.literal(true),
});
export type PublishNext = z.infer<typeof PublishNext>;

export const CreateBaseline = strict({
  expectedScopeRevision: revision,
  expectedDocRevision: revision,
  label: text(80),
  acknowledgeUnresolved: z.boolean(),
});
export type CreateBaseline = z.infer<typeof CreateBaseline>;
export const BaselineSummary = strict({
  id: uuid,
  version: z.number().int().positive(),
  label: text(80),
  scopeRevision: revision,
  docRevision: revision,
  createdAt: timestamp,
  verdict: Verdict,
  includedCount: z.number().int().nonnegative(),
  blockersCount: z.number().int().nonnegative(),
  warningsCount: z.number().int().nonnegative(),
});
export type BaselineSummary = z.infer<typeof BaselineSummary>;
export const CompareBaseline = strict({ baselineId: uuid, expectedScopeRevision: revision, expectedDocRevision: revision });
export type CompareBaseline = z.infer<typeof CompareBaseline>;
export const SnapshotV1 = strict({
  snapshotVersion: z.literal(1),
  jobId: JobDTO.shape.id,
  title: JobDTO.shape.title,
  scopeRevision: revision,
  docRevision: revision,
  state: JobState,
  presentation: Presentation,
  compile: Compile,
});
export type SnapshotV1 = z.infer<typeof SnapshotV1>;
export const RequirementView = strict({
  id: Requirement.shape.id,
  title: Requirement.shape.title,
  description: Requirement.shape.description,
  category: Requirement.shape.category,
  featureKey: Requirement.shape.featureKey,
  boundaryFlags: Requirement.shape.boundaryFlags,
  conflict: Requirement.shape.conflict,
  disposition: Requirement.shape.disposition,
  status: Requirement.shape.status,
  reviewed: Requirement.shape.reviewed,
});
export type RequirementView = z.infer<typeof RequirementView>;
export const RequirementChangeKind = z.enum(['added', 'modified', 'removed']);
export const RequirementChangedField = z.enum(['title', 'description', 'category', 'featureKey', 'boundaryFlags', 'conflict', 'disposition']);
function materialRequirementFieldChanged(before: RequirementView, after: RequirementView, field: z.infer<typeof RequirementChangedField>): boolean {
  if (field === 'title' || field === 'description') return before[field].trim() !== after[field].trim();
  if (field === 'boundaryFlags') return JSON.stringify([...before.boundaryFlags].sort()) !== JSON.stringify([...after.boundaryFlags].sort());
  return before[field] !== after[field];
}
export const RequirementChange = strict({
  id: Requirement.shape.id,
  kind: RequirementChangeKind,
  before: RequirementView.nullable(),
  after: RequirementView.nullable(),
  changedFields: z.array(RequirementChangedField).refine((fields) => new Set(fields).size === fields.length, 'Duplicate changed field'),
}).superRefine((change, ctx) => {
  const { before, after } = change;
  if ((before && before.id !== change.id) || (after && after.id !== change.id)) {
    ctx.addIssue({ code: 'custom', path: ['id'], message: 'Requirement change record identity mismatch' });
  }
  if (change.kind === 'added' && (before !== null || after === null)) {
    ctx.addIssue({ code: 'custom', path: ['kind'], message: 'Added change requires null before and a populated after record' });
  }
  if (change.kind === 'removed' && (before === null || after !== null)) {
    ctx.addIssue({ code: 'custom', path: ['kind'], message: 'Removed change requires a populated before and null after record' });
  }
  if (change.kind === 'modified') {
    if (before === null || after === null) {
      ctx.addIssue({ code: 'custom', path: ['kind'], message: 'Modified change requires both records' });
    } else {
      const fields = RequirementChangedField.options.filter((field) => materialRequirementFieldChanged(before, after, field));
      if (fields.length === 0 || fields.length !== change.changedFields.length || fields.some((field) => !change.changedFields.includes(field))) {
        ctx.addIssue({ code: 'custom', path: ['changedFields'], message: 'Modified change fields must exactly match material field differences' });
      }
    }
  }
});
export type RequirementChange = z.infer<typeof RequirementChange>;
export const TestView = strict({
  id: testIdentity,
  key: Test.shape.key,
  question: Test.shape.question,
  owner: Test.shape.owner,
  active: Test.shape.active,
  blocking: Test.shape.blocking,
  state: Test.shape.state,
  decisionOptionId: Decision.shape.optionId,
  decisionText: Decision.shape.text.nullable(),
}).superRefine((view, ctx) => {
  if (view.id.split(':')[2] !== view.key) ctx.addIssue({ code: 'custom', path: ['key'], message: 'Test key does not match canonical test identity' });
});
export type TestView = z.infer<typeof TestView>;
export const TestChangeFlag = z.enum([
  'activated', 'deactivated', 'resolved', 'reopened', 'decision_changed',
  'blocking_changed', 'owner_changed', 'dependency_changed', 'question_changed',
]);
export const TestChange = strict({
  id: testIdentity,
  before: TestView.nullable(),
  after: TestView.nullable(),
  flags: z.array(TestChangeFlag).min(1).refine((flags) => new Set(flags).size === flags.length, 'Duplicate test change flag'),
}).superRefine((change, ctx) => {
  const { before, after, flags } = change;
  if (!before && !after) ctx.addIssue({ code: 'custom', message: 'Test change requires a before or after record' });
  if ((before && before.id !== change.id) || (after && after.id !== change.id)) {
    ctx.addIssue({ code: 'custom', path: ['id'], message: 'Test change record identity mismatch' });
  }
  const both = before !== null && after !== null;
  for (const flag of flags) {
    const valid = flag === 'activated' ? !!after?.active && (!before || !before.active)
      : flag === 'deactivated' ? !!before?.active && (!after || !after.active)
      : flag === 'resolved' ? !!after && after.state === 'resolved' && (!before || before.state !== 'resolved')
      : flag === 'reopened' ? !!before && before.state === 'resolved' && after?.state === 'unresolved'
      : flag === 'decision_changed' ? both && (before.decisionOptionId !== after.decisionOptionId || before.decisionText?.trim() !== after.decisionText?.trim())
      : flag === 'blocking_changed' ? both && before.blocking !== after.blocking
      : flag === 'owner_changed' ? both && before.owner !== after.owner
      : flag === 'question_changed' ? both && before.question.trim() !== after.question.trim()
      : true; // dependency_changed is a redacted flag; the signature is intentionally absent from TestView.
    if (!valid) ctx.addIssue({ code: 'custom', path: ['flags'], message: `Inconsistent ${flag} flag` });
  }
});
export type TestChange = z.infer<typeof TestChange>;
export const BaselineComparison = strict({
  baseline: BaselineSummary,
  currentScopeRevision: revision,
  currentDocRevision: revision,
  currentVerdict: Verdict,
  currentBlockers: z.array(Diagnostic),
  currentWarnings: z.array(Diagnostic),
  presentationChanged: z.boolean(),
  requirementChanges: z.array(RequirementChange),
  pendingCurrent: z.array(RequirementView),
  provenanceChangedIds: z.array(uuid).refine((ids) => new Set(ids).size === ids.length, 'Duplicate provenance changed ID'),
  testChanges: z.array(TestChange),
  potentialScopeExpansion: z.boolean(),
});
export type BaselineComparison = z.infer<typeof BaselineComparison>;

export const RequestSchemas = {listJobs:z.undefined(),createJob:CreateJob,getJob:z.undefined(),compile:CompileRequest,patchJob:PatchJob,publish:PublishRequest,review:ReviewRequest,revoke:RevokeRequest,getQuestionnaire:z.undefined(),submitQuestionnaire:SubmitRequest,extractConversation:ExtractConversation,importConversation:ImportConversation,getClarificationPlan:z.undefined(),publishNext:PublishNext,listBaselines:z.undefined(),createBaseline:CreateBaseline,compareBaseline:CompareBaseline} as const;
export const ResultSchemas = {listJobs:z.array(JobSummary),createJob:JobDTO,getJob:JobDTO,compile:JobDTO,patchJob:JobDTO,publish:PublishResult,review:JobDTO,revoke:JobDTO,getQuestionnaire:PublicForm,submitQuestionnaire:Receipt,extractConversation:TranscriptDraft,importConversation:ImportedConversation,getClarificationPlan:ClarificationPlan,publishNext:PublishResult,listBaselines:z.array(BaselineSummary),createBaseline:BaselineSummary,compareBaseline:BaselineComparison} as const;
export type Job = z.infer<typeof JobDTO>;
export type State = z.infer<typeof JobState>;
export type Patch = z.infer<typeof PatchJob>;
export type RequestFor<K extends keyof typeof RequestSchemas> = z.infer<(typeof RequestSchemas)[K]>;
export type ResultFor<K extends keyof typeof ResultSchemas> = z.infer<(typeof ResultSchemas)[K]>;

// Model-only schema: no authoritative IDs, reviewed flags, test mappings or verdict.
export const Candidate = strict({title:text(160),description:text(2000),category:Category,proposedStatus:z.enum(['confirmed','unclear','missing']),quote:text(LIMITS.source).nullable(),quoteContext:strict({before:z.string().max(200),after:z.string().max(200)}).nullable(),featureKey:FeatureKey.nullable(),disposition:Requirement.shape.disposition,conflict:z.boolean(),vagueTerms:z.array(z.string()).max(20),boundaryFlags:z.array(Boundary).max(20)});
export const Extraction = strict({requirements:z.array(Candidate).max(60),suggestions:z.array(strict({description:text(2000),reason:text(1000)})).max(30),diagnostics:z.array(text(500)).max(30)});
export type ExtractionResult = z.infer<typeof Extraction>;
export type Published = z.infer<typeof PublishedQuestion>;
export type Submitted = z.infer<typeof Response>;
export type CompileResult = z.infer<typeof Compile>;
