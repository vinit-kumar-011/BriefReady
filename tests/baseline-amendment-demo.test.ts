import { describe, expect, it, vi } from 'vitest';
vi.mock('server-only',()=>({}));
import fixture from './bloom-salon.json';
import { JobDTO, type Job } from '../src/lib/contracts/schemas';
import { applyPatchCommand } from '../src/lib/backend/commands';
import { compile } from '../src/lib/contracts/reference-compiler';
import { compareBaselineSnapshots } from '../src/lib/backend/baseline-diff';
const ACTOR='00000000-0000-4000-8000-000000000099';
function apply(job:Job,command:Parameters<typeof applyPatchCommand>[1]):Job {
 const result=applyPatchCommand(job,command,ACTOR,'2026-12-18T10:00:00.000Z');
 return {...job,state:result.state,scopeRevision:job.scopeRevision+(result.scopeChanged?1:0)};
}
describe('integrated supported amendment-to-baseline compiler demonstration',()=>{
 it('compares actual Stage 6B command outputs while preserving the historical snapshot',()=>{
  const base=JobDTO.parse(fixture.accepted), historical=structuredClone(base.state);
  const initialResolved=base.state.tests.find(t=>t.key==='booking.payment')!;
  expect(initialResolved.state).toBe('resolved');
  let current=apply(base,{action:'appendClarification',expectedScopeRevision:base.scopeRevision,speaker:'client',attest:true,text:'Client confirms a 50% booking deposit. Client requests a membership feature. Client proposes gift cards.'});
  const source=current.state.sources.at(-1)!, quote='Client confirms a 50% booking deposit.', start=source.text.indexOf(quote);
  const booking=current.state.requirements.find(r=>r.featureKey==='booking')!;
  current=apply(current,{action:'reviewRequirement',expectedScopeRevision:current.scopeRevision,requirementId:booking.id,amendment:true,title:'Online booking with 50% deposit',description:'Customers book appointments online and pay a 50% deposit.',category:booking.category,status:'confirmed',disposition:'included',evidence:[{sourceId:source.id,quote,start,end:start+quote.length}],featureKey:'booking',boundaryFlags:booking.boundaryFlags,conflict:false});
  const membershipQuote='Client requests a membership feature.', membershipStart=source.text.indexOf(membershipQuote);
  current=apply(current,{action:'proposeRequirement',expectedScopeRevision:current.scopeRevision,title:'Membership feature',description:'Provide customer membership accounts.',category:'feature',featureKey:'booking',evidence:[{sourceId:source.id,quote:membershipQuote,start:membershipStart,end:membershipStart+membershipQuote.length}]});
  const membership=current.state.requirements.find(r=>r.title==='Membership feature')!;
  current=apply(current,{action:'reviewRequirement',expectedScopeRevision:current.scopeRevision,requirementId:membership.id,title:membership.title,description:membership.description,category:membership.category,status:'confirmed',disposition:'included',evidence:membership.evidence,featureKey:'booking',boundaryFlags:membership.boundaryFlags,conflict:false});
  const mobile=current.state.requirements.find(r=>r.title==='Mobile compatibility')!;
  current=apply(current,{action:'reviewRequirement',expectedScopeRevision:current.scopeRevision,requirementId:mobile.id,title:mobile.title,description:mobile.description,category:mobile.category,status:'confirmed',disposition:'excluded',evidence:mobile.evidence,featureKey:mobile.featureKey,boundaryFlags:mobile.boundaryFlags,conflict:false});
  const giftQuote='Client proposes gift cards.', giftStart=source.text.indexOf(giftQuote);
  current=apply(current,{action:'proposeRequirement',expectedScopeRevision:current.scopeRevision,title:'Gift card support',description:'Support gift card purchases.',category:'feature',featureKey:'payments',evidence:[{sourceId:source.id,quote:giftQuote,start:giftStart,end:giftStart+giftQuote.length}]});
  const result=compareBaselineSnapshots({baseline:{id:'00000000-0000-4000-8000-000000000011',version:1,label:'Accepted baseline',scopeRevision:base.scopeRevision,docRevision:base.docRevision,createdAt:base.updatedAt,verdict:base.compile.verdict,includedCount:base.state.requirements.filter(r=>r.status==='confirmed'&&r.reviewed&&r.disposition==='included'&&!r.evidenceAmbiguous).length,blockersCount:base.compile.blockers.length,warningsCount:base.compile.warnings.length},before:historical,after:current.state,beforePresentation:base.presentation,afterPresentation:current.presentation,currentScopeRevision:current.scopeRevision,currentDocRevision:current.docRevision,currentCompile:compile(base.id,current.state)});
  expect(result.requirementChanges.map(c=>[c.id,c.kind])).toContainEqual([booking.id,'modified']);
  expect(result.requirementChanges.map(c=>[c.id,c.kind])).toContainEqual([membership.id,'added']);
  expect(result.requirementChanges.map(c=>[c.id,c.kind])).toContainEqual([mobile.id,'removed']);
  expect(result.pendingCurrent.some(r=>r.title==='Gift card support')).toBe(true);
  expect(result.provenanceChangedIds).toContain(booking.id);
  expect(result.testChanges.some(c=>c.id===initialResolved.id&&c.flags.includes('reopened'))).toBe(true);
  const unrelated=base.state.tests.find(t=>t.key==='booking.confirm');
  if(unrelated?.state==='resolved') expect(result.testChanges.some(c=>c.id===unrelated.id)).toBe(false);
  expect(historical).toEqual(base.state);
 });
});
