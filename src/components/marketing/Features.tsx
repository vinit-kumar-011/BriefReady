import { ArrowRight } from "lucide-react";
import { DashboardPreview } from "./DashboardPreview";
import { SectionPill } from "./SectionPill";

const innovations = [
  {
    title: "From conversations to requirements.",
    text: "Paste client messages or upload conversation screenshots. Review and edit the extracted transcript before using it in your project, then trace requirements back to source evidence.",
  },
  {
    title: "Ask the questions that matter.",
    text: "Requirement Unit Tests surface missing decisions. Prepare focused clarification rounds, preview the impact of responses, and review answers before you decide whether to accept a scope change.",
  },
  {
    title: "See exactly what changed.",
    text: "Save a working baseline and compare it with the current project to identify requirement additions, modifications, removals, evidence or decision changes, and potential scope expansion for discussion.",
  },
];

export function Features() {
  return (
    <section id="product" aria-labelledby="features-heading" className="scroll-mt-8 px-5 py-20 sm:px-8">
      <div className="mx-auto grid max-w-[1200px] items-center gap-12 lg:grid-cols-[minmax(0,410px)_1fr]">
        <div>
          <div className="flex justify-center lg:justify-start"><SectionPill>Scope intelligence</SectionPill></div>
          <h2 id="features-heading" className="mt-6 text-center font-serif text-4xl font-normal leading-[1.12] tracking-tight text-ink sm:text-5xl lg:text-left">
            A clearer scope, from first message to later change.
          </h2>
          <p className="mt-5 text-center text-base leading-relaxed text-muted-ink lg:text-left">
            BriefReady organizes the conversation and the decisions around it. It does not verify a speaker’s identity, make binding decisions, or promise a complete scope.
          </p>

          <div className="mt-8 divide-y divide-line">
            {innovations.map(({ title, text }) => (
              <article key={title} className="py-4 first:pt-0 last:pb-0">
                <h3 className="text-[15px] font-semibold leading-snug text-ink">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{text}</p>
              </article>
            ))}
          </div>

          <a href="#scope-example" className="br-motion-button mt-7 inline-flex min-h-11 items-center gap-2 rounded-xl border border-violet-deep px-5 text-sm font-semibold text-violet-deep transition hover:bg-violet-deep hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-brand">
            See an illustrative example <ArrowRight className="size-3.5" aria-hidden="true" />
          </a>
        </div>

        <DashboardPreview />
      </div>

      <div id="scope-example" aria-labelledby="scope-example-heading" className="mx-auto mt-12 max-w-[1200px] scroll-mt-8 rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-violet-deep">Illustrative marketing example</p>
            <h3 id="scope-example-heading" className="mt-1 font-serif text-2xl font-normal text-ink">A small request can hold open decisions.</h3>
          </div>
          <span className="rounded-lg border border-line px-2.5 py-1 text-xs text-ink-muted">Not live compiler output</span>
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="border-t border-line pt-3">
            <p className="text-xs font-semibold text-ink-muted">Client statement</p>
            <p className="mt-1 text-sm leading-relaxed text-ink">“I need a salon website where customers can book appointments.”</p>
          </div>
          <div className="border-t border-line pt-3">
            <p className="text-xs font-semibold text-ink-muted">Open decision</p>
            <p className="mt-1 text-sm leading-relaxed text-ink">Should customers pay online or at the salon?</p>
          </div>
          <div className="border-t border-line pt-3">
            <p className="text-xs font-semibold text-ink-muted">Later request · for review</p>
            <p className="mt-1 text-sm leading-relaxed text-ink">“Can customers also purchase gift cards?” An additional requirement is identified for scope review.</p>
          </div>
        </div>
        <p className="mt-4 border-t border-line pt-3 text-xs leading-relaxed text-ink-muted">This example illustrates the product concept only. A freelancer reviews extracted content, decides what belongs in scope, and discusses potential scope, budget or schedule implications with the client; BriefReady does not create legal approval or automatic billing.</p>
      </div>
    </section>
  );
}
