import { ArrowRight } from "lucide-react";
import { DashboardPreview } from "./DashboardPreview";
import { SectionPill } from "./SectionPill";

export function Features() {
  return (
    <section
      id="product"
      aria-labelledby="features-heading"
      className="scroll-mt-8 px-5 py-20 sm:px-8"
    >
      <div className="mx-auto grid max-w-[1200px] items-center gap-14 lg:grid-cols-[minmax(0,400px)_1fr]">
        <div className="text-center lg:text-left">
          <div className="flex justify-center lg:justify-start">
            <SectionPill>Powerful Features</SectionPill>
          </div>

          <h2
            id="features-heading"
            className="mt-6 font-serif text-4xl font-normal leading-[1.1] tracking-tight text-ink sm:text-5xl"
          >
            Built for clarity, designed for{" "}
            <em className="italic text-violet-brand">productivity.</em>
          </h2>
          <p className="mt-5 text-base leading-relaxed text-muted-ink">
            Smart tools to understand, organize and validate every request.
          </p>

          <a
            href="#about"
            className="br-motion-button mt-8 inline-flex h-12 items-center gap-2 rounded-full border border-violet-deep px-7 text-sm font-medium text-violet-deep transition hover:bg-violet-deep hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-brand"
          >
            Explore Features
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </a>
        </div>

        <DashboardPreview />
      </div>
    </section>
  );
}