import type { CSSProperties, ReactNode } from 'react';
import type { Metadata } from 'next';
import { displayFont, sansFont } from '@/components/layouts/fonts';
import '@/styles/app-shell.css';

export const metadata: Metadata = { title: 'Sign in · BriefReady' };
const fontVars = { '--font-serif-display': 'var(--font-playfair)' } as CSSProperties;

export default function LoginLayout({ children }: { children: ReactNode }) {
  return <div className={`br-shell min-h-screen bg-bg text-ink ${displayFont.variable} ${sansFont.variable}`} style={fontVars}>{children}</div>;
}
