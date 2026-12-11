
import "server-only";

import { randomUUID } from "node:crypto";

import { matchEvidence } from "../compiler";
import { scanTerms } from "../contracts/templates";

import type { State, ExtractionResult } from "../contracts/schemas";

export type AnalysisResult = {
  state: State;
  addedRequirementIds: string[];
  addedUnsupportedIds: string[];
  skippedMissingCandidates: number;
  diagnostics: string[];
};

/**
 * Convert model extraction into safe, unreviewed application records.
 *
 * Gemini output is never trusted to confirm scope, assign IDs,
 * resolve ambiguity, or decide what is included.
 */
export function applyExtraction(
  state: State,
  sourceId: string,
  sourceText: string,
  extraction: ExtractionResult,
): AnalysisResult {
  const source = state.sources.find((item) => item.id === sourceId);

  if (!source) {
    throw new Error("Source does not exist in the current state.");
  }

  if (source.text !== sourceText) {
    throw new Error("Source text does not match the saved source.");
  }

  const requirements = [...state.requirements];
  const unsupported = [...state.unsupported];

  const addedRequirementIds: string[] = [];
  const addedUnsupportedIds: string[] = [];

  let skippedMissingCandidates = 0;

  for (const candidate of extraction.requirements) {
    if (candidate.proposedStatus === "missing") {
      skippedMissingCandidates++;
      continue;
    }

    const matches = candidate.quote
      ? matchEvidence(sourceText, candidate.quote)
      : [];

    const evidenceCandidates = matches.map((match) => ({
      sourceId,
      quote: sourceText.slice(match.start, match.end),
      start: match.start,
      end: match.end,
      mode: match.mode,
    }));

    const evidenceAmbiguous = matches.length > 1;

    const evidence =
      matches.length === 1
        ? [
            {
              sourceId,
              quote: sourceText.slice(
                matches[0].start,
                matches[0].end,
              ),
              start: matches[0].start,
              end: matches[0].end,
            },
          ]
        : [];

    const scannedTerms = scanTerms(
      `${candidate.title}\n${candidate.description}`,
    );

    const vagueTerms = [
      ...new Set([
        ...candidate.vagueTerms,
        ...scannedTerms.vagueTerms,
      ]),
    ];

    const boundaryFlags = [...new Set(candidate.boundaryFlags)];

    // Only pending, unreviewed candidates can be deduplicated.
    // Reviewed requirements are never treated as disposable candidates.
    // Candidates without evidence spans are not deduplicated because
    // their source provenance cannot be established from the schema.
    const duplicate = evidenceCandidates.length > 0 &&
      requirements.some((existing) => {
        if (
          existing.reviewed ||
          existing.status !== "unclear" ||
          existing.disposition !== "undecided"
        ) {
          return false;
        }

        if (
          existing.title !== candidate.title ||
          existing.description !== candidate.description ||
          existing.category !== candidate.category ||
          existing.featureKey !== candidate.featureKey ||
          existing.conflict !== candidate.conflict ||
          JSON.stringify([...existing.vagueTerms].sort()) !==
            JSON.stringify([...vagueTerms].sort()) ||
          JSON.stringify([...existing.boundaryFlags].sort()) !==
            JSON.stringify([...boundaryFlags].sort())
        ) {
          return false;
        }

        const existingSpans = existing.evidenceCandidates
          .filter((item) => item.sourceId === sourceId)
          .map((item) => `${item.start}:${item.end}`)
          .sort();

        const newSpans = evidenceCandidates
          .map((item) => `${item.start}:${item.end}`)
          .sort();

        return (
          existingSpans.length === newSpans.length &&
          existingSpans.length > 0 &&
          existingSpans.every(
            (span, index) => span === newSpans[index],
          )
        );
      });

    if (duplicate) {
      continue;
    }

    const requirementId = randomUUID();

    requirements.push({
      id: requirementId,
      title: candidate.title,
      description: candidate.description,
      category: candidate.category,
      status: "unclear",
      reviewed: false,
      disposition: "undecided",
      evidence,
      evidenceCandidates,
      evidenceAmbiguous,
      conflict: candidate.conflict,
      featureKey: candidate.featureKey,
      vagueTerms,
      boundaryFlags,
    });

    addedRequirementIds.push(requirementId);
  }

  for (const suggestion of extraction.suggestions) {
    const unsupportedId = randomUUID();

    unsupported.push({
      id: unsupportedId,
      description: suggestion.description,
      reason: suggestion.reason,
    });

    addedUnsupportedIds.push(unsupportedId);
  }

  return {
    state: {
      ...state,
      requirements,
      unsupported,
    },
    addedRequirementIds,
    addedUnsupportedIds,
    skippedMissingCandidates,
    diagnostics: [...extraction.diagnostics],
  };
}
