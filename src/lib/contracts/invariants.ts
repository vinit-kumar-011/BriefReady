import type {State, Job, Published, Submitted} from './schemas';
import {testId,TEMPLATE_VERSION} from './protocol';
import {TEMPLATES, deriveTests, publishQuestion, answerOutcome} from './templates';
function need(ok:unknown,message:string):asserts ok {if(!ok) throw new Error(message);}
function unique(ids:string[],name:string){need(new Set(ids).size===ids.length,`Duplicate ${name}`);}
// Call after JobState.parse; semantic relationships cannot be enforced by shape validation alone.
// This does not infer semantic correctness of a quote: human review remains mandatory.
export function assertState(jobId:string,state:State):void {
 unique(state.sources.map(s=>s.id),'source ID'); unique(state.requirements.map(r=>r.id),'requirement ID');
 unique(state.tests.map(t=>t.id),'test ID'); unique(state.unsupported.map(u=>u.id),'unsupported ID');
 need(state.sources.filter(s=>s.kind==='original').length<=1,'Multiple original sources');
 const sources=new Map(state.sources.map(s=>[s.id,s])); const reqs=new Set(state.requirements.map(r=>r.id));
 for(const r of state.requirements){
  need(r.status==='confirmed'||r.status==='unclear','Invalid persisted requirement status');
  need(r.disposition!=='included'||r.status==='confirmed','Unconfirmed included requirement');
  for(const e of r.evidenceCandidates){const s=sources.get(e.sourceId);need(s&&e.start>=0&&e.end>e.start&&e.end<=s.text.length&&s.text.slice(e.start,e.end)===e.quote,'Invalid evidence candidate');}
  need(!r.evidenceAmbiguous||r.status!=='confirmed','Ambiguous evidence confirmed');
  for(const e of r.evidence){const s=sources.get(e.sourceId);need(s&&e.start>=0&&e.end>e.start&&e.end<=s.text.length&&s.text.slice(e.start,e.end)===e.quote,'Invalid original evidence');}
  if(r.status==='confirmed') need(r.reviewed&&r.evidence.some(e=>{const s=sources.get(e.sourceId);return s?.reviewed&&s.speaker==='client';}),'Confirmed without reviewed client evidence');
 }
 for(const t of state.tests){
  need(t.id===testId(jobId,t.requirementId,t.key),'Unstable test ID'); need(t.requirementId===null||reqs.has(t.requirementId),'Unknown requirement');
  need(t.active===(t.state!=='not_applicable'),'Activation mismatch');
  need(t.active||!t.blocking,'Inactive blocking test');
  need(t.templateVersion===TEMPLATE_VERSION&&TEMPLATES[t.key]?.owner===t.owner,'Unknown template or ownership');
  if(t.requirementId&&t.active)need(state.requirements.some(r=>r.id===t.requirementId&&r.disposition==='included'&&r.reviewed&&r.status==='confirmed'),'Active test for unconfirmed requirement');
  need((t.state==='resolved')===(t.decision!==null),'Decision/state mismatch');
  if(t.decision){const d=t.decision,s=sources.get(d.sourceId);need(s?.reviewed,'Decision lacks reviewed source');need(d.optionId!=='unknown'&&d.optionId!=='other','Unmapped decision');need(TEMPLATES[t.key].kind==='text'?d.optionId===null:TEMPLATES[t.key].options.some(o=>o.id===d.optionId&&o.semantics==='value'),'Unknown decision option');need(s.text.includes(d.text)&&!/^not sure$/i.test(d.text.trim()),'Decision lacks exact reviewed answer');need(d.decidedBy===t.owner,'Wrong decision owner');need(s.speaker===(t.owner==='freelancer'?'freelancer':'client'),'Wrong source attribution');}
 }
 const derived=deriveTests(jobId,state);need(derived.tests.length===state.tests.length&&derived.tests.every(d=>{const t=state.tests.find(x=>x.id===d.id);return t&&d.key===t.key&&d.active===t.active&&d.blocking===t.blocking&&d.owner===t.owner&&d.priority===t.priority&&d.state===t.state&&d.templateVersion===t.templateVersion&&d.dependencySignature===t.dependencySignature&&d.question===t.question&&d.clientQuestion===t.clientQuestion;}),'Noncanonical derived tests');
}
export function assertAppendOnlySources(before:State,after:State):void {
 need(after.sources.length>=before.sources.length,'Source removed');
 before.sources.forEach((s,i)=>{const n=after.sources[i];need(n&&s.id===n.id&&s.text===n.text&&s.kind===n.kind&&s.speaker===n.speaker&&s.reviewed===n.reviewed&&s.createdAt===n.createdAt&&s.responseId===n.responseId,'Original source altered');});
}
export function assertPublication(state:State,questions:Published[]):void {
 need(questions.length>=1&&questions.length<=3,'Invalid questionnaire count'); const byId=new Map(state.tests.map(t=>[t.id,t])); unique(questions.map(q=>q.id),'question ID'); unique(questions.flatMap(q=>q.testIds),'published test ID');
 for(const q of questions){
  unique(q.options.map(o=>o.id),'option ID'); unique(q.testIds,'test ID'); need(q.testIds.length===1,'R2 requires one test per question');
  for(const id of q.testIds){const t=byId.get(id);need(t?.active&&t.state==='unresolved'&&t.owner!=='freelancer'&&t.clientQuestion!==null,'Ineligible test');const canonical=publishQuestion(t);need(q.id===canonical.id&&q.wording===canonical.wording&&q.kind===canonical.kind&&q.options.length===canonical.options.length&&q.options.every((o,i)=>{const c=canonical.options[i];return o.id===c.id&&o.label===c.label&&o.semantics===c.semantics&&o.requiresText===c.requiresText;}),'Question differs from canonical template');}
  if(q.kind==='choice') need(q.options.length>=2&&q.options.some(o=>o.id==='unknown'),'Missing choice or Not sure');
  else need(q.options.length===0,'Text question has options');
  for(const [option,mappings] of Object.entries(q.optionMappings)){
   need(q.options.some(o=>o.id===option),'Unknown mapped option');
   if(option==='unknown'||option==='other') need(mappings.length===0,'Unknown/custom answer mapped automatically');
   unique(mappings.map(m=>m.testId),'mapping test');
   for(const m of mappings) need(q.testIds.includes(m.testId)&&m.optionId===option&&m.optionId!=='unknown'&&m.optionId!=='other','Invalid option mapping');
  }
  for(const o of q.options) if(o.id!=='unknown'&&o.id!=='other') need((q.optionMappings[o.id]?.length??0)>0,'Unmapped choice');
 }
}
export function assertCurrentResponse(job:Job,response:Submitted):void {
 const q=job.questionnaires.find(q=>q.id===response.questionnaireId);
 need(q&&q.revokedAt===null&&q.scopeRevision===job.scopeRevision&&!response.stale&&response.reviewState==='submitted','Stale or reviewed response');need(q.questions.length===response.answers.length,'Incomplete response');unique(response.answers.map(a=>a.questionId),'answer question');for(const a of response.answers){const question=q.questions.find(x=>x.id===a.questionId);need(question,'Unknown question');const t=job.state.tests.find(t=>t.id===question.testIds[0]);need(t?.active&&t.state==='unresolved'&&t.owner!=='freelancer','Ineligible response test');answerOutcome(question,a);}
}
