import { describe,it,expect } from 'vitest';
import fixture from './bloom-salon.json';
import { JobDTO, PublishedQuestion, PublicForm, SubmitRequest, Receipt, PatchJob, CompileRequest, PublishRequest, Failure, envelope, ResultSchemas, RequestSchemas } from '../src/lib/contracts/schemas';
import { assertState,assertAppendOnlySources,assertPublication,assertCurrentResponse } from '../src/lib/contracts/invariants';
import {CONTRACT_VERSION,ERROR_STATUS,ROUTES, type Operation} from '../src/lib/contracts/protocol';
import {deriveTests,answerOutcome,TEMPLATES,serializeAnswer} from '../src/lib/contracts/templates';
import {compile,matchEvidence} from '../src/lib/contracts/reference-compiler';
const keys=['initial','published','submitted','accepted'] as const;
describe('Shared BriefReady contract',()=>{
 for(const key of keys) it(`validates ${key}`,()=>{const j=JobDTO.parse(fixture[key]);assertState(j.id,j.state);expect(compile(j.id,j.state)).toEqual(j.compile);});
 it('validates public payload and strips internal mappings',()=>{PublicForm.parse(fixture.publicForm);SubmitRequest.parse(fixture.submitRequest);Receipt.parse(fixture.receipt);expect(PublicForm.safeParse({...fixture.publicForm,questions:[fixture.publishedQuestion]}).success).toBe(false);});
 it('validates stable eligible mappings',()=>assertPublication(JobDTO.parse(fixture.initial).state,[PublishedQuestion.parse(fixture.publishedQuestion)]));
 it('rejects stale response after scope change',()=>{const j=JobDTO.parse(fixture.submitted);assertCurrentResponse(j,j.responses[0]);expect(()=>assertCurrentResponse({...j,scopeRevision:j.scopeRevision+1},j.responses[0])).toThrow();});
 it('preserves accepted sources and activates dependencies',()=>{const before=JobDTO.parse(fixture.submitted),after=JobDTO.parse(fixture.accepted);assertAppendOnlySources(before.state,after.state);expect(after.scopeRevision).toBe(before.scopeRevision+1);expect(after.state.tests.filter(t=>t.active&&t.key.startsWith('payments.')).length).toBe(4);expect(before.state.tests.find(t=>t.key==='booking.payment')?.state).toBe('unresolved');expect(after.state.tests.find(t=>t.key==='booking.payment')?.state).toBe('resolved');});
 it('resets obsolete online payment checks',()=>{const j=JobDTO.parse(fixture.accepted),p=j.state.tests.find(t=>t.key==='booking.payment')!;p.state='unresolved';p.decision=null;const next=deriveTests(j.id,j.state);expect(next.tests.filter(t=>t.active&&t.key.startsWith('payments.'))).toHaveLength(0);expect(next.tests.filter(t=>t.key.startsWith('payments.')).every(t=>t.state==='not_applicable'&&!t.blocking&&t.decision===null)).toBe(true);});
 it('rejects wrong names, free wording, and state replacement',()=>{expect(CompileRequest.safeParse({text:'x',expectedRevision:1}).success).toBe(false);expect(PatchJob.safeParse({action:'replaceState',state:{}}).success).toBe(false);expect(PublishRequest.safeParse({expectedScopeRevision:3,questions:[]}).success).toBe(false);expect(PublishRequest.safeParse({expectedScopeRevision:3,selectedTestIds:['x'],wordingOverrides:{x:'wrong'}}).success).toBe(false);});
 it('rejects cosmetic injection',()=>{expect(PatchJob.safeParse({action:'editPresentation',expectedDocRevision:0,presentation:fixture.initial.presentation,description:'changed scope'}).success).toBe(false);});
 it('rejects fake evidence',()=>{const j=JobDTO.parse(fixture.initial);j.state.requirements[0].evidence[0].quote='invented';expect(()=>assertState(j.id,j.state)).toThrow();});
 it('requires reviewed confirmation',()=>{const j=JobDTO.parse(fixture.initial);j.state.requirements[0].reviewed=false;expect(()=>assertState(j.id,j.state)).toThrow();});
 it('rejects missing/unreviewed included state',()=>{const raw=structuredClone(fixture.initial);raw.state.requirements[0].status='missing';expect(JobDTO.safeParse(raw).success).toBe(false);const j=JobDTO.parse(fixture.initial);j.state.requirements[0].status='unclear';expect(()=>assertState(j.id,j.state)).toThrow();});
 it('rejects inactive blocker',()=>{const j=JobDTO.parse(fixture.initial);j.state.tests.find(t=>!t.active)!.blocking=true;expect(()=>assertState(j.id,j.state)).toThrow();});
 it('rejects invented option mapping',()=>{const q=PublishedQuestion.parse(fixture.publishedQuestion);q.optionMappings.online[0].optionId='invented';expect(()=>assertPublication(JobDTO.parse(fixture.initial).state,[q])).toThrow();});
 it('rejects duplicate questions',()=>expect(SubmitRequest.safeParse({answers:[fixture.submitRequest.answers[0],fixture.submitRequest.answers[0]]}).success).toBe(false));
 it('checks unknown/other outcomes and exact answer serialization',()=>{const q=PublishedQuestion.parse(fixture.publishedQuestion);expect(answerOutcome(q,{questionId:q.id,optionId:'unknown'})).toBe('unresolved_unknown');expect(()=>answerOutcome(q,{questionId:q.id,optionId:'other'})).toThrow();expect(answerOutcome(q,{questionId:q.id,optionId:'other',text:'Invoice later'})).toBe('needs_manual_review');expect(serializeAnswer(q,{questionId:q.id,optionId:'online'})).toEqual({text:`Question: ${q.wording}\nAnswer: Online while booking`,answerText:'Online while booking'});});
 it('retains exact UTF-16 original spans and ambiguous occurrences',()=>{const s='😀 “hello”\u00a0world; “hello” world';const m=matchEvidence(s,'"hello" world');expect(m).toHaveLength(2);for(const x of m)expect(s.slice(x.start,x.end)).toBe(x.quote);});
 it('does not activate packs from unreviewed candidates',()=>{const j=JobDTO.parse(fixture.initial);const r=j.state.requirements[0];r.reviewed=false;r.status='unclear';r.disposition='undecided';j.state=deriveTests(j.id,j.state);expect(j.state.tests.some(t=>t.active&&t.key.startsWith('booking.'))).toBe(false);expect(compile(j.id,j.state).brief.checklist.some(x=>x.requirementId===r.id)).toBe(false);});
 it('contains 18 canonical templates',()=>expect(Object.keys(TEMPLATES)).toHaveLength(18));
 it('all error codes parse through one envelope',()=>{for(const code of Object.keys(ERROR_STATUS))expect(Failure.safeParse({ok:false,contractVersion:CONTRACT_VERSION,error:{code,message:'Example'}}).success).toBe(true);expect(envelope(JobDTO).safeParse({ok:true,data:fixture.initial}).success).toBe(false);});
 it('all 17 example request and response shapes match',()=>{
  const j=fixture.initial;
  const summary={id:j.id,title:j.title,scopeRevision:j.scopeRevision,docRevision:j.docRevision,updatedAt:j.updatedAt,verdict:j.compile.verdict,pendingResponse:false};
  const question={id:fixture.publishedQuestion.id,testIds:fixture.publishedQuestion.testIds,wording:fixture.publishedQuestion.wording,kind:fixture.publishedQuestion.kind,options:fixture.publishedQuestion.options};
  const round={roundNumber:1,questionnaireId:fixture.published.questionnaires[0].id,scopeRevision:3,status:'active',responseState:'submitted',createdAt:j.updatedAt};
  const baseline={id:'00000000-0000-4000-8000-000000000011',version:1,label:'First reviewed baseline',scopeRevision:3,docRevision:0,createdAt:j.updatedAt,verdict:j.compile.verdict,includedCount:1,blockersCount:j.compile.blockers.length,warningsCount:j.compile.warnings.length};
  const requests:Record<Operation,unknown>={
   listJobs:undefined,createJob:{title:j.title},getJob:undefined,compile:{text:j.state.sources[0].text,expectedScopeRevision:0},
   patchJob:{action:'editPresentation',expectedDocRevision:0,presentation:j.presentation},publish:{expectedScopeRevision:j.scopeRevision,selectedTestIds:fixture.publishedQuestion.testIds},
   review:{expectedScopeRevision:3,responseId:fixture.submitted.responses[0].id,action:'accept'},revoke:{questionnaireId:fixture.published.questionnaires[0].id},getQuestionnaire:undefined,submitQuestionnaire:fixture.submitRequest,
   extractConversation:{expectedScopeRevision:0,mimeType:'image/png',imageBase64:'AAAA',consent:true},
   importConversation:{expectedScopeRevision:0,segments:[{speaker:'client',text:'Please include booking.'}],attest:true},
   getClarificationPlan:undefined,publishNext:{expectedScopeRevision:3,previousQuestionnaireId:fixture.published.questionnaires[0].id,selectedTestIds:fixture.publishedQuestion.testIds,confirmReplace:true},
   listBaselines:undefined,createBaseline:{expectedScopeRevision:3,expectedDocRevision:0,label:'First reviewed baseline',acknowledgeUnresolved:true},
   compareBaseline:{baselineId:baseline.id,expectedScopeRevision:3,expectedDocRevision:0},
  };
  const responses:Record<Operation,unknown>={
   listJobs:[summary],createJob:j,getJob:j,compile:j,patchJob:j,publish:{job:fixture.published,questionnaireId:fixture.published.questionnaires[0].id,url:'https://example.test/q/synthetic'},
   review:fixture.accepted,revoke:j,getQuestionnaire:fixture.publicForm,submitQuestionnaire:fixture.receipt,
   extractConversation:{scopeRevision:0,segments:[{speaker:'unknown',text:'The client requested booking.',uncertain:true}],notices:[]},
   importConversation:{job:j,importedSourceIds:['00000000-0000-4000-8000-000000000021']},
   getClarificationPlan:{scopeRevision:3,nextRoundNumber:2,rounds:[round],currentQuestionnaireId:round.questionnaireId,currentResponseState:'submitted',canPublishNext:false,recommendations:[{question,testId:question.testIds[0],reasonCodes:['open_decision'],explanation:'A decision remains open.',blocking:true}]},
   publishNext:{job:fixture.published,questionnaireId:round.questionnaireId,url:'https://example.test/q/next'},listBaselines:[baseline],createBaseline:baseline,
   compareBaseline:{baseline,currentScopeRevision:3,currentDocRevision:0,currentVerdict:j.compile.verdict,currentBlockers:j.compile.blockers,currentWarnings:j.compile.warnings,presentationChanged:false,requirementChanges:[],pendingCurrent:[],provenanceChangedIds:[],testChanges:[],potentialScopeExpansion:false},
  };
  expect(Object.keys(ROUTES)).toHaveLength(17);
  for(const k of Object.keys(ROUTES) as Operation[]){expect(RequestSchemas[k].safeParse(requests[k]).success,k).toBe(true);expect(envelope(ResultSchemas[k]).safeParse({ok:true,contractVersion:CONTRACT_VERSION,data:responses[k]}).success,k).toBe(true);}
 });
});
