import Link from "next/link";
import { ArrowRight, ChevronDown, Menu } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { ThemeToggle } from "@/components/ui/ThemeToggle";

const navLinks = [
  { label: "Product", href: "#product", hasMenu: true },
  { label: "Workflow", href: "#workflow", hasMenu: false },
  { label: "About", href: "#about", hasMenu: false },
  { label: "FAQ", href: "#faq", hasMenu: false },
];

const linkStyle =
  "inline-flex items-center gap-1 text-[15px] font-medium text-ink/85 transition-colors hover:text-violet-brand";

export function Navbar() {
  return (
    <header className="relative z-30">
      <div className="mx-auto grid h-20 max-w-[1320px] grid-cols-[1fr_auto] items-center px-5 sm:px-8 md:grid-cols-[1fr_auto_1fr] lg:px-12">
        <Link href="/" aria-label="BriefReady home" className="justify-self-start">
          <BrandLogo />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-10 md:flex">
          {navLinks.map((item) => (
            <a key={item.label} href={item.href} className={linkStyle}>
              {item.label}
              {item.hasMenu && <ChevronDown className="size-3.5" aria-hidden="true" />}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-1.5 justify-self-end sm:gap-5">
          <ThemeToggle />

          <Link
            href="/login"
            className="br-motion-button inline-flex h-11 items-center gap-2 rounded-full bg-gradient-to-b from-[#6a35b8] to-[#3a1568] px-3 text-xs font-medium text-white sm:px-6 sm:text-sm shadow-[0_12px_28px_-10px_rgba(74,31,143,0.7),inset_0_1px_0_rgba(255,255,255,0.25)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-violet-brand"
          >
            <span className="hidden min-[400px]:inline">Get Started</span><span className="min-[400px]:hidden">Start</span>
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>

          <details className="group relative md:hidden">
            <summary
              aria-label="Open menu"
              className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full border border-violet-brand/20 bg-white/70 text-violet-deep [&::-webkit-details-marker]:hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </summary>
            <nav
              aria-label="Mobile"
              className="absolute right-0 top-14 flex w-56 flex-col gap-1 rounded-2xl border border-white/80 bg-white/90 p-3 shadow-[0_20px_50px_-20px_rgba(91,42,158,0.45)] backdrop-blur-xl"
            >
              {navLinks.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  className="rounded-xl px-3 py-2.5 text-[15px] font-medium text-ink/85 hover:bg-violet-soft"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}