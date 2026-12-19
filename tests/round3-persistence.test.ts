import { beforeEach, describe, expect, it, vi } from 'vitest';
import fixture from './bloom-salon.json';

const { adminMock } = vi.hoisted(() => ({ adminMock: { from: vi.fn(), rpc: vi.fn() } }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/admin', () => ({ admin: adminMock }));

import { listOwnedBaselines, rpcCreateBaseline, rpcPublishNext } from '../src/lib/backend/repository';
import { fromDbError } from '../src/lib/backend/errors';
import { RPC } from '../src/lib/contracts/protocol';
import { SnapshotV1 } from '../src/lib/contracts/schemas';

const ownedJob = {
  id: fixture.initial.id, owner_id: '00000000-0000-4000-8000-000000000099',
  title: fixture.initial.title, scope_revision: 2, doc_revision: 3,
  state: fixture.initial.state, presentation: fixture.initial.presentation,
  compiled_at: null, created_at: fixture.initial.updatedAt, updated_at: fixture.initial.updatedAt,
};
function jobQuery(row: typeof ownedJob | null) {
  const query = { select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn().mockResolvedValue({ data: row, error: null }) };
  query.select.mockReturnValue(query); query.eq.mockReturnValue(query); return query;
}
function baselineQuery(rows: unknown[]) {
  const query: { select: ReturnType<typeof vi.fn>; eq: ReturnType<typeof vi.fn>; order: ReturnType<typeof vi.fn>; maybeSingle: ReturnType<typeof vi.fn>; then: (resolve: (value: unknown) => unknown) => Promise<unknown> } = { select: vi.fn(), eq: vi.fn(), order: vi.fn(), maybeSingle: vi.fn().mockResolvedValue({ data: rows[0] ?? null, error: null }), then: (resolve) => Promise.resolve({ data: rows, error: null }).then((value) => resolve(value as { data: unknown[]; error: null })) };
  query.select.mockReturnValue(query); query.eq.mockReturnValue(query); query.order.mockReturnValue(query);
  query.then = (resolve: (value: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(resolve);
  return query;
}
const snapshot = { snapshotVersion: 1, jobId: fixture.initial.id, title: fixture.initial.title, scopeRevision: 0, docRevision: 0, state: fixture.initial.state, presentation: fixture.initial.presentation, compile: fixture.initial.compile };
const baselineRow = { id: '00000000-0000-4000-8000-000000000012', job_id: fixture.initial.id, version: 1, label: 'Initial baseline', scope_revision: 0, doc_revision: 0, snapshot, created_at: fixture.initial.updatedAt };

describe('Round 3 persistence boundary', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('keeps RPC names and argument order aligned with SQL protocol metadata', () => {
    expect(Object.keys(RPC)).toContain('br_create_baseline');
    expect(RPC.br_create_baseline).toEqual(['p_owner_id','p_job_id','p_expected_scope_revision','p_expected_doc_revision','p_label','p_snapshot']);
    expect(RPC.br_publish_next).toEqual(['p_owner_id','p_job_id','p_expected_scope_revision','p_previous_questionnaire_id','p_token_hash','p_questions']);
  });

  it('validates, forwards and maps atomic baseline creation', async () => {
    const row = { ...ownedJob, scope_revision: 0, doc_revision: 0 };
    const snapshotQuery = baselineQuery([{ ...baselineRow, snapshot }]);
    adminMock.from.mockImplementation((table: string) => table === 'jobs' ? jobQuery(row) : snapshotQuery);
    adminMock.rpc.mockResolvedValue({ data: baselineRow.id, error: null });
    const result = await rpcCreateBaseline({ ownerId: row.owner_id, jobId: row.id, expectedScopeRevision: 0, expectedDocRevision: 0, label: 'Initial baseline', snapshot });
    expect(adminMock.rpc).toHaveBeenCalledWith('br_create_baseline', {
      p_owner_id: row.owner_id, p_job_id: row.id, p_expected_scope_revision: 0, p_expected_doc_revision: 0,
      p_label: 'Initial baseline', p_snapshot: snapshot,
    });
    expect(result.id).toBe(baselineRow.id);
    expect(result).not.toHaveProperty('snapshot');
  });

  it('rejects snapshot mismatch before invoking baseline RPC', async () => {
    adminMock.from.mockReturnValue(jobQuery(ownedJob));
    await expect(rpcCreateBaseline({ ownerId: ownedJob.owner_id, jobId: ownedJob.id, expectedScopeRevision: 2, expectedDocRevision: 3, label: 'bad', snapshot: { ...snapshot, jobId: '00000000-0000-4000-8000-000000000099', scopeRevision: 2, docRevision: 3 } })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(adminMock.rpc).not.toHaveBeenCalled();
  });

  it('forwards owner, revision and selected publication values without persisting a raw token', async () => {
    adminMock.from.mockReturnValue(jobQuery(ownedJob));
    adminMock.rpc.mockResolvedValue({ data: '00000000-0000-4000-8000-000000000010', error: null });
    const result = await rpcPublishNext({
      ownerId: ownedJob.owner_id, jobId: ownedJob.id, expectedScopeRevision: 2,
      previousQuestionnaireId: '00000000-0000-4000-8000-000000000011',
      tokenHash: 'a'.repeat(64), questions: [{ id: 'synthetic-question' }],
    });
    expect(result).toBe('00000000-0000-4000-8000-000000000010');
    expect(adminMock.rpc).toHaveBeenCalledWith('br_publish_next', {
      p_owner_id: ownedJob.owner_id, p_job_id: ownedJob.id, p_expected_scope_revision: 2,
      p_previous_questionnaire_id: '00000000-0000-4000-8000-000000000011',
      p_token_hash: 'a'.repeat(64), p_questions: [{ id: 'synthetic-question' }],
    });
    expect(JSON.stringify(adminMock.rpc.mock.calls)).not.toContain('raw-public-token');
  });

  it('rejects foreign jobs before executing the service-role RPC', async () => {
    adminMock.from.mockReturnValue(jobQuery(null));
    await expect(rpcPublishNext({
      ownerId: ownedJob.owner_id, jobId: ownedJob.id, expectedScopeRevision: 2,
      previousQuestionnaireId: '00000000-0000-4000-8000-000000000011', tokenHash: 'a'.repeat(64), questions: [{}],
    })).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(adminMock.rpc).not.toHaveBeenCalled();
  });

  it('rejects malformed hashes and oversized question sets before persistence', async () => {
    await expect(rpcPublishNext({ ownerId: ownedJob.owner_id, jobId: ownedJob.id, expectedScopeRevision: 2, previousQuestionnaireId: '00000000-0000-4000-8000-000000000011', tokenHash: 'raw-public-token', questions: [{}] })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    await expect(rpcPublishNext({ ownerId: ownedJob.owner_id, jobId: ownedJob.id, expectedScopeRevision: 2, previousQuestionnaireId: '00000000-0000-4000-8000-000000000011', tokenHash: 'a'.repeat(64), questions: [{},{},{},{}] })).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(adminMock.rpc).not.toHaveBeenCalled();
  });

  it('lists only owned baselines newest-first and maps rows to summary without snapshot payload', async () => {
    const owned = jobQuery(ownedJob);
    const rows = baselineQuery([{ ...baselineRow, version: 2 }, baselineRow]);
    adminMock.from.mockImplementation((table: string) => table === 'jobs' ? owned : rows);
    const result = await listOwnedBaselines(ownedJob.owner_id, ownedJob.id);
    expect(rows.order).toHaveBeenCalledWith('version', { ascending: false });
    expect(result.map((item) => item.version)).toEqual([2, 1]);
    expect(result[0]).not.toHaveProperty('snapshot');
  });

  it('rejects an invalid stored snapshot rather than returning a summary', async () => {
    adminMock.from.mockImplementation((table: string) => table === 'jobs' ? jobQuery(ownedJob) : baselineQuery([{ ...baselineRow, snapshot: { ...snapshot, snapshotVersion: 99 } }]));
    await expect(listOwnedBaselines(ownedJob.owner_id, ownedJob.id)).rejects.toMatchObject({ code: 'UNSUPPORTED_STATE' });
  });

  it('validates a canonical version-one snapshot with actual Stage 1B schema', () => {
    const parsed = SnapshotV1.safeParse({ snapshotVersion: 1, jobId: fixture.initial.id, title: fixture.initial.title, scopeRevision: 0, docRevision: 0, state: fixture.initial.state, presentation: fixture.initial.presentation, compile: fixture.initial.compile });
    expect(parsed.success).toBe(true);
    expect(SnapshotV1.safeParse({ ...(parsed.success ? parsed.data : {}), snapshotVersion: 2 }).success).toBe(false);
    expect(SnapshotV1.safeParse({ ...(parsed.success ? parsed.data : {}), apiCredential: 'secret' }).success).toBe(false);
  });

  it('maps duplicate baseline constraints and revision/limit conflicts to stable errors', () => {
    expect(fromDbError({ code: '23505', message: 'duplicate key violates scope_baselines_job_revisions_key' }).code).toBe('INVALID_STATE');
    expect(fromDbError({ message: 'REVISION_CONFLICT' }).code).toBe('REVISION_CONFLICT');
    expect(fromDbError({ message: 'INVALID_STATE' }).code).toBe('INVALID_STATE');
  });
});
