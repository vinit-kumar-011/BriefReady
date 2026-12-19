"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import {
  Activity, ArrowLeft, ArrowRight, CheckCircle2, FileText, FolderKanban,
  LayoutDashboard, MessageSquare, ShieldAlert,
} from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import "./product-view-deck.css";

const PROJECT = "Bloom Salon website";
const SOURCE = "I need a website where customers can view our services and book appointments online. Customers should be able to choose their preferred stylist.";
const panel = "min-w-0 rounded-xl border border-line bg-surface p-3";
const label = "text-[10px] font-semibold uppercase tracking-wider text-ink-muted";

function Tag({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "warning" | "success" }) {
  return <span className={`inline-flex max-w-full items-center rounded-full px-2 py-1 text-[10px] font-medium ${tone === "warning" ? "bg-verdict-warning/10 text-verdict-warning" : tone === "success" ? "bg-verdict-compiled/10 text-verdict-compiled" : "bg-lavenderSoft text-primary-dark"}`}>{children}</span>;
}

function SampleHeader({ tab }: { tab: string }) {
  return <div className="mb-3">
    <p className="text-[10px] text-ink-muted">Dashboard / Projects / {PROJECT}</p>
    <div className="mt-2 flex flex-wrap items-center justify-between gap-1">
      <p className="font-serif text-lg leading-tight text-primary-dark">{PROJECT}</p>
      <Tag tone="warning">Scope under review</Tag>
    </div>
    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 border-b border-line text-[10px]">
      {["Overview", "Sources", "Compile", "Questions", "Brief"].map(t => <span key={t} className={`border-b-2 pb-2 ${t === tab ? "border-primary font-semibold text-primary-dark" : "border-transparent text-ink-muted"}`}>{t}</span>)}
    </div>
  </div>;
}

