import { Camera, Check, FileText, MessageSquare, ShieldCheck, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SectionPill } from "./SectionPill";

type Step = { title: string; text: string; icon: LucideIcon; active?: boolean };

const steps: Step[] = [
  { title: "1. Capture", text: "Upload or paste the client request.", icon: Camera },
  { title: "2. Parse", text: "Extract key requirements.", icon: Sparkles },
  { title: "3. Test", text: "Verify and cross-check details.", icon: ShieldCheck },
  { title: "4. Clarify", text: "Identify doubts & missing info.", icon: MessageSquare },
  { title: "5. Verify", text: "Get client confirmation.", icon: Check, active: true },
  { title: "6. Compile", text: "Download your project-ready brief.", icon: FileText },
];

export function Workflow() {
  return (
    <section
      id="workflow"
      aria-labelledby="workflow-heading"
      className="scroll-mt-8 px-5 py-20 sm:px-8"
    >
      <div className="mx-auto max-w-[1100px] text-center">
        <SectionPill>Our Workflow.</SectionPill>

        <h2
          id="workflow-heading"
          className="mt-6 font-serif text-4xl font-normal leading-tight tracking-tight text-ink sm:text-5xl"
        >
          A simple <em className="italic text-violet-brand">6-step</em> flow.
        </h2>
        <p className="mt-3 text-base text-muted-ink">
          Go from chaos to clarity in just a few clicks.
        </p>

        <div className="relative mt-14">
          <div
            aria-hidden="true"
            className="absolute left-[8.33%] right-[8.33%] top-7 hidden h-px bg-violet-brand/20 lg:block"
          />
          <ol className="relative grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-6">
            {steps.map(({ title, text, icon: Icon, active }) => (
              <li key={title} className="flex flex-col items-center text-center">
                <span
                  className={`relative z-10 grid size-14 place-items-center rounded-full border ${
                    active
                      ? "border-violet-deep bg-violet-deep text-white shadow-[0_14px_30px_-10px_rgba(63,26,120,0.7)]"
                      : "border-white bg-white/90 text-violet-brand shadow-[0_12px_28px_-14px_rgba(91,42,158,0.5)]"
                  }`}
                >
                  <Icon className="size-6" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-[15px] font-semibold text-ink">{title}</h3>
                <p className="mt-1.5 max-w-[10rem] text-[13px] leading-snug text-muted-ink">
                  {text}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}