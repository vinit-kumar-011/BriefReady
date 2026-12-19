import { Camera, Check, FileText, GitCompareArrows, ListChecks, MessageSquare } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SectionPill } from "./SectionPill";

type Step = { title: string; text: string; icon: LucideIcon };

const steps: Step[] = [
  { title: "1. Capture", text: "Paste client messages or add a conversation screenshot.", icon: Camera },
  { title: "2. Review", text: "Edit the transcript and trace requirements to their source.", icon: Check },
  { title: "3. Compile", text: "Run structured checks against reviewed requirements.", icon: ListChecks },
  { title: "4. Clarify", text: "Prepare focused questions for decisions still open.", icon: MessageSquare },
  { title: "5. Create the brief", text: "Review the saved scope and shareable project brief.", icon: FileText },
  { title: "6. Compare scope", text: "Save a working baseline and inspect later changes.", icon: GitCompareArrows },
];

export function Workflow() {
  return (
    <section id="workflow" aria-labelledby="workflow-heading" className="scroll-mt-8 px-5 py-20 sm:px-8">
      <div className="mx-auto max-w-[1100px] text-center">
        <SectionPill>How it works</SectionPill>
        <h2 id="workflow-heading" className="mt-6 font-serif text-4xl font-normal leading-tight tracking-tight text-ink sm:text-5xl">
          A clearer path from message to <em className="italic text-violet-brand">scope.</em>
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-base leading-relaxed text-muted-ink">
          Keep the source, review the decisions, and make later changes visible. BriefReady supports the work; you decide what is included.
        </p>

        <ol className="relative mt-12 grid grid-cols-2 gap-x-5 gap-y-9 sm:grid-cols-3 lg:grid-cols-6">
          {steps.map(({ title, text, icon: Icon }) => (
            <li key={title} className="flex flex-col items-center text-center">
              <span className="grid size-12 place-items-center rounded-2xl border border-line bg-surface text-primary">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-sm font-semibold text-ink">{title}</h3>
              <p className="mt-1.5 max-w-[11rem] text-[13px] leading-relaxed text-muted-ink">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
