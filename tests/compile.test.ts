
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  extractCandidates: vi.fn(),
  loadOwnedJobRow: vi.fn(),
  parseState: vi.fn((_jobId: string, raw: unknown) => raw),
  rpcApplyScope: vi.fn(),
  limitAi: vi.fn(),
  getJobDTO: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("@/lib/ai/gemini", () => {
  class GeminiExtractionError extends Error {
    constructor(
      public readonly code: string,
      public readonly retryable: boolean,
    ) {
      super("Gemini extraction failed.");
      this.name = "GeminiExtractionError";
    }
  }

  return {
    extractCandidates: mocks.extractCandidates,
    GeminiExtractionError,
  };
});

vi.mock("@/lib/backend/repository", () => ({
  loadOwnedJobRow: mocks.loadOwnedJobRow,
  parseState: mocks.parseState,
  rpcApplyScope: mocks.rpcApplyScope,
}));

vi.mock("@/lib/backend/rate-limit", () => ({
  limitAi: mocks.limitAi,
}));

vi.mock("@/lib/backend/jobs", () => ({
  getJobDTO: mocks.getJobDTO,
}));

import fixture from "./bloom-salon.json";
import {
  Extraction,
  JobDTO,
  JobState,
  type State,
} from "@/lib/contracts/schemas";
import { referenceCompiler } from "@/lib/contracts/reference-compiler";
import { assertState } from "@/lib/contracts/invariants";
import { AppError } from "@/lib/backend/errors";
import { compileJob } from "@/lib/backend/compile";
import { GeminiExtractionError } from "@/lib/ai/gemini";
import type { JobRow } from "@/lib/backend/repository";

const job = JobDTO.parse(fixture.initial);
const jobId = job.id;
const ownerId = "00000000-0000-4000-8000-000000000010";

function makeEmptyState(): State {
  const empty = JobState.parse({
    version: job.state.version,
    sources: [],
    requirements: [],
    tests: [],
    unsupported: [],
  });

  return JobState.parse(
    referenceCompiler.deriveTests(jobId, empty),
  );
}

const emptyState = makeEmptyState();

function makeRow(
  state: State,
  scopeRevision: number,
): JobRow {
  return {
    ...({} as JobRow),
    id: jobId,
    owner_id: ownerId,
    state,
    scope_revision: scopeRevision,
  } as JobRow;
}

function makeCandidate(overrides: Record<string, unknown> = {}) {
  return {
    title: "Online booking",
    description: "Customers can book appointments online.",
    category: "feature",
    proposedStatus: "confirmed",
    quote: "book appointments online",
    quoteContext: null,
    featureKey: "booking",
    disposition: "included",
    conflict: false,
    vagueTerms: [],
    boundaryFlags: [],
    ...overrides,
  };
}

function makeExtraction(
  requirements: Record<string, unknown>[] = [],
) {
  return Extraction.parse({
    requirements,
    suggestions: [],
    diagnostics: [],
  });
}

function prepare(
  state: State = emptyState,
  scopeRevision = 0,
) {
  mocks.loadOwnedJobRow.mockResolvedValue(
    makeRow(state, scopeRevision),
  );

  mocks.parseState.mockImplementation(
    (currentJobId: string, raw: unknown) => {
      const parsed = JobState.parse(raw);
      assertState(currentJobId, parsed);
      return parsed;
    },
  );

  mocks.rpcApplyScope.mockResolvedValue(scopeRevision);
  mocks.limitAi.mockResolvedValue(undefined);
  mocks.extractCandidates.mockResolvedValue(makeExtraction());
  mocks.getJobDTO.mockResolvedValue(job);
}

beforeEach(() => {
  vi.clearAllMocks();
  prepare();
});

