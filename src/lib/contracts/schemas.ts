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
 strict({action:z.literal('reviewRequirement'),expectedScopeRevision:revision,requirementId:uuid,disposition:Requirement.shape.disposition,evidence:z.array(Evidence),status:RStatus,title:text(160).optional(),description:text(2000).optional(),featureKey:FeatureKey.nullable(),boundaryFlags:z.array(Boundary),conflict:z.boolean()}),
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
export const RequestSchemas = {listJobs:z.undefined(),createJob:CreateJob,getJob:z.undefined(),compile:CompileRequest,patchJob:PatchJob,publish:PublishRequest,review:ReviewRequest,revoke:RevokeRequest,getQuestionnaire:z.undefined(),submitQuestionnaire:SubmitRequest} as const;
export const ResultSchemas = {listJobs:z.array(JobSummary),createJob:JobDTO,getJob:JobDTO,compile:JobDTO,patchJob:JobDTO,publish:PublishResult,review:JobDTO,revoke:JobDTO,getQuestionnaire:PublicForm,submitQuestionnaire:Receipt} as const;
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
