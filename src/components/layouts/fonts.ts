import { Inter, Playfair_Display } from 'next/font/google';

// Self-hosted at build time by next/font. Exposed as CSS variables, wired up in styles/app-shell.css.
export const sansFont = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
export const displayFont = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-playfair',
  display: 'swap',
});