describe("BriefReady compile service", () => {
  it("saves the original source, rate-limits, then calls Gemini and applies candidates", async () => {
    const order: string[] = [];

    mocks.rpcApplyScope.mockImplementation(
      async (args: { eventType: string }) => {
        order.push(args.eventType);
        return 1;
      },
    );

    mocks.limitAi.mockImplementation(async () => {
      order.push("rate_limit");
    });

    mocks.extractCandidates.mockImplementation(
      async (
        _text: string,
        beforeRequest: () => Promise<void>,
      ) => {
        await beforeRequest();
        order.push("gemini");

        return makeExtraction([makeCandidate()]);
      },
    );

    await compileJob(ownerId, jobId, {
      text: "Customers can book appointments online.",
      expectedScopeRevision: 0,
    });

    expect(order).toEqual([
      "source_added",
      "rate_limit",
      "gemini",
      "analysis_applied",
    ]);

    expect(mocks.limitAi).toHaveBeenCalledTimes(1);
    expect(mocks.getJobDTO).toHaveBeenCalledWith(ownerId, jobId);

    expect(mocks.rpcApplyScope).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        expectedScopeRevision: 0,
        eventType: "source_added",
        compiled: true,
      }),
    );

    expect(mocks.rpcApplyScope).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        expectedScopeRevision: 1,
        eventType: "analysis_applied",
        compiled: true,
      }),
    );
  });

  it("preserves the saved source when Gemini fails", async () => {
    mocks.rpcApplyScope.mockResolvedValueOnce(1);

    mocks.extractCandidates.mockRejectedValue(
      new GeminiExtractionError("PROVIDER", true),
    );

    await expect(
      compileJob(ownerId, jobId, {
        text: "Customers can book appointments online.",
        expectedScopeRevision: 0,
      }),
    ).rejects.toMatchObject({
      code: "AI_UNAVAILABLE",
      extras: {
        savedSourceId: expect.any(String),
        currentScopeRevision: 1,
        retryable: true,
      },
    });

    expect(mocks.rpcApplyScope).toHaveBeenCalledTimes(1);
    expect(mocks.rpcApplyScope).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "source_added",
      }),
    );

    expect(mocks.getJobDTO).not.toHaveBeenCalled();
  });

  it("preserves source metadata when the AI rate limit rejects a request", async () => {
    mocks.rpcApplyScope.mockResolvedValueOnce(1);

    mocks.limitAi.mockRejectedValue(
      new AppError("RATE_LIMITED", undefined, {
        retryAfterSeconds: 30,
      }),
    );

    mocks.extractCandidates.mockImplementation(
      async (
        _text: string,
        beforeRequest: () => Promise<void>,
      ) => {
        await beforeRequest();
        return makeExtraction();
      },
    );

    await expect(
      compileJob(ownerId, jobId, {
        text: "Customers can book appointments online.",
        expectedScopeRevision: 0,
      }),
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
      extras: {
        savedSourceId: expect.any(String),
        currentScopeRevision: 1,
        retryAfterSeconds: 30,
      },
    });

    expect(mocks.rpcApplyScope).toHaveBeenCalledTimes(1);
    expect(mocks.limitAi).toHaveBeenCalledTimes(1);
  });

  it("rejects a second original source before saving or calling Gemini", async () => {
    prepare(job.state, job.scopeRevision);

    await expect(
      compileJob(ownerId, jobId, {
        text: "A second original source.",
        expectedScopeRevision: job.scopeRevision,
      }),
    ).rejects.toMatchObject({
      code: "INVALID_STATE",
    });

    expect(mocks.rpcApplyScope).not.toHaveBeenCalled();
    expect(mocks.extractCandidates).not.toHaveBeenCalled();
  });

  it("returns ANALYSIS_STALE if the scope changes during Gemini analysis", async () => {
    mocks.rpcApplyScope
      .mockResolvedValueOnce(1)
      .mockRejectedValueOnce(
        new AppError("REVISION_CONFLICT", undefined, {
          currentScopeRevision: 2,
        }),
      );

    mocks.extractCandidates.mockResolvedValue(
      makeExtraction([makeCandidate()]),
    );

    await expect(
      compileJob(ownerId, jobId, {
        text: "Customers can book appointments online.",
        expectedScopeRevision: 0,
      }),
    ).rejects.toMatchObject({
      code: "ANALYSIS_STALE",
      extras: {
        savedSourceId: expect.any(String),
        currentScopeRevision: 2,
        retryable: true,
      },
    });

    expect(mocks.rpcApplyScope).toHaveBeenCalledTimes(2);
    expect(mocks.getJobDTO).not.toHaveBeenCalled();
  });

  it("retries analysis using an existing source without adding another source", async () => {
    const existingSource = job.state.sources[0];

    prepare(job.state, job.scopeRevision);

    mocks.rpcApplyScope.mockResolvedValue(job.scopeRevision);

    await compileJob(ownerId, jobId, {
      sourceId: existingSource.id,
      expectedScopeRevision: job.scopeRevision,
    });

    expect(mocks.rpcApplyScope).toHaveBeenCalledTimes(1);

    expect(mocks.rpcApplyScope).toHaveBeenCalledWith(
      expect.objectContaining({
        expectedScopeRevision: job.scopeRevision,
        eventType: "analysis_applied",
        compiled: true,
      }),
    );

    expect(mocks.extractCandidates).toHaveBeenCalledWith(
      existingSource.text,
      expect.any(Function),
    );

    expect(mocks.getJobDTO).toHaveBeenCalledWith(ownerId, jobId);
  });

  it.each(["freelancer", "unknown"] as const)("rejects existing source attributed to %s server-side", async (speaker) => {
    const source = { ...job.state.sources[0], speaker, reviewed: false };
    const state = JobState.parse(referenceCompiler.deriveTests(jobId, { version: 1, sources: [source], requirements: [], tests: [], unsupported: [] }));
    prepare(state, job.scopeRevision);
    await expect(compileJob(ownerId, jobId, { sourceId: source.id, expectedScopeRevision: job.scopeRevision })).rejects.toMatchObject({ code: "INVALID_STATE" });
    expect(mocks.extractCandidates).not.toHaveBeenCalled();
    expect(mocks.rpcApplyScope).not.toHaveBeenCalled();
  });

  it("rejects an existing source when the requested scope revision is stale", async () => {
    prepare(job.state, job.scopeRevision + 1);
    await expect(compileJob(ownerId, jobId, { sourceId: job.state.sources[0].id, expectedScopeRevision: job.scopeRevision })).rejects.toMatchObject({ code: "REVISION_CONFLICT" });
    expect(mocks.extractCandidates).not.toHaveBeenCalled();
  });

  it("rejects an unknown source ID without calling Gemini", async () => {
    prepare(job.state, job.scopeRevision);

    await expect(
      compileJob(ownerId, jobId, {
        sourceId: "00000000-0000-4000-8000-000000000099",
        expectedScopeRevision: job.scopeRevision,
      }),
    ).rejects.toMatchObject({
      code: "INVALID_STATE",
    });

    expect(mocks.extractCandidates).not.toHaveBeenCalled();
    expect(mocks.rpcApplyScope).not.toHaveBeenCalled();
  });
});
