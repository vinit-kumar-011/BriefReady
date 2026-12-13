import { Sparkle } from "./Sparkle";

export function HeroDecor() {
  return (
    <div
      aria-hidden="true"
      className="br-theme-decor pointer-events-none absolute inset-x-0 top-0 -z-10 h-[56rem] overflow-hidden"
    >
      <div className="absolute inset-x-0 top-0 h-[640px] bg-[radial-gradient(ellipse_70%_60%_at_50%_0%,rgba(255,255,255,0.95),rgba(255,255,255,0)_70%)]" />

      <div className="absolute -left-28 top-10 size-64 rounded-full bg-gradient-to-br from-[#c4aaf3] to-[#e7dcfc] opacity-80 blur-sm sm:size-72" />
      <div className="absolute -right-24 top-16 size-60 rounded-full bg-gradient-to-bl from-[#d3bff7] to-[#efe7fd] opacity-80 blur-sm" />
      <div className="absolute -right-40 top-[26rem] size-[28rem] rounded-full bg-[radial-gradient(circle,rgba(167,123,240,0.35),transparent_65%)] blur-2xl" />
      <div className="absolute -left-40 top-[30rem] size-[24rem] rounded-full bg-[radial-gradient(circle,rgba(167,123,240,0.25),transparent_65%)] blur-2xl" />

      <div className="absolute -right-48 top-48 hidden h-[26rem] w-[44rem] -rotate-12 rounded-[50%] border border-violet-brand/20 lg:block" />
      <div className="absolute left-[3%] top-[24rem] hidden h-44 w-[28rem] rounded-[50%] border border-violet-brand/20 lg:block" />

      <Sparkle className="absolute left-[88%] top-[318px] hidden size-7 text-violet-brand md:block" />
      <Sparkle className="absolute left-[8.7%] top-[456px] hidden size-5 text-violet-brand md:block" />
      <Sparkle className="absolute left-[80%] top-[581px] hidden size-4 text-violet-brand md:block" />
      <Sparkle className="absolute left-[19.4%] top-[931px] hidden size-4 text-violet-brand md:block" />
    </div>
  );
}