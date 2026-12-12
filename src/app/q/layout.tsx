import type { CSSProperties, ReactNode } from 'react';
import { displayFont, sansFont } from '@/components/layouts/fonts';
import '@/styles/app-shell.css';

// Standalone public frame: no AppShell, sidebar, account controls or auth.
// It reuses only the shared font loaders and the .br-shell font wiring.
// BrandLogo draws its wordmark with font-serif, which reads --font-serif-display.
// That variable is defined by the marketing layout only, so point it at Playfair here.
const fontVars = { '--font-serif-display': 'var(--font-playfair)' } as CSSProperties;

export default function PublicQuestionnaireLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className={`br-shell min-h-screen bg-bg text-ink ${displayFont.variable} ${sansFont.variable}`}
      style={fontVars}
    >
      {children}
    </div>
  );
}
