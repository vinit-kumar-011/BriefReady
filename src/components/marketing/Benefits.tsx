import { Clock, ShieldCheck, Target, Zap } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { SectionPill } from "./SectionPill";

type Benefit = { title: string; text: string; icon: LucideIcon };

const benefits: Benefit[] = [
  { title: "Reduce Back-and-Forth", text: "Get it right the first time.", icon: Zap },
  { title: "Ensure Clarity", text: "Eliminate ambiguity.", icon: Target },
  { title: "Stay Aligned", text: "Keep your team on the same page.", icon: ShieldCheck },
  { title: "Save Time", text: "Focus on what matters.", icon: Clock },
];

export function Benefits() {
  return (
    <section
      id="about"
      aria-labelledby="benefits-heading"
      className="scroll-mt-8 px-5 py-20 sm:px-8"
    >
      <div className="mx-auto max-w-[1200px] text-center">
        <SectionPill>Why BriefReady?</SectionPill>

        <h2
          id="benefits-heading"
          className="mt-6 font-serif text-4xl font-normal leading-tight tracking-tight text-ink sm:text-5xl"
        >
          Work smarter, not harder.
        </h2>
        <p className="mt-3 text-base text-muted-ink">
          Because great projects start with great briefs.
        </p>

        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {benefits.map(({ title, text, icon: Icon }) => (
            <li
              key={title}
              className="br-motion-card rounded-[1.25rem] border border-white/80 bg-white/60 px-6 py-8 text-center shadow-[0_20px_50px_-28px_rgba(91,42,158,0.4)] backdrop-blur-xl"
            >
              <span className="mx-auto grid size-11 place-items-center rounded-full bg-violet-soft text-violet-brand">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-[15px] font-semibold text-ink">{title}</h3>
              <p className="mt-1.5 text-[13px] text-muted-ink">{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}