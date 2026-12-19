import Link from "next/link";
import { ArrowRight } from "lucide-react";

export function CtaBanner() {
  return (
    <section id="faq" aria-labelledby="cta-heading" className="scroll-mt-8 px-5 pb-20 pt-6 sm:px-8">
      <div className="relative mx-auto flex max-w-[1200px] flex-col items-start gap-8 overflow-hidden rounded-[2rem] bg-gradient-to-r from-[#3a1568] via-[#471d82] to-[#5a2aa8] px-8 py-10 shadow-[0_30px_70px_-28px_rgba(63,26,120,0.8)] sm:flex-row sm:items-center sm:justify-between sm:px-12 sm:py-12">
        <div
          aria-hidden="true"
          className="absolute -right-24 -top-32 size-[28rem] rounded-full bg-[radial-gradient(circle,rgba(190,150,255,0.35),transparent_65%)]"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-40 right-1/4 h-72 w-[34rem] rounded-[50%] border border-white/10"
        />

        <div className="relative">
          <h2
            id="cta-heading"
            className="font-serif text-2xl font-normal leading-tight text-white sm:text-3xl"
          >
            Start your next project with a clearer scope.
          </h2>
          <p className="mt-2 text-sm text-white/75">
            Capture the request, review the decisions, and keep a record of how scope changes.
          </p>
        </div>

        <Link
          href="/login"
          className="br-motion-button relative inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-white px-8 text-sm font-medium text-violet-deep shadow-[0_0_30px_4px_rgba(255,255,255,0.35)] transition hover:bg-violet-soft focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
          Create your first project
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}