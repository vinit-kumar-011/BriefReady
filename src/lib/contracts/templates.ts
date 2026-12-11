// Canonical R2 template registry. Server/core execute these functions; UI renders DTOs only.
import { createHash } from 'node:crypto';
import { TEMPLATE_VERSION, testId } from './protocol';
import type { State, Published } from './schemas';
import type { z } from 'zod';
import type { Requirement, Test, Option, Question, Answer } from './schemas';
import { TEMPLATE_KEYS } from './protocol';
type Req = z.infer<typeof Requirement>;
type ScopeTest = z.infer<typeof Test>;
type Opt = z.infer<typeof Option>;
type Q = z.infer<typeof Question>;
type Ans = z.infer<typeof Answer>;
type Key = typeof TEMPLATE_KEYS[number];
type Owner = ScopeTest['owner'];
type Flag = Req['boundaryFlags'][number];
export const UNKNOWN:Opt = {id:'unknown',label:'Not sure',semantics:'unknown',requiresText:false};
export const OTHER:Opt = {id:'other',label:'Something else',semantics:'other',requiresText:true};
const opts = (...pairs:[string,string][]):Opt[] => [...pairs.map(([id,label]):Opt=>({id,label,semantics:'value',requiresText:false})),UNKNOWN,OTHER];
export type Template = {key:Key;owner:Owner;priority:number;wording:string;kind:'choice'|'text';options:Opt[]};
const t=(key:Key,owner:Owner,priority:number,wording:string,options:Opt[]=[]):Template=>({key,owner,priority,wording,kind:options.length?'choice':'text',options});
export const TEMPLATES:Record<Key,Template>={
 'generic.deliverables':t('generic.deliverables','both',1,'What must be delivered?'),
 'generic.deadline':t('generic.deadline','client',7,'What date do you need the project ready?'),
 'generic.content':t('generic.content','both',8,'Who will provide the content?',opts(['client','I will provide it'],['freelancer','Developer will provide it'],['shared','We will share the work'])),
 'generic.budget':t('generic.budget','client',12,'What budget or budget range should we work within?'),
 'generic.done':t('generic.done','both',9,'What must be working at handover for this item?'),
 'boundary.quantity':t('boundary.quantity','both',10,'How many pages, screens or items are included?'),
 'boundary.revisions':t('boundary.revisions','both',13,'How many revision rounds are included?',opts(['one','One'],['two','Two'],['three','Three'],['unlimited','Unlimited (review needed)'])),
 'boundary.support':t('boundary.support','both',11,'What support is included after launch, and for how long?'),
 'boundary.reference':t('boundary.reference','client',4,'Which specific features of the reference product do you need?'),
 'boundary.responsibility':t('boundary.responsibility','both',14,'Who will handle hosting, credentials and approvals?'),
 'booking.confirm':t('booking.confirm','client',2,'How should appointments be confirmed?',opts(['automatic','Automatically'],['staff_approval','Staff approval'])),
 'booking.capacity':t('booking.capacity','client',15,'How many customers can be served at the same time?'),
 'booking.cancel':t('booking.cancel','client',16,'Can customers cancel or reschedule online?',opts(['yes','Yes'],['no','No'])),
 'booking.payment':t('booking.payment','client',3,'When should customers pay?',opts(['online','Online while booking'],['at_salon','At the salon'])),
 'payments.amount':t('payments.amount','client',5,'Should customers pay the full amount or a deposit?',opts(['full','Full payment'],['deposit','Deposit'])),
 'payments.refund':t('payments.refund','client',6,'What should happen to the payment if a booking is cancelled?',opts(['refund','Refund'],['credit','Store credit'],['no_refund','No refund (review needed)'])),
 'payments.failure':t('payments.failure','both',17,'If payment fails, should the appointment be held or not confirmed?',opts(['hold','Hold the appointment'],['not_confirmed','Do not confirm'])),
 'payments.provider':t('payments.provider','freelancer',18,'Which payment provider is suitable?')
};
export const VAGUE_TERMS=['modern','fast','affordable','easy','ASAP','simple','quickly'] as const;
export const OPEN_TERMS=['unlimited revisions','lifetime support','lifetime maintenance','any future additions','unlimited products'] as const;
// Lexical warnings only. They never activate tests or confirm scope. Owner reviews context/negation.
export function scanTerms(text:string){const has=(v:string)=>new RegExp('(?:^|[^a-z0-9])'+v+'(?=$|[^a-z0-9])','i').test(text);return {vagueTerms:VAGUE_TERMS.filter(has),openTerms:OPEN_TERMS.filter(has)};}
export const included=(r:Req)=>r.status==='confirmed'&&r.reviewed&&r.disposition==='included'&&!r.evidenceAmbiguous;
const relevant=(s:State)=>s.requirements.filter(included);
export const isBookingActive=(s:State)=>relevant(s).some(r=>r.featureKey==='booking');
const explicitPayment=(s:State)=>relevant(s).some(r=>r.featureKey==='payments');
const flag=(rs:Req[],key:Flag)=>rs.some(r=>r.boundaryFlags.includes(key));
const paymentChoice=(tests:ScopeTest[])=>tests.find(x=>x.key==='booking.payment'&&x.active&&x.state==='resolved')?.decision?.optionId??null;
export const isPaymentActive=(s:State)=>explicitPayment(s)||(isBookingActive(s)&&paymentChoice(s.tests)==='online');
const sig=(rs:Req[])=>JSON.stringify([...rs].sort((a,b)=>a.id.localeCompare(b.id)).map(r=>[r.id,r.title,r.description,r.category,r.featureKey,[...r.boundaryFlags].sort(),r.evidence.map(e=>[e.sourceId,e.start,e.end,e.quote])]));
// One booking/payment flow per job in R2; multiple independent flows require manual scope review.
// Project-level templates use null requirementId. Completion and quantity are per included feature/deliverable.
export function deriveTests(jobId:string,state:State):State {
 const rs=relevant(state), book=rs.filter(r=>r.featureKey==='booking'), pay=rs.filter(r=>r.featureKey==='payments'), deliver=rs.filter(r=>r.category==='feature'||r.category==='deliverable');
 const previous=new Map(state.tests.map(x=>[x.id,x]));const tests:ScopeTest[]=[];
 function add(key:Key,active:boolean,blocking:boolean,dependencySignature:string,req:Req|null=null){
  const d=TEMPLATES[key],id=testId(jobId,req?.id??null,key),old=previous.get(id);
  const preserve=active&&old?.active&&old.templateVersion===TEMPLATE_VERSION&&old.dependencySignature===dependencySignature&&old.state==='resolved'&&old.decision!==null;
  const wording=req?`${d.wording} (${req.title})`:d.wording;
  tests.push({id,key,templateVersion:TEMPLATE_VERSION,dependencySignature,requirementId:req?.id??null,active,blocking:active&&blocking,priority:d.priority,owner:d.owner,state:active?(preserve?'resolved':'unresolved'):'not_applicable',decision:preserve?old!.decision:null,question:wording,clientQuestion:d.owner==='freelancer'?null:wording});
 }
 add('generic.deliverables',true,true,sig(deliver));
 add('generic.deadline',true,flag(rs,'deadline')||rs.some(r=>r.category==='date'),sig(rs.filter(r=>r.category==='date'||r.boundaryFlags.includes('deadline'))));
 add('generic.content',true,flag(rs,'content'),sig(rs.filter(r=>r.boundaryFlags.includes('content'))));
 add('generic.budget',true,flag(rs,'hard_budget'),sig(rs.filter(r=>r.boundaryFlags.includes('hard_budget'))));
 for(const r of deliver){add('generic.done',true,true,sig([r]),r);if(r.boundaryFlags.includes('quantity'))add('boundary.quantity',true,true,sig([r]),r);}
 add('boundary.revisions',true,flag(rs,'open_revisions'),sig(rs.filter(r=>r.boundaryFlags.includes('open_revisions'))));
 for(const [key,f] of [['boundary.support','support'],['boundary.reference','reference'],['boundary.responsibility','responsibility']] as const){const matched=rs.filter(r=>r.boundaryFlags.includes(f));add(key,matched.length>0,true,sig(matched));}
 const b=book.length>0;
 add('booking.confirm',b,true,sig(book));add('booking.capacity',b,flag(book,'capacity'),sig(book));add('booking.cancel',b,flag(book,'cancellation'),sig(book));add('booking.payment',b,true,sig(book));
 const choice=paymentChoice(tests),p=pay.length>0||(b&&choice==='online');const ps=JSON.stringify([sig(pay),sig(book),choice]);
 add('payments.amount',p,true,ps);add('payments.refund',p,true,ps);add('payments.failure',p&&b,true,ps);add('payments.provider',p,false,ps);
 // Per-requirement templates which became irrelevant are retained inactive for stable references.
 for(const old of state.tests)if(!tests.some(x=>x.id===old.id)&&old.requirementId&&['generic.done','boundary.quantity'].includes(old.key)&&state.requirements.some(r=>r.id===old.requirementId))tests.push({...old,active:false,blocking:false,state:'not_applicable',decision:null});
 return {...state,tests};
}
export function questionFor(test:ScopeTest):Q {const d=TEMPLATES[test.key];return {id:createHash('sha256').update(`briefready-question-v1:${test.id}`).digest('hex'),testIds:[test.id],wording:test.clientQuestion??test.question,kind:d.kind,options:d.options};}
export function publishQuestion(test:ScopeTest):Published {const q=questionFor(test);return {...q,optionMappings:Object.fromEntries(q.options.map(o=>[o.id,o.semantics==='value'?[{testId:test.id,optionId:o.id}]:[]]))};}
export function nextQuestions(s:State):Q[]{return s.tests.filter(t=>t.active&&t.state==='unresolved'&&t.owner!=='freelancer').sort((a,b)=>Number(b.blocking)-Number(a.blocking)||a.priority-b.priority||a.id.localeCompare(b.id)).slice(0,3).map(questionFor);}
export function answerOutcome(q:Q,a:Ans):'applied'|'unresolved_unknown'|'needs_manual_review'{
 if(q.id!==a.questionId)throw Error('Question mismatch');
 if(q.kind==='text'){if(a.optionId!==undefined||!a.text?.trim())throw Error('Text required');return /^not sure$/i.test(a.text.trim())?'unresolved_unknown':'needs_manual_review';}
 const o=q.options.find(o=>o.id===a.optionId);if(!o)throw Error('Invalid option');if(o.requiresText?!a.text?.trim():a.text!==undefined)throw Error('Invalid answer text');
 return o.semantics==='value'?'applied':o.semantics==='unknown'?'unresolved_unknown':'needs_manual_review';
}
export function serializeAnswer(q:Q,a:Ans):{text:string;answerText:string}{answerOutcome(q,a);const o=q.options.find(x=>x.id===a.optionId);const answerText=q.kind==='text'?a.text!:o!.requiresText?`${o!.label}: ${a.text}`:o!.label;return {text:`Question: ${q.wording}\nAnswer: ${answerText}`,answerText};}
