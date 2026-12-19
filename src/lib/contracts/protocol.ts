// Shared browser/server constants. No secrets, database client or server imports.
export const CONTRACT_VERSION = '4.1.2' as const;
export const STATE_VERSION = 1 as const;
export const TEMPLATE_VERSION = 1 as const;
export const LIMITS = { source: 10000, answer: 1000, bodyBytes: 65536, questions: 3, title: 120 } as const;
export const ERROR_STATUS = { VALIDATION_ERROR:400, UNAUTHORIZED:401, NOT_FOUND:404,
  REVISION_CONFLICT:409, STALE_RESPONSE:409, ALREADY_SUBMITTED:409, LINK_EXISTS:409,
  INVALID_STATE:409, PAYLOAD_TOO_LARGE:413, RATE_LIMITED:429, AI_UNAVAILABLE:502, SOURCE_SAVE_FAILED:503, ANALYSIS_STALE:409, UNSUPPORTED_STATE:503,
  TEMPORARY_UNAVAILABLE:503, INTERNAL:500 } as const;
export const ROUTES = {
  listJobs: ['GET','/api/jobs'], createJob: ['POST','/api/jobs'],
  getJob: ['GET','/api/jobs/{id}'], compile: ['POST','/api/jobs/{id}/compile'],
  patchJob: ['PATCH','/api/jobs/{id}'], publish: ['POST','/api/jobs/{id}/questions'],
  review: ['POST','/api/jobs/{id}/review'], revoke: ['POST','/api/jobs/{id}/revoke'],
  getQuestionnaire: ['GET','/api/q/{token}'], submitQuestionnaire: ['POST','/api/q/{token}'],
  extractConversation: ['POST','/api/jobs/{id}/conversation/extract'],
  importConversation: ['POST','/api/jobs/{id}/conversation/import'],
  getClarificationPlan: ['GET','/api/jobs/{id}/clarification'],
  publishNext: ['POST','/api/jobs/{id}/questions/next'],
  listBaselines: ['GET','/api/jobs/{id}/baselines'],
  createBaseline: ['POST','/api/jobs/{id}/baselines'],
  compareBaseline: ['POST','/api/jobs/{id}/baselines/compare'],
} as const;
export type Operation = keyof typeof ROUTES;
/** All registered contract operations have implemented route handlers. */
export const PLANNED_OPERATIONS = [] as const satisfies readonly Operation[];
export type PlannedOperation = typeof PLANNED_OPERATIONS[number];
export type ImplementedOperation = Exclude<Operation, PlannedOperation>;
export const SUCCESS_STATUS: Record<Operation,number> = {listJobs:200,createJob:201,getJob:200,compile:200,patchJob:200,publish:201,review:200,revoke:200,getQuestionnaire:200,submitQuestionnaire:201,extractConversation:200,importConversation:200,getClarificationPlan:200,publishNext:201,listBaselines:200,createBaseline:201,compareBaseline:200};
export const DB = {
  jobs: ['id','owner_id','title','scope_revision','doc_revision','state','presentation','compiled_at','created_at','updated_at'],
  questionnaires: ['id','job_id','token_hash','scope_revision','questions','revoked_at','created_at'],
  responses: ['id','questionnaire_id','answers','application_results','review_state','submitted_at','reviewed_at'],
  events: ['id','job_id','actor_id','actor_kind','type','summary','payload','scope_revision','doc_revision','created_at'],
  rate_limits: ['key','window_start','hits'],
  scope_baselines: ['id','job_id','version','label','scope_revision','doc_revision','snapshot','created_at'],
} as const;
export const PAYMENT_OPTIONS = ['online','at_salon','unknown','other'] as const;
export const testId = (jobId:string, requirementId:string|null, templateKey:string) => `${jobId}:${requirementId ?? 'project'}:${templateKey}`;
// Server RPC parameter names: generated Supabase database types remain authoritative for SQL types.
export const RPC = {
 br_create_job:['p_owner_id','p_job_id','p_title','p_initial_state'],
 br_apply_scope:['p_owner_id','p_job_id','p_expected_scope_revision','p_next_state','p_event_type','p_summary','p_compiled'],
 br_edit_presentation:['p_owner_id','p_job_id','p_expected_doc_revision','p_title','p_presentation'],
 br_publish:['p_owner_id','p_job_id','p_expected_scope_revision','p_token_hash','p_questions'],
 br_revoke:['p_owner_id','p_job_id','p_questionnaire_id'],
 br_submit:['p_token_hash','p_answers'],
 br_review:['p_owner_id','p_job_id','p_response_id','p_expected_scope_revision','p_action','p_next_state','p_application_results'],
 br_rate_limit:['p_key','p_limit'],
 br_create_baseline:['p_owner_id','p_job_id','p_expected_scope_revision','p_expected_doc_revision','p_label','p_snapshot'],
 br_publish_next:['p_owner_id','p_job_id','p_expected_scope_revision','p_previous_questionnaire_id','p_token_hash','p_questions'],
} as const;

export const CATEGORY_KEYS = ['feature','deliverable','constraint','date','responsibility','other'] as const;
export const BOUNDARY_KEYS = ['quantity','content','deadline','hard_budget','open_revisions','support','reference','responsibility','capacity','cancellation'] as const;
export const TEMPLATE_KEYS = ['generic.deliverables','generic.deadline','generic.content','generic.budget','generic.done','boundary.quantity','boundary.revisions','boundary.support','boundary.reference','boundary.responsibility','booking.confirm','booking.capacity','booking.cancel','booking.payment','payments.amount','payments.refund','payments.failure','payments.provider'] as const;
export const RATE_LIMITS = {aiPerOwner:5, publicReadPerIp:30, publicSubmitPerIp:10, publicSubmitPerToken:5} as const;