function DashboardView() {
  const stats = [
    { title: "Total projects", value: 3, Icon: FolderKanban, tone: "text-primary" },
    { title: "Needs review", value: 1, Icon: ShieldAlert, tone: "text-verdict-failed" },
    { title: "Client responses", value: 1, Icon: MessageSquare, tone: "text-primary" },
    { title: "Compiled", value: 1, Icon: CheckCircle2, tone: "text-verdict-compiled" },
  ];
  return <div className="space-y-3">
    <div><p className={label}>Freelancer workspace</p><p className="mt-1 font-serif text-xl leading-tight text-primary-dark sm:text-2xl">Scope <em className="text-primary">readiness</em> at a glance.</p></div>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {stats.map(({title, value, Icon, tone}) => <div key={title} className={panel}><Icon aria-hidden="true" className={`size-4 ${tone}`}/><p className="mt-2 font-serif text-xl text-primary-dark">{value}</p><p className="mt-1 text-[10px] font-semibold leading-tight text-ink">{title}</p></div>)}
    </div>
    <div className={panel}>
      <p className="font-serif text-sm text-primary-dark">Your projects</p>
      {[[PROJECT, "Needs review", "warning"], ["Studio portfolio", "Compiled", "success"], ["Retail storefront", "Response received", "neutral"]].map(([name, status, tone]) => <div key={name} className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2"><span className="flex min-w-0 items-center gap-2 text-xs text-ink"><FileText className="size-3.5 shrink-0 text-primary" aria-hidden="true"/>{name}</span><Tag tone={tone as "warning" | "success" | "neutral"}>{status}</Tag></div>)}
    </div>
  </div>;
}

function SourcesView() {
  return <div><SampleHeader tab="Sources"/><div className="grid gap-2 sm:grid-cols-[1fr_2fr]">
    <div className={panel}><p className="font-serif text-sm text-primary-dark">Source library (1)</p><div className="mt-3 rounded-lg border border-primary/50 bg-lavenderSoft/40 p-2"><p className="text-xs font-semibold text-ink">Original Request</p><p className="mt-1 text-[10px] text-ink-muted">Speaker: client, reviewed</p></div></div>
    <div className={panel}><p className="font-serif text-sm text-primary-dark">Original text</p><p className="mt-3 rounded-lg bg-bg p-3 text-xs leading-relaxed text-ink">{SOURCE}</p><p className="mt-3 flex items-center gap-1.5 text-[10px] font-medium text-primary"><CheckCircle2 aria-hidden="true" className="size-3.5"/> Source preserved for analysis</p></div>
  </div></div>;
}

function CompilerView() {
  return <div><SampleHeader tab="Compile"/><div className={`${panel} mb-2 bg-gradient-soft`}><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-serif text-sm text-primary-dark">Scope readiness gate</p><Tag tone="warning">Failed · unresolved scope</Tag></div><p className="mt-1 text-[10px] text-ink-muted">Blocking decisions still need confirmation.</p></div>
    <div className="grid gap-2 sm:grid-cols-[2fr_3fr]"><div className={panel}><p className="font-serif text-sm text-primary-dark">Source evidence</p><p className="mt-2 rounded-lg bg-bg p-2 text-xs leading-relaxed text-ink">I need a website where customers can view our services and <mark className="rounded bg-lavenderSoft px-0.5 text-primary-dark">book appointments online</mark>.</p></div>
    <div className={panel}><p className="font-serif text-sm text-primary-dark">Requirement ledger</p><div className="mt-2 rounded-lg border border-line p-2"><p className="text-xs font-semibold text-ink">Appointment booking</p><p className="mt-1 text-[10px] text-ink-muted">Evidence matched · human review required</p></div><p className="mt-3 text-[10px] font-semibold text-verdict-warning">Unresolved requirement test</p><p className="mt-1 text-xs text-ink">How should appointments be confirmed?</p></div></div>
  </div>;
}

function QuestionsView() {
  return <div><SampleHeader tab="Questions"/><p className="font-serif text-xl text-primary-dark">Ask what matters.</p><p className="mb-3 mt-1 text-[10px] text-ink-muted">Clarify business decisions before committing to a scope.</p>
    <div className="grid gap-2 sm:grid-cols-2"><div className={panel}><p className="font-serif text-sm text-primary-dark">Clarification questions</p>{["How should appointments be confirmed?", "When should customers pay?"].map(q => <div key={q} className="mt-2 rounded-lg border border-line p-2"><p className="text-xs text-ink">{q}</p><p className="mt-1 text-[10px] text-verdict-warning">Client decision · blocking</p></div>)}</div>
    <div className={panel}><p className="font-serif text-sm text-primary-dark">Questionnaire preparation</p><Tag>2 selected questions</Tag><p className="mt-3 text-xs leading-relaxed text-ink-muted">A unique link lets the client answer without an account. Responses return to the project for review.</p><p className="mt-3 text-[10px] font-semibold text-primary">No login required for clients</p></div></div>
  </div>;
}

function QuestionnaireView() {
  return <div className="mx-auto max-w-sm"><p className={label}>Client clarification</p><p className="mt-1 font-serif text-xl text-primary-dark">A little clarity goes a long way.</p><p className="mb-3 mt-1 text-xs text-ink-muted">{PROJECT}</p>
    <div className={panel}><p className="text-xs font-semibold text-ink">1. How should appointments be confirmed?</p>
      {["Automatically", "Staff approval", "Not sure"].map((option, i) => <div key={option} className={`mt-2 flex items-center gap-2 rounded-lg border p-2 text-xs text-ink ${i === 0 ? "border-primary bg-lavenderSoft/60" : "border-line"}`}><span aria-hidden="true" className={`grid size-3.5 shrink-0 place-items-center rounded-full border ${i === 0 ? "border-primary" : "border-line"}`}>{i === 0 && <span className="size-2 rounded-full bg-primary"/>}</span>{option}</div>)}
      <p className="mt-3 text-[10px] text-ink-muted">Illustrative answer selection. No submission is made from this preview.</p>
    </div></div>;
}

function BriefView() {
  return <div><SampleHeader tab="Brief"/><div className={`${panel} mx-auto max-w-lg`}>
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-serif text-lg text-primary-dark">Structured project brief</p><Tag tone="warning">Working draft</Tag></div>
    <p className="mt-2 text-[10px] text-ink-muted">{PROJECT} · Reviewed scope</p>
    <div className="mt-3 border-t border-line pt-3"><p className="font-serif text-sm text-primary-dark">Confirmed scope</p><p className="mt-1 flex items-start gap-1.5 text-xs text-ink"><CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-verdict-compiled" aria-hidden="true"/> Display salon services and allow online appointment requests.</p></div>
    <div className="mt-3 border-t border-line pt-3"><p className="font-serif text-sm text-primary-dark">To be confirmed</p><p className="mt-1 text-xs text-ink">Payment timing and cancellation rules.</p></div>
    <p className="mt-3 text-[10px] text-ink-muted">Copy · Markdown · Text · Print / Save as PDF</p>
  </div></div>;
}

const views = [
  { name: "Dashboard", description: "Track projects, review priorities and incoming client responses.", View: DashboardView },
  { name: "Source library", description: "Keep the original client request and trace requirements to its evidence.", View: SourcesView },
  { name: "Scope Compiler", description: "Inspect evidence, unresolved decisions and deterministic scope checks.", View: CompilerView },
  { name: "Clarification", description: "Prepare focused questions based on unresolved business decisions.", View: QuestionsView },
  { name: "Client questionnaire", description: "Share a mobile-friendly form that does not require client registration.", View: QuestionnaireView },
  { name: "Project brief", description: "Review confirmed scope and outstanding decisions in a structured brief.", View: BriefView },
] as const;

type DeckState = { index: number; motion: { card: number; direction: "next" | "previous" } | null };

export function DashboardPreview() {
  const [deck, setDeck] = useState<DeckState>({ index: 0, motion: null });
  const index = deck.index;
  const touch = useRef<{x: number; y: number} | null>(null);

  // One shuffle at a time: the entire card must finish its visible journey.
  // Animation end normally unlocks navigation; this is a fallback if it is cancelled.
  useEffect(() => {
    const motion = deck.motion;
    if (!motion) return;
    const timer = window.setTimeout(() => {
      setDeck(current => current.motion === motion ? {...current, motion: null} : current);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [deck.motion]);

  function go(step: number) {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setDeck(current => {
      if (current.motion && !reduced) return current;
      const next = (current.index + step + views.length) % views.length;
      return { index: next, motion: reduced ? null : { card: step > 0 ? current.index : next, direction: step > 0 ? "next" : "previous" } };
    });
  }

  function select(next: number) {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setDeck(current => {
      if ((current.motion && !reduced) || next === current.index) return current;
      if (reduced) return {index: next, motion: null};
      if (next === (current.index + 1) % views.length) return {index: next, motion: {card: current.index, direction: "next"}};
      if (next === (current.index + views.length - 1) % views.length) return {index: next, motion: {card: next, direction: "previous"}};
      return { index: next, motion: null };
    });
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowLeft") { event.preventDefault(); go(-1); }
    if (event.key === "ArrowRight") { event.preventDefault(); go(1); }
    if (event.key === "Home") { event.preventDefault(); select(0); }
    if (event.key === "End") { event.preventDefault(); select(views.length - 1); }
  }

  return (
    <section aria-label="BriefReady product views" aria-roledescription="carousel" onKeyDown={onKeyDown} className="relative mx-auto w-full min-w-0 max-w-[660px] pb-12 pt-5 lg:mx-0 lg:max-w-none">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-[4%] bottom-2 h-24 rounded-[50%] border border-violet-brand/25 bg-gradient-to-b from-white/40 to-violet-soft/50"/>
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -bottom-2 h-28 rounded-[50%] border border-violet-brand/10"/>
      <div className="relative z-10 px-3 sm:px-5">
        <div className="relative">
          <div
            className="br-product-deck touch-pan-y" data-shuffling={deck.motion ? "true" : "false"}
            onTouchStart={e => { const p = e.touches[0]; touch.current = e.touches.length === 1 && p ? {x: p.clientX, y: p.clientY} : null; }}
            onTouchCancel={() => { touch.current = null; }}
            onTouchEnd={e => { const start = touch.current; touch.current = null; const p = e.changedTouches[0]; if (!start || !p) return; const dx = p.clientX - start.x; const dy = p.clientY - start.y; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1); }}
          >
            {views.map(({name, View}, i) => {
              const depth = (i - index + views.length) % views.length;
              const motion = deck.motion?.card === i ? deck.motion.direction : undefined;
              const style = {"--deck-depth": depth, "--deck-scale": 1 - depth * .008, zIndex: views.length - depth} as CSSProperties;
              return (
                <article key={name} id={`product-view-${i + 1}`} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${views.length}: ${name}`} aria-hidden={depth !== 0} inert={depth !== 0}
                  data-depth={depth} data-motion={motion} style={style}
                  onAnimationEnd={event => {
                    if (event.target !== event.currentTarget || !event.animationName.startsWith("br-deck-to-")) return;
                    setDeck(current => current.motion === deck.motion ? {...current, motion: null} : current);
                  }}
                  className="br-product-deck-card min-w-0 rounded-[1.5rem] border border-line bg-surface p-2 shadow-pop sm:p-3">
                  <div className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-bg">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-surface px-3 py-3">
                      <span className="inline-flex items-center gap-1.5 font-serif text-sm text-primary-dark"><BrandMark className="size-4" /> BriefReady</span>
                      {i !== 4 && <div className="hidden items-center gap-2 text-[9px] text-ink-muted sm:flex" aria-hidden="true"><LayoutDashboard className="size-3"/> Dashboard <FolderKanban className="size-3"/> Projects <MessageSquare className="size-3"/> Responses <Activity className="size-3"/> Activity</div>}
                      <span className="ml-auto text-[10px] font-medium text-primary-dark">{name}</span>
                    </div>
                    <div className="flex-1 p-3 sm:p-4"><View/></div>
                  </div>
                </article>
              );
            })}
          </div>
          <span className="pointer-events-none absolute left-[18%] top-1 z-30 rounded-full bg-gradient-primary px-3 py-1 text-[11px] font-medium text-white shadow-pop">Sample product views</span>
          <button type="button" aria-label="Previous product view" aria-disabled={!!deck.motion} onClick={() => go(-1)} className="br-motion-button absolute -left-3 top-1/2 z-30 grid size-10 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface text-primary-dark shadow-card hover:bg-lavenderSoft focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 sm:-left-5 sm:size-11"><ArrowLeft className="size-4" aria-hidden="true"/></button>
          <button type="button" aria-label="Next product view" aria-disabled={!!deck.motion} onClick={() => go(1)} className="br-motion-button absolute -right-3 top-1/2 z-30 grid size-10 -translate-y-1/2 place-items-center rounded-full border border-line bg-surface text-primary-dark shadow-card hover:bg-lavenderSoft focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 sm:-right-5 sm:size-11"><ArrowRight className="size-4" aria-hidden="true"/></button>
        </div>
        <div className="relative mt-4 text-center" aria-live="polite" aria-atomic="true">
          <p className="text-sm font-semibold text-primary-dark">{views[index].name} <span className="ml-1 text-[10px] font-normal text-ink-muted">· {index + 1} / {views.length}</span></p>
          <p className="mt-1 min-h-[2.5em] text-xs leading-relaxed text-ink-muted">{views[index].description}</p>
        </div>
        <div role="group" aria-label="Choose product view" className="relative mt-1 flex flex-wrap justify-center gap-1">
          {views.map(({name}, i) => <button key={name} type="button" aria-label={`Show ${name}`} aria-controls={`product-view-${i + 1}`} aria-pressed={index === i} aria-disabled={!!deck.motion} title={name} onClick={() => select(i)} className="grid size-9 place-items-center rounded-full focus-visible:ring-2 focus-visible:ring-primary"><span aria-hidden="true" className={`h-2 rounded-full motion-safe:transition-all motion-safe:duration-300 ${index === i ? "w-6 bg-primary" : "w-2 bg-accent"}`}/></button>)}
        </div>
        <p className="relative text-center text-[10px] text-ink-muted">Illustrative views with sample data · no live customer records</p>
      </div>
    </section>
  );
}
