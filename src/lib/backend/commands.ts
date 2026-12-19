
import "server-only";

import { randomUUID } from "node:crypto";

import type { Job, Patch, State } from "../contracts/schemas";
import { Compile, PatchJob } from "../contracts/schemas";
import { LIMITS } from "../contracts/protocol";
import { materialRequirementChanges } from "../brief/amendments";
import { referenceCompiler } from "../contracts/reference-compiler";
import {
  deriveTests,
  scanTerms,
  TEMPLATES,
} from "../contracts/templates";
import {
  assertAppendOnlySources,
  assertState,
} from "../contracts/invariants";

type Source = State["sources"][number];
type Requirement = State["requirements"][number];
type Evidence = Requirement["evidence"][number];

export type CommandResult = {
  state: State;
  title: string;
  presentation: Job["presentation"];
  scopeChanged: boolean;
  documentChanged: boolean;
  eventType: "source_added" | "scope_updated" | "document_updated";
};

function fail(message: string): never {
  throw new Error(message);
}

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function validateEvidence(
  state: State,
  evidence: Evidence[],
): void {
  const sources = new Map(state.sources.map((source) => [source.id, source]));

  for (const item of evidence) {
    const source = sources.get(item.sourceId);

    if (!source) fail("Evidence source not found.");
    if (!source.reviewed) fail("Evidence source has not been reviewed.");
    if (
      item.start < 0 ||
      item.end <= item.start ||
      item.end > source.text.length ||
      source.text.slice(item.start, item.end) !== item.quote
    ) {
      fail("Evidence does not match its original source.");
    }
  }
}

function getSource(state: State, sourceId: string): Source {
  const source = state.sources.find((item) => item.id === sourceId);
  if (!source) fail("Source not found.");
  if (!source.reviewed) fail("Source has not been reviewed.");
  return source;
}

function expectedSpeaker(owner: "client" | "freelancer" | "both") {
  return owner === "freelancer" ? "freelancer" : "client";
}

function checkScopeRevision(job: Job, command: Patch): void {
  if (
    command.action !== "editPresentation" &&
    command.expectedScopeRevision !== job.scopeRevision
  ) {
    fail("Scope revision conflict. Reload the job before retrying.");
  }
}

function result(
  job: Job,
  state: State,
  title: string,
  presentation: Job["presentation"],
  scopeChanged: boolean,
  documentChanged: boolean,
  eventType: CommandResult["eventType"],
): CommandResult {
  return {
    state,
    title,
    presentation,
    scopeChanged,
    documentChanged,
    eventType,
  };
}

function finishScopeChange(
  job: Job,
  before: State,
  next: State,
  title = job.title,
  presentation = job.presentation,
): CommandResult {
  const derived = deriveTests(job.id, next);

  assertState(job.id, derived);
  assertAppendOnlySources(before, derived);
  Compile.parse(referenceCompiler.compile(job.id, derived));

  const changed = !same(before, derived);

  return result(
    job,
    derived,
    title,
    presentation,
    changed,
    false,
    before.sources.length < derived.sources.length
      ? "source_added"
      : "scope_updated",
  );
}

