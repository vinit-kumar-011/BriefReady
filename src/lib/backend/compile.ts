
import "server-only";

import { randomUUID } from "node:crypto";

import {
  Compile,
  JobState,
  type RequestFor,
  type State,
} from "@/lib/contracts/schemas";
import { LIMITS } from "@/lib/contracts/protocol";
import { referenceCompiler } from "@/lib/contracts/reference-compiler";
import {
  assertAppendOnlySources,
  assertState,
} from "@/lib/contracts/invariants";

import {
  extractCandidates,
  GeminiExtractionError,
} from "@/lib/ai/gemini";

import { applyExtraction } from "./analysis";
import { AppError } from "./errors";
import { getJobDTO } from "./jobs";
import {
  loadOwnedJobRow,
  parseState,
  rpcApplyScope,
} from "./repository";
import { limitAi } from "./rate-limit";

type CompileInput = RequestFor<"compile">;

function deriveAndValidate(
  jobId: string,
  state: State,
): State {
  const derived = referenceCompiler.deriveTests(jobId, state);
  const parsed = JobState.parse(derived);

  assertState(jobId, parsed);

  return parsed;
}

function assertCompileValid(
  jobId: string,
  state: State,
): void {
  Compile.parse(referenceCompiler.compile(jobId, state));
}

function isTextRequest(
  input: CompileInput,
): input is Extract<CompileInput, { text: string }> {
  return "text" in input;
}

function mapSourceSaveError(error: unknown): never {
  if (
    error instanceof AppError &&
    error.code === "REVISION_CONFLICT"
  ) {
    throw error;
  }

  if (
    error instanceof AppError &&
    error.code === "NOT_FOUND"
  ) {
    throw error;
  }

  throw new AppError("SOURCE_SAVE_FAILED", undefined, {
    retryable: true,
  });
}

async function saveOriginalSource(
  ownerId: string,
  jobId: string,
  input: Extract<CompileInput, { text: string }>,
): Promise<{
  state: State;
  sourceId: string;
  sourceText: string;
  savedScopeRevision: number;
}> {
  const row = await loadOwnedJobRow(ownerId, jobId);
  const state = parseState(jobId, row.state);

  if (row.scope_revision !== input.expectedScopeRevision) {
    throw new AppError("REVISION_CONFLICT", undefined, {
      currentScopeRevision: row.scope_revision,
    });
  }

  if (state.sources.some((source) => source.kind === "original")) {
    throw new AppError("INVALID_STATE");
  }

  if (
    input.text.length > LIMITS.source ||
    input.text.trim().length === 0
  ) {
    throw new AppError("VALIDATION_ERROR");
  }

  const sourceId = randomUUID();

  const source: State["sources"][number] = {
    id: sourceId,
    text: input.text,
    kind: "original",
    speaker: "client",
    reviewed: true,
    createdAt: new Date().toISOString(),
  };

  const nextState = deriveAndValidate(jobId, {
    ...state,
    sources: [...state.sources, source],
  });

  assertAppendOnlySources(state, nextState);
  assertCompileValid(jobId, nextState);

  let savedScopeRevision: number;

  try {
    savedScopeRevision = await rpcApplyScope({
      ownerId,
      jobId,
      expectedScopeRevision: input.expectedScopeRevision,
      nextState,
      eventType: "source_added",
      summary: "Original client source added",
      compiled: true,
    });
  } catch (error) {
    mapSourceSaveError(error);
  }

  return {
    state: nextState,
    sourceId,
    sourceText: source.text,
    savedScopeRevision,
  };
}

async function loadExistingSource(
  ownerId: string,
  jobId: string,
  input: Extract<CompileInput, { sourceId: string }>,
): Promise<{
  state: State;
  sourceId: string;
  sourceText: string;
  savedScopeRevision: number;
}> {
  const row = await loadOwnedJobRow(ownerId, jobId);

  if (row.scope_revision !== input.expectedScopeRevision) {
    throw new AppError("REVISION_CONFLICT", undefined, {
      currentScopeRevision: row.scope_revision,
    });
  }

  const state = parseState(jobId, row.state);

  const source = state.sources.find(
    (item) => item.id === input.sourceId,
  );

  if (!source || source.speaker !== "client") {
    throw new AppError("INVALID_STATE");
  }

  return {
    state,
    sourceId: source.id,
    sourceText: source.text,
    savedScopeRevision: row.scope_revision,
  };
}

function mapAnalysisError(
  error: unknown,
  sourceId: string,
  savedScopeRevision: number,
): never {
  if (
    error instanceof AppError &&
    error.code === "REVISION_CONFLICT"
  ) {
    throw new AppError("ANALYSIS_STALE", undefined, {
      savedSourceId: sourceId,
      currentScopeRevision:
        error.extras.currentScopeRevision,
      retryable: true,
    });
  }

  if (error instanceof AppError) {
    throw new AppError(error.code, error.message, {
      ...error.extras,
      savedSourceId: sourceId,
      currentScopeRevision: savedScopeRevision,
    });
  }

  throw new AppError("INTERNAL", undefined, {
    savedSourceId: sourceId,
    currentScopeRevision: savedScopeRevision,
  });
}

export async function compileJob(
  ownerId: string,
  jobId: string,
  input: CompileInput,
) {
  const saved = isTextRequest(input)
    ? await saveOriginalSource(ownerId, jobId, input)
    : await loadExistingSource(ownerId, jobId, input);

  let extraction;

  try {
    extraction = await extractCandidates(
      saved.sourceText,
      () => limitAi(ownerId),
    );
  } catch (error) {
    if (error instanceof AppError) {
      throw new AppError(error.code, error.message, {
        ...error.extras,
        savedSourceId: saved.sourceId,
        currentScopeRevision: saved.savedScopeRevision,
      });
    }

    if (error instanceof GeminiExtractionError) {
      throw new AppError("AI_UNAVAILABLE", undefined, {
        savedSourceId: saved.sourceId,
        currentScopeRevision: saved.savedScopeRevision,
        retryable: error.retryable,
      });
    }

    throw new AppError("AI_UNAVAILABLE", undefined, {
      savedSourceId: saved.sourceId,
      currentScopeRevision: saved.savedScopeRevision,
      retryable: true,
    });
  }

  try {
    const analysis = applyExtraction(
      saved.state,
      saved.sourceId,
      saved.sourceText,
      extraction,
    );

    const nextState = deriveAndValidate(
      jobId,
      analysis.state,
    );

    assertAppendOnlySources(saved.state, nextState);
    assertCompileValid(jobId, nextState);

    await rpcApplyScope({
      ownerId,
      jobId,
      expectedScopeRevision: saved.savedScopeRevision,
      nextState,
      eventType: "analysis_applied",
      summary: "AI analysis candidates applied",
      compiled: true,
    });
  } catch (error) {
    mapAnalysisError(
      error,
      saved.sourceId,
      saved.savedScopeRevision,
    );
  }

  return getJobDTO(ownerId, jobId);
}
