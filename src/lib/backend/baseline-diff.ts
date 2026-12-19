import { BaselineComparison, RequirementView, TestView, type BaselineComparison as Comparison, type RequirementView as Requirement, type TestView as Test } from '@/lib/contracts/schemas';
import { included } from '@/lib/contracts/templates';
import type { State, CompileResult } from '@/lib/contracts/schemas';

const materialFields = ['title','description','category','featureKey','boundaryFlags','conflict','disposition'] as const;
const normalized = (s: string) => s.trim();
function materialChanges(a: Requirement,b: Requirement) {
  return materialFields.filter((f) => f === 'title' || f === 'description'
    ? normalized(a[f]) !== normalized(b[f])
    : f === 'boundaryFlags'
      ? JSON.stringify([...new Set(a[f])].sort()) !== JSON.stringify([...new Set(b[f])].sort())
      : a[f] !== b[f]);
}
function reqView(r: State['requirements'][number]): Requirement {
  return RequirementView.parse({id:r.id,title:r.title,description:r.description,category:r.category,featureKey:r.featureKey,boundaryFlags:[...r.boundaryFlags].sort(),conflict:r.conflict,disposition:r.disposition,status:r.status,reviewed:r.reviewed});
}
function evidenceTuples(r: State['requirements'][number]) {
  return r.evidence.map(e => JSON.stringify([e.sourceId,e.start,e.end,e.quote])).sort();
}
function testView(t: State['tests'][number]): Test {
  return TestView.parse({id:t.id,key:t.key,question:t.question,owner:t.owner,active:t.active,blocking:t.blocking,state:t.state,decisionOptionId:t.decision?.optionId ?? null,decisionText:t.decision?.text ?? null});
}
function testFlags(a: State['tests'][number] | undefined,b: State['tests'][number] | undefined) {
  const f: string[]=[];
  const activeA=!!a?.active, activeB=!!b?.active;
  if(!activeA&&activeB) f.push('activated');
  if(activeA&&!activeB) f.push('deactivated');
  if(a&&b){
    if(b.state==='resolved'&&a.state!=='resolved') f.push('resolved');
    if(a.state==='resolved'&&b.state==='unresolved') f.push('reopened');
    if(a.decision?.optionId!==b.decision?.optionId || normalized(a.decision?.text??'')!==normalized(b.decision?.text??'')) f.push('decision_changed');
    if(a.blocking!==b.blocking) f.push('blocking_changed');
    if(a.owner!==b.owner) f.push('owner_changed');
    if(a.dependencySignature!==b.dependencySignature) f.push('dependency_changed');
    if(normalized(a.question)!==normalized(b.question)) f.push('question_changed');
  }
  return f;
}
export function compareBaselineSnapshots(input: {
 baseline: Comparison['baseline']; before: State; after: State; beforePresentation: unknown; afterPresentation: unknown;
 currentScopeRevision: number; currentDocRevision: number; currentCompile: CompileResult;
}): Comparison {
 const {before,after}=input;
 const beforeReq=new Map(before.requirements.map(r=>[r.id,r])), afterReq=new Map(after.requirements.map(r=>[r.id,r]));
 const requirementChanges: Comparison['requirementChanges']=[];
 const provenanceChangedIds:string[]=[];
 for(const id of [...new Set([...beforeReq.keys(),...afterReq.keys()])].sort()){
  const old=beforeReq.get(id), now=afterReq.get(id), oldIncluded=!!old&&included(old), nowIncluded=!!now&&included(now);
  if(nowIncluded&&!oldIncluded) requirementChanges.push({id,kind:'added',before:null,after:reqView(now!),changedFields:[]});
  else if(oldIncluded&&!nowIncluded) requirementChanges.push({id,kind:'removed',before:reqView(old!),after:null,changedFields:[]});
  else if(oldIncluded&&nowIncluded){
   const a=reqView(old!),b=reqView(now!), fields=materialChanges(a,b);
   if(fields.length) requirementChanges.push({id,kind:'modified',before:a,after:b,changedFields:fields});
   if(JSON.stringify(evidenceTuples(old!))!==JSON.stringify(evidenceTuples(now!))) provenanceChangedIds.push(id);
  }
 }
 const pendingCurrent=after.requirements.filter(r=>r.disposition!=='excluded'&&!included(r)).map(reqView).sort((a,b)=>a.id.localeCompare(b.id));
 const beforeTests=new Map(before.tests.map(t=>[t.id,t])),afterTests=new Map(after.tests.map(t=>[t.id,t]));
 const testChanges:Comparison['testChanges']=[];
 for(const id of [...new Set([...beforeTests.keys(),...afterTests.keys()])].sort()){
  const a=beforeTests.get(id),b=afterTests.get(id),flags=testFlags(a,b);
  if(flags.length)testChanges.push({id,before:a?testView(a):null,after:b?testView(b):null,flags:flags as Comparison['testChanges'][number]['flags']});
 }
 return BaselineComparison.parse({baseline:input.baseline,currentScopeRevision:input.currentScopeRevision,currentDocRevision:input.currentDocRevision,currentVerdict:input.currentCompile.verdict,currentBlockers:input.currentCompile.blockers,currentWarnings:input.currentCompile.warnings,presentationChanged:JSON.stringify(input.beforePresentation)!==JSON.stringify(input.afterPresentation),requirementChanges,pendingCurrent,provenanceChangedIds,testChanges,potentialScopeExpansion:requirementChanges.some(c=>c.kind==='added')});
}
