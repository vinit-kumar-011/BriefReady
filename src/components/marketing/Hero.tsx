import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";
import { HeroIllustration } from "./HeroIllustration";

export function Hero() {
  return (
    <section aria-labelledby="hero-heading" className="relative px-5 pb-24 pt-10 sm:px-8 lg:pt-14">
      <div className="br-motion-stagger mx-auto flex max-w-[1100px] flex-col items-center text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-violet-brand/15 bg-white/70 px-4 py-1.5 text-[13px] font-medium text-violet-deep shadow-[0_6px_20px_-8px_rgba(106,47,194,0.4)] backdrop-blur">
          <span
            aria-hidden="true"
            className="size-2.5 rounded-full bg-gradient-to-br from-[#a77bf0] to-[#4b1f92]"
          />
          Turn Chaos into Clarity
        </span>

        <h1
          id="hero-heading"
          className="mt-7 font-serif text-[2.5rem] font-normal leading-[1.08] tracking-tight text-ink sm:text-6xl lg:text-[4.25rem]"
        >
          <span className="block">From vague requests to</span>
          <span className="block">
            <em className="pr-1 italic text-violet-brand">project-ready</em> briefs.
          </span>
        </h1>

        <p className="mt-6 max-w-[34rem] text-balance text-base leading-relaxed text-muted-ink sm:text-lg">
          BriefReady helps you capture, verify and structure client requests with AI-powered
          clarity.
        </p>

        <Link
          href="/login"
          className="br-motion-button mt-9 inline-flex h-14 min-w-[14rem] items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#6a35b8] to-[#3a1568] px-10 text-base font-medium text-white shadow-[0_18px_40px_-12px_rgba(74,31,143,0.65),inset_0_1px_0_rgba(255,255,255,0.25)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-brand"
        >
          Get Started
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>

        <a
          href="#workflow"
          className="mt-6 inline-flex items-center gap-2 text-[13px] text-ink/80 transition-colors hover:text-violet-brand"
        >
          <span className="grid size-5 place-items-center rounded-full border border-ink/40">
            <Play className="size-2.5 fill-current" aria-hidden="true" />
          </span>
          See it in action
        </a>
      </div>

      <HeroIllustration />
    </section>
  );
}