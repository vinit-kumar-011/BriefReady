
"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import {
  LayoutDashboard,
  FileText,
  ScanSearch,
  MessageSquare,
  ScrollText,
  RefreshCw,
} from "lucide-react";

import { useProject } from "@/hooks/useProject";
import { VerdictBadge } from "@/components/dashboard/VerdictBadge";
import { formatAbsolute, shortId } from "@/lib/dashboard/format";
import { LOGIN_PATH } from "@/lib/dashboard/routes";
import { responseCounts } from "@/lib/brief/stage4-guards";

import { ProjectOverview, card } from "./ProjectOverview";
import { SourcesTab } from "./SourcesTab";
import { CompilerTab } from "./CompilerTab";
import { BriefTab } from "./brief/BriefTab";
import { QuestionsTab } from "./questions/QuestionsTab";

const DASH = "\u2014";

const TABS = [
  { key: "overview", label: "Overview", icon: LayoutDashboard },
  { key: "sources", label: "Sources", icon: FileText },
  { key: "compile", label: "Compile", icon: ScanSearch },
  { key: "questions", label: "Questions", icon: MessageSquare },
  { key: "brief", label: "Brief", icon: ScrollText },
];

export function ProjectWorkspace() {
  const { id } = useParams<{ id: string }>();
  const project = useProject(id);

  const {
    phase,
    job,
    message,
    retry,
    stale,
    loadedAt,
    busy,
    wait,
  } = project;

  const params = useSearchParams();
  const tab = params.get("tab");
  const focus = params.get("focus");

  const active = TABS.find((t) => t.key === tab) ?? TABS[0];

  const base = `/jobs/${encodeURIComponent(id)}`;
  const hasJob = !!job;

  // Focus deep links to requirements, tests and sources.
  useEffect(() => {
    if (!focus || !hasJob) return;

    const timer = window.setTimeout(() => {
      document
        .querySelectorAll("[data-focus-hit]")
        .forEach((n) => n.removeAttribute("data-focus-hit"));

      const el =
        Array.from(
          document.querySelectorAll<HTMLElement>("[data-focus-id]"),
        ).find(
          (n) =>
            n.dataset.focusId === focus &&
            n.offsetParent !== null,
        ) ?? document.getElementById(focus);

      if (!el) return;

      el.setAttribute("data-focus-hit", "true");

      if (!el.hasAttribute("tabindex")) {
        el.setAttribute("tabindex", "-1");
      }

      const calm = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;

      el.scrollIntoView({
        block: "center",
        behavior: calm ? "auto" : "smooth",
      });

      el.focus({ preventScroll: true });
    }, 60);

    return () => window.clearTimeout(timer);
  }, [focus, active.key, hasJob]);

  const back = (
    <Link
      href="/dashboard#projects"
      className="inline-flex min-h-11 items-center text-sm font-semibold text-primary hover:underline"
    >
      Back to projects
    </Link>
  );

  if (phase === "unauthorized" || phase === "missing") {
    return (
      <div className={card}>
        <h1 className="font-display text-2xl text-primary-dark">
          {phase === "missing"
            ? "Project not found"
            : "You cannot access this project"}
        </h1>

        <p className="my-2 text-sm text-ink-muted">
          {phase === "missing"
            ? "Check the link or choose a project from the dashboard."
            : "Sign in with the account that owns it."}
        </p>

        {phase === "unauthorized" && (
          <Link
            href={LOGIN_PATH}
            className="mr-4 text-sm font-semibold text-primary underline"
          >
            Sign in
          </Link>
        )}

        {back}
      </div>
    );
  }

  const waiting = job
    ? responseCounts(job).actionable > 0
    : false;

  // Find the first requirement that still needs review.
  const firstUnreviewedRequirement = job?.state.requirements.find(
    (requirement) => !requirement.reviewed,
  );

  const reviewTarget =
    firstUnreviewedRequirement ??
    job?.state.requirements[0];

  // Navigate to the actual requirement in the Compile ledger.
  const primaryHref = !job
    ? base
    : waiting
      ? `${base}?tab=questions`
      : job.state.sources.length
        ? `${base}?tab=compile${
            reviewTarget
              ? `&focus=${encodeURIComponent(reviewTarget.id)}`
              : ""
          }`
        : `${base}?tab=sources`;

  const primaryLabel = waiting
    ? "Review response"
    : job?.state.sources.length
      ? "Review scope"
      : "Add requirements";

  const notes = [
    message,
    phase === "unavailable" && !message
      ? "Project data is unavailable. Nothing has been invented in its place."
      : "",
    stale
      ? `Showing a stale snapshot${
          loadedAt ? ` loaded ${formatAbsolute(loadedAt)}` : ""
        }. Changes are disabled until a refresh succeeds.`
      : "",
    wait > 0
      ? `Rate limit reached. Reading and writing resume in ${wait}s.`
      : "",
  ].filter(Boolean);

  return (
    <div className="min-w-0 space-y-5">
      <nav
        aria-label="Breadcrumb"
        className="break-words text-sm text-ink-muted"
      >
        <Link href="/dashboard">Dashboard</Link>
        {" / "}
        <Link href="/dashboard#projects">Projects</Link>
        {" / "}
        <span aria-current="page">
          {job?.title ?? DASH}
        </span>
      </nav>

      {notes.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-800"
        >
          {notes.join(" ")}
        </div>
      )}

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="break-words font-display text-3xl text-primary-dark sm:text-4xl">
            {job?.title ?? DASH}
          </h1>

          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
            <span>ID {job ? shortId(job.id) : DASH}</span>

            {job?.compiledAt ? (
              <VerdictBadge verdict={job.compile.verdict} />
            ) : (
              <span>
                {job ? "Not compiled yet" : `Verdict ${DASH}`}
              </span>
            )}

            <span>
              Updated {job ? formatAbsolute(job.updatedAt) : DASH}
            </span>

            <span>
              Scope revision {job ? job.scopeRevision : DASH}
            </span>

            <span
              className={
                waiting
                  ? "font-semibold text-primary-dark"
                  : ""
              }
            >
              {!job
                ? `Client response ${DASH}`
                : waiting
                  ? "Client response to review"
                  : "No response to review"}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={retry}
            disabled={busy || wait > 0}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm font-semibold text-primary-dark disabled:opacity-50"
          >
            <RefreshCw aria-hidden className="h-4 w-4" />
            {wait > 0 ? `Refresh in ${wait}s` : "Refresh"}
          </button>

          {job && active.key !== "brief" && (
            <Link
              href={`${base}?tab=brief`}
              className="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface px-3 text-sm font-semibold text-primary-dark hover:bg-lavenderSoft/40"
            >
              Open brief
            </Link>
          )}

          {job && (
            <Link
              href={primaryHref}
              scroll={false}
              className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-dark"
            >
              {primaryLabel}
            </Link>
          )}
        </div>
      </header>

      <nav
        aria-label="Workspace"
        className="flex overflow-x-auto border-b border-line"
      >
        {TABS.map(({ key, label, icon: Icon }) => (
          <Link
            key={key}
            href={`${base}?tab=${key}`}
            scroll={false}
            aria-current={
              key === active.key ? "page" : undefined
            }
            className={`flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-4 text-sm font-semibold transition-colors ${
              key === active.key
                ? "border-primary text-primary-dark"
                : "border-transparent text-ink-muted hover:text-primary"
            }`}
          >
            <Icon aria-hidden className="h-4 w-4" />
            {label}
          </Link>
        ))}
      </nav>

      {/* Keep tabs mounted so pending drafts survive tab switches. */}

      <div hidden={active.key !== "sources"}>
        <SourcesTab
          key={id}
          project={project}
          base={base}
          focus={active.key === "sources" ? focus : null}
        />
      </div>

      <div hidden={active.key !== "questions"}>
        <QuestionsTab
          key={id}
          project={project}
          base={base}
        />
      </div>

      <div hidden={active.key !== "brief"}>
        <BriefTab
          key={id}
          project={project}
          base={base}
          active={active.key === "brief"}
        />
      </div>

      {active.key === "compile" ? (
        <CompilerTab
          key={id}
          project={project}
          base={base}
        />
      ) : active.key === "overview" ? (
        <ProjectOverview
          job={job}
          loading={phase === "loading"}
          base={base}
        />
      ) : null}
    </div>
  );
}
