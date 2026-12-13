import type { ReactNode } from "react";
import { Newsreader } from "next/font/google";

const serifDisplay = Newsreader({
  variable: "--font-serif-display",
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
});

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return <div className={`br-marketing ${serifDisplay.variable}`}>{children}</div>;
}