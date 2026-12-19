import { describe, expect, it } from 'vitest';
import fixture from './bloom-salon.json';
import { compile } from '../src/lib/contracts/reference-compiler';
import { compareBaselineSnapshots } from '../src/lib/backend/baseline-diff';
import type { BaselineSummary, State } from '../src/lib/contracts/schemas';

const original = structuredClone(fixture.initial.state) as State;
const summary: BaselineSummary = {id:'00000000-0000-4000-8000-000000000099',version:1,label:'Working baseline',scopeRevision:1,docRevision:0,createdAt:'2026-01-01T00:00:00.000Z',verdict:fixture.initial.compile.verdict as BaselineSummary['verdict'],includedCount:1,blockersCount:fixture.initial.compile.blockers.length,warningsCount:fixture.initial.compile.warnings.length};
const compare=(before:State,after:State)=>compareBaselineSnapshots({baseline:summary,before,after,beforePresentation:fixture.initial.presentation,afterPresentation:fixture.initial.presentation,currentScopeRevision:2,currentDocRevision:0,currentCompile:compile(fixture.initial.id,after)});
const req=(state:State)=>state.requirements[0];

describe('pure baseline comparison',()=>{
 it('keeps identical snapshots empty and deterministic regardless of requirement/evidence ordering',()=>{
  const a=structuredClone(original),b=structuredClone(original);
  b.requirements.reverse();b.requirements.forEach(r=>r.evidence.reverse());
  expect(compare(a,b)).toEqual(compare(a,b));
  expect(compare(a,b).requirementChanges).toEqual([]);
  expect(compare(a,b).provenanceChangedIds).toEqual([]);
 });
 it('separates included membership changes, pending candidates and potential expansion',()=>{
  const before=structuredClone(original),after=structuredClone(original);
  const retained=req(after);retained.title+=' updated';
  const pending=structuredClone(retained);pending.id='00000000-0000-4000-8000-000000000088';pending.title='Pending proposal';pending.status='unclear';pending.reviewed=false;pending.disposition='undecided';
  const added=structuredClone(retained);added.id='00000000-0000-4000-8000-000000000087';added.title='New reviewed item';
  after.requirements.push(pending,added);
  const result=compare(before,after);
  expect(result.requirementChanges.map(c=>[c.id,c.kind])).toContainEqual([added.id,'added']);
  expect(result.requirementChanges.some(c=>c.id===retained.id&&c.kind==='modified')).toBe(true);
  expect(result.pendingCurrent.map(r=>r.id)).toContain(pending.id);
  expect(result.potentialScopeExpansion).toBe(true);
  const onlyPending=structuredClone(before);onlyPending.requirements.push(pending);
  expect(compare(before,onlyPending).potentialScopeExpansion).toBe(false);
 });
 it('reports same-ID evidence provenance independently from material edits and ignores tuple reordering',()=>{
  const before=structuredClone(original),after=structuredClone(original), r=req(after);
  r.evidence[0]={...r.evidence[0],start:r.evidence[0].start+1,end:r.evidence[0].end+1,quote:r.evidence[0].quote+' changed'};
  const result=compare(before,after);
  expect(result.provenanceChangedIds).toEqual([req(before).id]);
  expect(result.requirementChanges).toEqual([]);
  const combined=structuredClone(after);req(combined).title+=' amended';
  expect(compare(before,combined).requirementChanges[0]?.kind).toBe('modified');
  const reversed=structuredClone(before);reversed.requirements[0].evidence.reverse();
  expect(compare(before,reversed).provenanceChangedIds).toEqual([]);
 });
 it('redacts dependency signatures and reports canonical test flags once in stable order',()=>{
  const before=structuredClone(original),after=structuredClone(original);
  const tests=[...after.tests].sort((a,b)=>a.id.localeCompare(b.id));
  const target=tests.find(t=>t.active)!;
  target.dependencySignature+=' changed';target.question+=' amended';target.owner=target.owner==='client'?'freelancer':'client';target.blocking=!target.blocking;
  const untouched=after.tests.find(t=>t.id!==target.id)!;
  const result=compare(before,after),row=result.testChanges.find(c=>c.id===target.id)!;
  expect(row.flags).toEqual(['blocking_changed','owner_changed','dependency_changed','question_changed']);
  expect(result.testChanges.map(c=>c.id)).toEqual([...result.testChanges.map(c=>c.id)].sort());
  expect(JSON.stringify(result)).not.toContain(target.dependencySignature);
  expect(result.testChanges.some(c=>c.id===untouched.id)).toBe(false);
  expect(before.tests.find(t=>t.id===target.id)?.question).not.toContain('amended');
 });
 it('tracks activation, deactivation, resolved and reopened transitions without inventing absent-test changes',()=>{
  const before=structuredClone(original), after=structuredClone(original);
  const inactive=after.tests.find(t=>!t.active)!;inactive.active=true;inactive.state='unresolved';
  const live=after.tests.find(t=>t.active)!;live.state='resolved';
  const result=compare(before,after);
  expect(result.testChanges.find(c=>c.id===inactive.id)?.flags).toContain('activated');
  expect(result.testChanges.find(c=>c.id===live.id)?.flags).toContain('resolved');
  const resolved=structuredClone(after);const resolvedTest=resolved.tests.find(t=>t.id===live.id)!;resolvedTest.state='resolved';
  const reopened=structuredClone(resolved);reopened.tests.find(t=>t.id===live.id)!.state='unresolved';
  expect(compare(resolved,reopened).testChanges.find(c=>c.id===live.id)?.flags).toContain('reopened');
 });
 it('separates presentation-only changes and never infers expansion from them',()=>{
  const result=compareBaselineSnapshots({baseline:summary,before:original,after:original,beforePresentation:{sectionOrder:['a']},afterPresentation:{sectionOrder:['b']},currentScopeRevision:2,currentDocRevision:1,currentCompile:compile(fixture.initial.id,original)});
  expect(result.presentationChanged).toBe(true);expect(result.requirementChanges).toEqual([]);expect(result.potentialScopeExpansion).toBe(false);
 });
});
