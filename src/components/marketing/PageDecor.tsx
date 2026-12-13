import { Sparkle } from "./Sparkle";

export function PageDecor() {
  return (
    <div
      aria-hidden="true"
      className="br-theme-decor pointer-events-none absolute inset-x-0 bottom-0 top-[56rem] -z-10 overflow-hidden"
    >
      <div className="absolute -right-40 top-4 size-[26rem] rounded-full bg-[radial-gradient(circle,rgba(167,123,240,0.3),transparent_65%)] blur-2xl" />
      <div className="absolute -left-48 top-[34rem] size-[30rem] rounded-full bg-[radial-gradient(circle,rgba(167,123,240,0.28),transparent_65%)] blur-2xl" />
      <div className="absolute -right-32 top-[64rem] size-[26rem] rounded-full bg-gradient-to-bl from-[#c4aaf3] to-[#efe7fd] opacity-70 blur-sm" />
      <div className="absolute -left-40 bottom-24 size-[24rem] rounded-full bg-[radial-gradient(circle,rgba(167,123,240,0.25),transparent_65%)] blur-2xl" />
      <div className="absolute -bottom-32 -right-24 size-[28rem] rounded-full bg-[radial-gradient(circle,rgba(167,123,240,0.3),transparent_65%)] blur-2xl" />

      <Sparkle className="absolute left-[83.5%] top-[6rem] hidden size-4 text-violet-brand md:block" />
      <Sparkle className="absolute left-[6%] top-[50rem] hidden size-4 text-violet-brand md:block" />
    </div>
  );
}