export function applyPatchCommand(
  job: Job,
  input: Patch,
  actorId: string,
  now = new Date().toISOString(),
): CommandResult {
  const command = PatchJob.parse(input);

  checkScopeRevision(job, command);

  if (command.action === "editPresentation") {
    if (command.expectedDocRevision !== job.docRevision) {
      fail("Document revision conflict. Reload the job before retrying.");
    }

    const nextTitle = command.title ?? job.title;

    if (nextTitle.length > LIMITS.title) {
      fail("Title exceeds the permitted length.");
    }

    return result(
      job,
      job.state,
      nextTitle,
      command.presentation,
      false,
      true,
      "document_updated",
    );
  }

  const before = job.state;
  let next: State = before;

  switch (command.action) {
    case "appendClarification": {
      if (command.attest !== true) {
        fail("Clarification requires explicit owner attestation.");
      }

      if (command.text.length > LIMITS.source) {
        fail("Clarification exceeds the source length limit.");
      }

      const source: Source = {
        id: randomUUID(),
        text: command.text,
        kind: "clarification",
        speaker: command.speaker,
        reviewed: true,
        createdAt: now,
      };

      next = {
        ...before,
        sources: [...before.sources, source],
      };
      break;
    }

    case "proposeRequirement": {
      validateEvidence(before, command.evidence);

      const terms = scanTerms(
        `${command.title}\n${command.description}`,
      );

      const requirement: Requirement = {
        id: randomUUID(),
        title: command.title,
        description: command.description,
        category: command.category,
        status: "unclear",
        reviewed: false,
        evidence: command.evidence,
        evidenceCandidates: [],
        evidenceAmbiguous: false,
        conflict: false,
        featureKey: command.featureKey,
        disposition: "undecided",
        vagueTerms: [...terms.vagueTerms],
        boundaryFlags: [],
      };

      next = {
        ...before,
        requirements: [...before.requirements, requirement],
      };
      break;
    }

    case "reviewRequirement": {
      const existing = before.requirements.find(
        (item) => item.id === command.requirementId,
      );

      if (!existing) fail("Requirement not found.");

      validateEvidence(before, command.evidence);

      const proposedMaterial = {
        title: command.title ?? existing.title,
        description: command.description ?? existing.description,
        category: command.category ?? existing.category,
        featureKey: command.featureKey,
        boundaryFlags: [...new Set(command.boundaryFlags)],
        conflict: command.conflict,
      };
      const materialChanges = materialRequirementChanges(existing, proposedMaterial);
      if (existing.reviewed && materialChanges.length > 0 && command.amendment !== true) {
        fail("A previously reviewed requirement needs explicit amendment authorization for material changes.");
      }
      if (command.amendment === true && (!existing.reviewed || materialChanges.length === 0)) {
        fail("Explicit amendment authorization requires a material change to a reviewed requirement.");
      }

      let evidenceAmbiguous = existing.evidenceAmbiguous;

      if (existing.evidenceAmbiguous) {
        if (command.evidence.length === 1) {
          const selected = command.evidence[0];

          const candidateSelected = existing.evidenceCandidates.some(
            (candidate) =>
              candidate.sourceId === selected.sourceId &&
              candidate.start === selected.start &&
              candidate.end === selected.end &&
              candidate.quote === selected.quote,
          );

          if (!candidateSelected) {
            fail("Selected evidence must match an existing candidate.");
          }

          evidenceAmbiguous = false;
        } else if (command.evidence.length > 1) {
          fail("Select one evidence occurrence to resolve ambiguity.");
        }
      }

      if (command.status === "confirmed") {
        if (evidenceAmbiguous) {
          fail("Ambiguous evidence must be resolved before confirmation.");
        }

        const sources = new Map(
          before.sources.map((source) => [source.id, source]),
        );

        const hasClientEvidence = command.evidence.some((item) => {
          const source = sources.get(item.sourceId);
          return source?.reviewed && source.speaker === "client";
        });

        if (!hasClientEvidence) {
          fail("Confirmation requires reviewed client-attributed evidence.");
        }
      }

      if (
        command.disposition === "included" &&
        command.status !== "confirmed"
      ) {
        fail("Only a confirmed requirement can be included.");
      }

      const proposedTitle = command.title ?? existing.title;
      const proposedDescription = command.description ?? existing.description;
      const title = proposedTitle.trim() === existing.title.trim() ? existing.title : proposedTitle;
      const description = proposedDescription.trim() === existing.description.trim() ? existing.description : proposedDescription;
      const terms = scanTerms(`${title}\n${description}`);

      const updated: Requirement = {
        ...existing,
        title,
        description,
        category: proposedMaterial.category,
        status: command.status,
        reviewed: true,
        evidence: command.evidence,
        evidenceAmbiguous,
        disposition: command.disposition,
        featureKey: command.featureKey,
        boundaryFlags: [...new Set(command.boundaryFlags)],
        conflict: command.conflict,
        vagueTerms: [...terms.vagueTerms],
      };

      next = {
        ...before,
        requirements: before.requirements.map((item) =>
          item.id === existing.id ? updated : item,
        ),
      };
      break;
    }

    case "resolveTest": {
      const test = before.tests.find(
        (item) => item.id === command.testId,
      );

      if (!test) fail("Test not found.");
      if (!test.active) fail("Inactive tests cannot be resolved.");
      if (test.state !== "unresolved") {
        fail("Only unresolved tests can be resolved.");
      }

      const template = TEMPLATES[test.key];
      const source = getSource(before, command.sourceId);

      if (source.speaker !== expectedSpeaker(test.owner)) {
        fail("Decision source attribution does not match test ownership.");
      }

      if (!source.text.includes(command.text)) {
        fail("Decision text must appear exactly in the reviewed source.");
      }

      if (/^not sure$/i.test(command.text.trim())) {
        fail("An uncertain answer cannot resolve a test.");
      }

      if (template.kind === "text") {
        if (command.optionId !== null) {
          fail("Text questions cannot use a choice option.");
        }
      } else {
        if (command.optionId === null) {
          fail("Choice questions require a valid option.");
        }

        const option = template.options.find(
          (item) => item.id === command.optionId,
        );

        if (!option || option.semantics !== "value") {
          fail("Unknown or custom options cannot resolve a test automatically.");
        }
      }

      const updatedTest = {
        ...test,
        state: "resolved" as const,
        decision: {
          optionId: command.optionId,
          text: command.text,
          sourceId: source.id,
          recordedBy: actorId,
          decidedBy: test.owner,
          decidedAt: now,
        },
      };

      next = {
        ...before,
        tests: before.tests.map((item) =>
          item.id === test.id ? updatedTest : item,
        ),
      };
      break;
    }

    case "reopenTest": {
      const test = before.tests.find(
        (item) => item.id === command.testId,
      );

      if (!test) fail("Test not found.");
      if (!test.active) fail("Inactive tests cannot be reopened.");
      if (test.state !== "resolved") {
        fail("Only resolved tests can be reopened.");
      }

      const acceptedResponseExists = job.responses.some(
        (response) => response.reviewState === "accepted",
      );

      if (acceptedResponseExists) {
        fail("Tests cannot be reopened after a response has been accepted.");
      }

      next = {
        ...before,
        tests: before.tests.map((item) =>
          item.id === test.id
            ? { ...item, state: "unresolved" as const, decision: null }
            : item,
        ),
      };
      break;
    }
  }

  return finishScopeChange(job, before, next);
}
