import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import { HeroIllustration } from "./HeroIllustration";

export function Hero() {
  return (
    <section aria-labelledby="hero-heading" className="relative px-5 pb-24 pt-10 sm:px-8 lg:pt-14">
      <div className="br-motion-stagger mx-auto flex max-w-[1100px] flex-col items-center text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-violet-brand/15 bg-white/70 px-4 py-1.5 text-[13px] font-medium text-violet-deep shadow-[0_6px_20px_-8px_rgba(106,47,194,0.4)] backdrop-blur">
          <span aria-hidden="true" className="size-2.5 rounded-full bg-gradient-to-br from-[#a77bf0] to-[#4b1f92]" />
          A scope compiler for freelancers
        </span>

        <h1 id="hero-heading" className="mt-7 max-w-[56rem] font-serif text-[2.15rem] font-normal leading-[1.12] tracking-tight text-ink sm:text-5xl lg:text-[3.8rem]">
          <span className="block">Capture the conversation.</span>
          <span className="block">Compile the requirements.</span>
          <span className="block italic text-violet-brand">Protect the scope.</span>
        </h1>

        <p className="mt-6 max-w-[43rem] text-balance text-base leading-relaxed text-muted-ink sm:text-lg">
          Turn client messages and screenshots into a structured project brief. Trace requirements to their source, resolve unanswered questions, and compare scope changes before work expands.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link href="/login" className="br-motion-button inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#6a35b8] to-[#3a1568] px-6 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(74,31,143,0.55)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-brand">
            Create your first project <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <a href="#workflow" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-line bg-surface px-5 text-sm font-semibold text-primary-dark transition-colors hover:bg-lavenderSoft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-brand">
            <Play className="size-3.5 fill-current" aria-hidden="true" /> See how it works
          </a>
        </div>
      </div>

      <HeroIllustration />
    </section>
  );
}
