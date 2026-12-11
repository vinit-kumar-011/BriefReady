type SectionPillProps = { children: string };

export function SectionPill({ children }: SectionPillProps) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-violet-brand/15 bg-white/70 px-4 py-1.5 text-[13px] font-medium text-violet-deep shadow-[0_6px_20px_-8px_rgba(106,47,194,0.4)] backdrop-blur">
      <span
        aria-hidden="true"
        className="size-2.5 rounded-full bg-gradient-to-br from-[#a77bf0] to-[#4b1f92]"
      />
      {children}
    </span>
  );
}