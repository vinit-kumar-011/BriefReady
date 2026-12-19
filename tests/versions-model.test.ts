import { describe, expect, it } from 'vitest';
import fixture from './bloom-salon.json';
import { BaselineComparison, BaselineSummary, JobDTO } from '../src/lib/contracts/schemas';
import { baselineConditionKey, baselineLimitReached, baselinePreparationIsCurrent, comparisonCounts, comparisonIsFresh, createBaselineRequest, getBaselineEligibility, type BaselinePreparation } from '../src/components/projects/versions/model';

const job=()=>structuredClone(JobDTO.parse(fixture.accepted));
const summary=BaselineSummary.parse({id:'00000000-0000-4000-8000-000000000091',version:1,label:'Reviewed scope',scopeRevision:0,docRevision:0,createdAt:fixture.accepted.updatedAt,verdict:fixture.accepted.compile.verdict,includedCount:1,blockersCount:0,warningsCount:0});
const comparison=(overrides:Record<string,unknown>={})=>BaselineComparison.parse({baseline:summary,currentScopeRevision:1,currentDocRevision:0,currentVerdict:fixture.accepted.compile.verdict,currentBlockers:[],currentWarnings:[],presentationChanged:false,requirementChanges:[{id:fixture.accepted.state.requirements[0].id,kind:'added',before:null,after:{id:fixture.accepted.state.requirements[0].id,title:fixture.accepted.state.requirements[0].title,description:fixture.accepted.state.requirements[0].description,category:fixture.accepted.state.requirements[0].category,featureKey:fixture.accepted.state.requirements[0].featureKey,boundaryFlags:fixture.accepted.state.requirements[0].boundaryFlags,conflict:false,disposition:'included',status:'confirmed',reviewed:true},changedFields:[]}],pendingCurrent:[],provenanceChangedIds:[],testChanges:[],potentialScopeExpansion:true,...overrides});

describe('Versions workspace presentation model',()=>{
 it('uses the canonical inclusion rule for eligibility, included count and pending acknowledgement',()=>{
  const value=job();
  value.compile.verdict='compiled';
  expect(getBaselineEligibility(value)).toMatchObject({eligible:true,requiresAcknowledgement:false});
  value.state.requirements.forEach(r=>{r.reviewed=false;});
  expect(getBaselineEligibility(value)).toMatchObject({eligible:false,requiresAcknowledgement:true});
  value.state.requirements[0].reviewed=true;
  value.state.requirements[0].status='confirmed';value.state.requirements[0].disposition='included';
  value.state.requirements[0].evidenceAmbiguous=false;
  expect(getBaselineEligibility(value).eligible).toBe(true);
 });
 it('does not count pending candidates as additions and derives summary counts from returned arrays',()=>{
  const result=comparison({requirementChanges:[{id:fixture.accepted.state.requirements[0].id,kind:'modified',before:{id:fixture.accepted.state.requirements[0].id,title:'Old',description:'Old wording',category:'feature',featureKey:'booking',boundaryFlags:[],conflict:false,disposition:'included',status:'confirmed',reviewed:true},after:{id:fixture.accepted.state.requirements[0].id,title:'New',description:'New wording',category:'feature',featureKey:'booking',boundaryFlags:[],conflict:false,disposition:'included',status:'confirmed',reviewed:true},changedFields:['title','description']}],pendingCurrent:[{id:fixture.accepted.state.requirements[1].id,title:'Pending',description:'Pending wording',category:'feature',featureKey:null,boundaryFlags:[],conflict:false,disposition:'undecided',status:'unclear',reviewed:false}],provenanceChangedIds:[fixture.accepted.state.requirements[0].id],testChanges:[],potentialScopeExpansion:false});
  expect(comparisonCounts(result)).toEqual({added:0,modified:1,removed:0,pending:1,changedTests:0,provenance:1});
  expect(result.potentialScopeExpansion).toBe(false);
 });
 it('invalidates comparison on baseline, revisions or a stale project snapshot',()=>{
  const value=comparison();
  const request={result:value,scopeRevision:1,docRevision:0,selectedBaselineId:summary.id,stale:false};
  expect(comparisonIsFresh(request)).toBe(true);
  expect(comparisonIsFresh({...request,scopeRevision:2})).toBe(false);
  expect(comparisonIsFresh({...request,docRevision:1})).toBe(false);
  expect(comparisonIsFresh({...request,selectedBaselineId:'00000000-0000-4000-8000-000000000092'})).toBe(false);
  expect(comparisonIsFresh({...request,stale:true})).toBe(false);
 });
 it('honors the existing maximum baseline count without creating a local version number',()=>{
  expect(baselineLimitReached(Array(19).fill(summary))).toBe(false);
  expect(baselineLimitReached(Array(20).fill(summary))).toBe(true);
 });
 it('binds a create request to its prepared job, revisions and unresolved-condition fingerprint',()=>{
  const value=job();
  const preparation:BaselinePreparation={jobId:value.id,scopeRevision:value.scopeRevision,docRevision:value.docRevision,unresolvedKey:baselineConditionKey(value),label:'Reviewed booking scope',acknowledge:true};
  expect(baselinePreparationIsCurrent(preparation,value,baselineConditionKey(value),true,false)).toBe(true);
  expect(baselinePreparationIsCurrent({...preparation,scopeRevision:value.scopeRevision-1},value,baselineConditionKey(value),true,false)).toBe(false);
  expect(baselinePreparationIsCurrent({...preparation,docRevision:value.docRevision+1},value,baselineConditionKey(value),true,false)).toBe(false);
  expect(baselinePreparationIsCurrent(preparation,{...value,id:'00000000-0000-4000-8000-000000093'},baselineConditionKey(value),true,false)).toBe(false);
  expect(baselinePreparationIsCurrent(preparation,value,'changed-conditions',true,false)).toBe(false);
  expect(baselinePreparationIsCurrent(preparation,value,baselineConditionKey(value),false,false)).toBe(false);
  expect(baselinePreparationIsCurrent(preparation,value,baselineConditionKey(value),true,true)).toBe(false);
  expect(createBaselineRequest(preparation)).toEqual({expectedScopeRevision:value.scopeRevision,expectedDocRevision:value.docRevision,label:'Reviewed booking scope',acknowledgeUnresolved:true});
  expect(createBaselineRequest(preparation)).not.toHaveProperty('snapshot');
 });
});
