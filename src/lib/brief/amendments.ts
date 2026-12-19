import type { Job, RequestFor } from '@/lib/contracts/schemas';

type Requirement = Job['state']['requirements'][number];
export type AmendmentValues = Pick<Requirement, 'title' | 'description' | 'category' | 'featureKey' | 'boundaryFlags' | 'conflict'>;
export type AmendmentChange = { field: keyof AmendmentValues; before: unknown; after: unknown };

// Match the material comparison contract: trim title/description edges; flags compare as sets.
export function amendmentConfirmationIdentity(jobId: string, scopeRevision: number, requirementId: string, before: AmendmentValues, proposed: AmendmentValues, evidence: Requirement['evidence']): string {
  return JSON.stringify([jobId, scopeRevision, requirementId, before, proposed, evidence]);
}

export function materialRequirementChanges(before: AmendmentValues, after: AmendmentValues): AmendmentChange[] {
  const changes: AmendmentChange[] = [];
  if (before.title.trim() !== after.title.trim()) changes.push({ field: 'title', before: before.title, after: after.title });
  if (before.description.trim() !== after.description.trim()) changes.push({ field: 'description', before: before.description, after: after.description });
  if (before.category !== after.category) changes.push({ field: 'category', before: before.category, after: after.category });
  if (before.featureKey !== after.featureKey) changes.push({ field: 'featureKey', before: before.featureKey, after: after.featureKey });
  if (JSON.stringify([...new Set(before.boundaryFlags)].sort()) !== JSON.stringify([...new Set(after.boundaryFlags)].sort())) changes.push({ field: 'boundaryFlags', before: before.boundaryFlags, after: after.boundaryFlags });
  if (before.conflict !== after.conflict) changes.push({ field: 'conflict', before: before.conflict, after: after.conflict });
  return changes;
}

export function makeAmendmentRequest(args: {
  expectedScopeRevision: number; requirementId: string; values: AmendmentValues;
  status: Requirement['status']; disposition: Requirement['disposition']; evidence: Requirement['evidence'];
}): RequestFor<'patchJob'> {
  return { action: 'reviewRequirement', expectedScopeRevision: args.expectedScopeRevision, requirementId: args.requirementId,
    title: args.values.title, description: args.values.description, category: args.values.category, amendment: true,
    featureKey: args.values.featureKey, boundaryFlags: args.values.boundaryFlags, conflict: args.values.conflict,
    status: args.status, disposition: args.disposition, evidence: args.evidence };
}
