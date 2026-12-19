import { ArrowRight, ArrowUp, Check, Clock, LoaderCircle } from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { AvatarPlaceholder } from "./AvatarPlaceholder";

const glassCard =
  "border border-white/80 bg-white/65 backdrop-blur-xl shadow-[0_24px_60px_-24px_rgba(91,42,158,0.4)]";

function Connector() {
  return (
    <div
      aria-hidden="true"
      className="relative h-8 w-px shrink-0 bg-violet-brand/30 lg:mx-4 lg:h-px lg:w-auto lg:flex-1"
    >
      <span className="absolute left-1/2 top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-brand" />
    </div>
  );
}

function CheckBadge() {
  return (
    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
      <Check className="size-3" strokeWidth={3} aria-hidden="true" />
    </span>
  );
}

export function HeroIllustration() {
  return (
    <figure
      aria-label="A client request is analyzed and becomes a verified brief"
      className="br-motion-enter mx-auto mt-14 flex w-full max-w-[1100px] flex-col items-center gap-0 lg:mt-16 lg:flex-row lg:justify-between"
    >
      {/* Client request */}
      <div className={`w-full max-w-[380px] rounded-[1.75rem] p-6 lg:w-[370px] ${glassCard}`}>
        <div className="flex items-center gap-4">
          <AvatarPlaceholder className="size-14 rounded-full" />
          <p className="text-base font-medium text-ink">Client Request</p>
        </div>
        <p className="mt-4 text-left text-[15px] leading-relaxed text-ink/90">
          “I need a website with booking and payments…”
        </p>
      </div>

      <Connector />

      {/* Analyzing */}
      <div className="flex shrink-0 flex-col items-center gap-5">
        <div className="grid size-32 place-items-center rounded-[2rem] border border-white/80 bg-gradient-to-br from-white/90 to-violet-soft/80 shadow-[0_0_60px_8px_rgba(150,100,230,0.35),0_20px_40px_-20px_rgba(91,42,158,0.5)] lg:size-[150px]">
          <BrandMark className="size-16 text-violet-deep lg:size-20" />
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/70 px-4 py-2 text-xs text-ink/80 shadow-[0_8px_24px_-12px_rgba(91,42,158,0.4)] backdrop-blur">
          <LoaderCircle
            className="size-3.5 text-violet-brand motion-safe:animate-spin"
            aria-hidden="true"
          />
          Analyzing requirements…
        </div>
      </div>

      <Connector />

      {/* Verified brief */}
      <div className="relative w-full max-w-[400px] lg:w-[380px]">
        <div
          aria-hidden="true"
          className="absolute inset-x-4 -bottom-3 top-3 rounded-[1.75rem] border border-white/70 bg-white/50 shadow-[0_20px_50px_-24px_rgba(91,42,158,0.35)]"
        />
        <div className={`relative rounded-[1.75rem] p-6 ${glassCard}`}>
          <ul className="space-y-3.5 text-left text-sm text-ink">
            <li className="flex items-center gap-3 font-semibold">
              <CheckBadge />
              Verified Brief
            </li>
            <li className="flex items-center gap-3">
              <CheckBadge />
              Booking System
            </li>
            <li className="flex items-center gap-3">
              <CheckBadge />
              Payment Integration
            </li>
            <li className="flex items-center gap-3">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-amber-400 text-white">
                <Clock className="size-3" strokeWidth={3} aria-hidden="true" />
              </span>
              Dashboard (Details Pending)
            </li>
          </ul>
          <div className="mt-5 flex h-11 items-center justify-center gap-2 rounded-xl bg-violet-soft/70 text-sm font-medium text-violet-deep">
            View Details
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </div>
        </div>

        {/* Floating chip */}
        <div
          className={`absolute -bottom-6 right-3 rounded-2xl px-4 py-3 text-left lg:-right-28 lg:bottom-auto lg:top-[84px] ${glassCard}`}
        >
          <p className="flex items-center gap-2 text-[13px] font-semibold text-ink">
            <CheckBadge />
            Source Verified
          </p>
          <p className="mt-1.5 flex items-center gap-2 text-[13px] font-semibold text-status-success">
            <span className="grid size-5 place-items-center rounded-md bg-status-success-surface">
              <ArrowUp className="size-3" strokeWidth={3} aria-hidden="true" />
            </span>
            100%
          </p>
        </div>
      </div>
    </figure>
  );
}