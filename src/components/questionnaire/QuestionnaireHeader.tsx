import { BrandLogo } from '@/components/brand/BrandLogo';

export function QuestionnaireHeader() {
  return (
    <header className="relative z-10">
      <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-3 px-4 py-5 sm:px-6">
        <BrandLogo />
        <span className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-primary-dark">
          Client Clarification
        </span>
      </div>
    </header>
  );
}
