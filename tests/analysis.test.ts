
import { describe, it, expect, vi } from "vitest";

vi.mock("server-only", () => ({}));

import fixture from "./bloom-salon.json";
import {
  Extraction,
  JobDTO,
} from "../src/lib/contracts/schemas";
import { applyExtraction } from "../src/lib/backend/analysis";

// Parse the fixture through the canonical schema so TypeScript
// preserves literal types such as version: 1.
const initialState = JobDTO.parse(fixture.initial).state;

const sourceId = initialState.sources[0].id;
const sourceText = initialState.sources[0].text;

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
  suggestions: { description: string; reason: string }[] = [],
) {
  return Extraction.parse({
    requirements,
    suggestions,
    diagnostics: [],
  });
}

describe("BriefReady candidate analysis", () => {
  it("creates candidates as unreviewed and undecided, never auto-confirmed", () => {
    const result = applyExtraction(
      structuredClone(initialState),
      sourceId,
      sourceText,
      makeExtraction([makeCandidate()]),
    );

    expect(result.addedRequirementIds).toHaveLength(1);

    const requirement = result.state.requirements.at(-1)!;

    expect(requirement.status).toBe("unclear");
    expect(requirement.reviewed).toBe(false);
    expect(requirement.disposition).toBe("undecided");
    expect(requirement.evidenceAmbiguous).toBe(false);
  });

  it("stores an exact evidence match with original source offsets", () => {
    const result = applyExtraction(
      structuredClone(initialState),
      sourceId,
      sourceText,
      makeExtraction([makeCandidate()]),
    );

    const requirement = result.state.requirements.at(-1)!;
    const evidence = requirement.evidence[0];

    expect(evidence).toBeDefined();
    expect(evidence.quote).toBe("book appointments online");
    expect(sourceText.slice(evidence.start, evidence.end)).toBe(
      evidence.quote,
    );
    expect(requirement.evidenceCandidates).toHaveLength(1);
    expect(requirement.evidenceCandidates[0].mode).toBe("exact");
  });

  it("keeps repeated evidence ambiguous instead of selecting an occurrence", () => {
    const repeatedText =
      "Customers can book appointments online. Customers can book appointments online.";

    const state = structuredClone(initialState);
    state.sources[0].text = repeatedText;

    const result = applyExtraction(
      state,
      sourceId,
      repeatedText,
      makeExtraction([makeCandidate()]),
    );

    const requirement = result.state.requirements.at(-1)!;

    expect(requirement.evidenceAmbiguous).toBe(true);
    expect(requirement.evidence).toHaveLength(0);
    expect(requirement.evidenceCandidates).toHaveLength(2);
  });

  it("does not manufacture evidence when the quote is absent", () => {
    const result = applyExtraction(
      structuredClone(initialState),
      sourceId,
      sourceText,
      makeExtraction([
        makeCandidate({
          quote: null,
          quoteContext: null,
        }),
      ]),
    );

    const requirement = result.state.requirements.at(-1)!;

    expect(requirement.evidence).toHaveLength(0);
    expect(requirement.evidenceCandidates).toHaveLength(0);
    expect(requirement.evidenceAmbiguous).toBe(false);
    expect(requirement.reviewed).toBe(false);
  });

  it("skips candidates proposed as missing", () => {
    const result = applyExtraction(
      structuredClone(initialState),
      sourceId,
      sourceText,
      makeExtraction([
        makeCandidate({
          proposedStatus: "missing",
          quote: null,
        }),
      ]),
    );

    expect(result.addedRequirementIds).toHaveLength(0);
    expect(result.skippedMissingCandidates).toBe(1);
  });

  it("stores suggestions separately as unsupported items", () => {
    const result = applyExtraction(
      structuredClone(initialState),
      sourceId,
      sourceText,
      makeExtraction(
        [],
        [
          {
            description: "Automatic social media posting",
            reason: "Not requested in the source.",
          },
        ],
      ),
    );

    expect(result.addedRequirementIds).toHaveLength(0);
    expect(result.addedUnsupportedIds).toHaveLength(1);
    expect(result.state.unsupported.at(-1)).toMatchObject({
      description: "Automatic social media posting",
      reason: "Not requested in the source.",
    });
  });

  it("deduplicates the same pending candidate from the same source", () => {
    const originalState = structuredClone(initialState);
    const extraction = makeExtraction([makeCandidate()]);

    const first = applyExtraction(
      originalState,
      sourceId,
      sourceText,
      extraction,
    );

    const second = applyExtraction(
      first.state,
      sourceId,
      sourceText,
      extraction,
    );

    expect(first.addedRequirementIds).toHaveLength(1);
    expect(second.addedRequirementIds).toHaveLength(0);
    expect(second.state.requirements).toHaveLength(
      first.state.requirements.length,
    );
  });

  it("rejects a source text that differs from the saved source", () => {
    expect(() =>
      applyExtraction(
        structuredClone(initialState),
        sourceId,
        "This is not the saved source.",
        makeExtraction([makeCandidate()]),
      ),
    ).toThrow("Source text does not match the saved source.");
  });

  it("rejects an unknown source ID", () => {
    expect(() =>
      applyExtraction(
        structuredClone(initialState),
        "00000000-0000-4000-8000-000000000099",
        sourceText,
        makeExtraction([makeCandidate()]),
      ),
    ).toThrow("Source does not exist in the current state.");
  });

  it("does not deduplicate against a previously reviewed requirement", () => {
    const state = structuredClone(initialState);

    // Give the existing reviewed requirement the same evidence span.
    state.requirements[0].evidenceCandidates = [
      {
        sourceId,
        quote: "book appointments online",
        start: 70,
        end: 94,
        mode: "exact",
      },
    ];

    const previousCount = state.requirements.length;

    const result = applyExtraction(
      state,
      sourceId,
      sourceText,
      makeExtraction([makeCandidate()]),
    );

    expect(result.addedRequirementIds).toHaveLength(1);
    expect(result.state.requirements).toHaveLength(previousCount + 1);
    expect(result.state.requirements[0].reviewed).toBe(true);
  });
});
