import { BrandMark } from "./BrandMark";

type BrandLogoProps = { className?: string };

export function BrandLogo({ className = "" }: BrandLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <BrandMark className="size-8 text-violet-deep" />
      <span className="font-serif text-[1.35rem] leading-none tracking-tight text-violet-deep">
        BriefReady
      </span>
    </span>
  );
}