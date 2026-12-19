
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import fixture from "./bloom-salon.json";
import { JobDTO } from "../src/lib/contracts/schemas";
import { applyPatchCommand } from "../src/lib/backend/commands";

const ACTOR = "00000000-0000-4000-8000-000000000099";
const NOW = "2026-12-11T01:00:00.000Z";

function makeJob() {
  return structuredClone(JobDTO.parse(fixture.initial));
}

describe("BriefReady patch commands", () => {
  it("appends an owner-attested clarification without changing old sources", () => {
    const job = makeJob();
    const originalSources = structuredClone(job.state.sources);

    const result = applyPatchCommand(
      job,
      {
        action: "appendClarification",
        expectedScopeRevision: job.scopeRevision,
        text: "The client confirms the required delivery date.",
        speaker: "client",
        attest: true,
      },
      ACTOR,
      NOW,
    );

    expect(result.state.sources).toHaveLength(originalSources.length + 1);
    expect(result.state.sources.slice(0, originalSources.length)).toEqual(originalSources);
    expect(result.state.sources.at(-1)).toMatchObject({
      text: "The client confirms the required delivery date.",
      kind: "clarification",
      speaker: "client",
      reviewed: true,
      createdAt: NOW,
    });
    expect(result.scopeChanged).toBe(true);
    expect(result.eventType).toBe("source_added");
  });

  it("creates a proposed requirement as pending and unreviewed", () => {
    const job = makeJob();
    const source = job.state.sources[0];
    const quote = "book appointments online";
    const start = source.text.indexOf(quote);

    const result = applyPatchCommand(
      job,
      {
        action: "proposeRequirement",
        expectedScopeRevision: job.scopeRevision,
        title: "Online appointment reminders",
        description: "Send reminders before appointments.",
        category: "feature",
        featureKey: "booking",
        evidence: [
          {
            sourceId: source.id,
            quote,
            start,
            end: start + quote.length,
          },
        ],
      },
      ACTOR,
      NOW,
    );

    const added = result.state.requirements.find(
      (item) => item.title === "Online appointment reminders",
    );

    expect(added).toMatchObject({
      status: "unclear",
      reviewed: false,
      disposition: "undecided",
      evidenceAmbiguous: false,
      conflict: false,
      featureKey: "booking",
    });
    expect(result.scopeChanged).toBe(true);
  });

  it("rejects evidence that does not match the original source", () => {
    const job = makeJob();

    expect(() =>
      applyPatchCommand(
        job,
        {
          action: "proposeRequirement",
          expectedScopeRevision: job.scopeRevision,
          title: "Fake requirement",
          description: "This evidence is invented.",
          category: "feature",
          featureKey: null,
          evidence: [
            {
              sourceId: job.state.sources[0].id,
              quote: "invented evidence",
              start: 0,
              end: 17,
            },
          ],
        },
        ACTOR,
        NOW,
      ),
    ).toThrow();
  });

  it("reviews an existing requirement while preserving its identity", () => {
    const job = makeJob();
    const existing = job.state.requirements[0];

    const result = applyPatchCommand(
      job,
      {
        action: "reviewRequirement",
        expectedScopeRevision: job.scopeRevision,
        requirementId: existing.id,
        amendment: true,
        title: "Online appointment booking",
        description: "Customers can book salon appointments online.",
        status: "confirmed",
        disposition: "included",
        evidence: existing.evidence,
        featureKey: "booking",
        boundaryFlags: [],
        conflict: false,
      },
      ACTOR,
      NOW,
    );

    const updated = result.state.requirements.find(
      (item) => item.id === existing.id,
    );

    expect(updated?.id).toBe(existing.id);
    expect(updated?.title).toBe("Online appointment booking");
    expect(updated?.reviewed).toBe(true);
    expect(updated?.status).toBe("confirmed");
    expect(result.scopeChanged).toBe(true);
  });

  it("resolves an active text test using reviewed client evidence", () => {
    const job = makeJob();
    const test = job.state.tests.find(
      (item) => item.key === "generic.deliverables",
    )!;

    const result = applyPatchCommand(
      job,
      {
        action: "resolveTest",
        expectedScopeRevision: job.scopeRevision,
        testId: test.id,
        sourceId: job.state.sources[0].id,
        optionId: null,
        text: "book appointments online",
      },
      ACTOR,
      NOW,
    );

    const resolved = result.state.tests.find(
      (item) => item.id === test.id,
    );

    expect(resolved?.state).toBe("resolved");
    expect(resolved?.decision).toMatchObject({
      optionId: null,
      text: "book appointments online",
      sourceId: job.state.sources[0].id,
      recordedBy: ACTOR,
      decidedBy: "both",
      decidedAt: NOW,
    });
  });

  it("reopens a resolved test when no response has been accepted", () => {
    const job = makeJob();
    const test = job.state.tests.find(
      (item) => item.key === "generic.deliverables",
    )!;

    const resolved = applyPatchCommand(
      job,
      {
        action: "resolveTest",
        expectedScopeRevision: job.scopeRevision,
        testId: test.id,
        sourceId: job.state.sources[0].id,
        optionId: null,
        text: "book appointments online",
      },
      ACTOR,
      NOW,
    );

    const jobWithResolvedTest = {
      ...job,
      state: resolved.state,
    };

    const reopened = applyPatchCommand(
      jobWithResolvedTest,
      {
        action: "reopenTest",
        expectedScopeRevision: job.scopeRevision,
        testId: test.id,
      },
      ACTOR,
      NOW,
    );

    const updated = reopened.state.tests.find(
      (item) => item.id === test.id,
    );

    expect(updated?.state).toBe("unresolved");
    expect(updated?.decision).toBeNull();
  });

  it("rejects reopening after a response has been accepted", () => {
    const job = makeJob();
    const test = job.state.tests.find(
      (item) => item.key === "generic.deliverables",
    )!;

    const resolved = applyPatchCommand(
      job,
      {
        action: "resolveTest",
        expectedScopeRevision: job.scopeRevision,
        testId: test.id,
        sourceId: job.state.sources[0].id,
        optionId: null,
        text: "book appointments online",
      },
      ACTOR,
      NOW,
    );

    const acceptedJob = {
      ...job,
      state: resolved.state,
      responses: [
        {
          ...job.responses[0],
          reviewState: "accepted" as const,
        },
      ],
    };

    expect(() =>
      applyPatchCommand(
        acceptedJob,
        {
          action: "reopenTest",
          expectedScopeRevision: job.scopeRevision,
          testId: test.id,
        },
        ACTOR,
        NOW,
      ),
    ).toThrow();
  });

  it("edits presentation separately from scope", () => {
    const job = makeJob();

    const result = applyPatchCommand(
      job,
      {
        action: "editPresentation",
        expectedDocRevision: job.docRevision,
        title: "Bloom Salon",
        presentation: job.presentation,
      },
      ACTOR,
      NOW,
    );

    expect(result.title).toBe("Bloom Salon");
    expect(result.state).toEqual(job.state);
    expect(result.scopeChanged).toBe(false);
    expect(result.documentChanged).toBe(true);
    expect(result.eventType).toBe("document_updated");
  });

  it("rejects a stale scope revision", () => {
    const job = makeJob();

    expect(() =>
      applyPatchCommand(
        job,
        {
          action: "appendClarification",
          expectedScopeRevision: job.scopeRevision + 1,
          text: "Additional clarification.",
          speaker: "client",
          attest: true,
        },
        ACTOR,
        NOW,
      ),
    ).toThrow();
  });

  it("rejects a stale document revision", () => {
    const job = makeJob();

    expect(() =>
      applyPatchCommand(
        job,
        {
          action: "editPresentation",
          expectedDocRevision: job.docRevision + 1,
          presentation: job.presentation,
        },
        ACTOR,
        NOW,
      ),
    ).toThrow();
  });
});
