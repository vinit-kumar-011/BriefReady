import Link from "next/link";
import { BrandLogo } from "@/components/brand/BrandLogo";

const footerLinks = [
  { label: "Product", href: "#product" },
  { label: "Workflow", href: "#workflow" },
  { label: "About", href: "#about" },
  { label: "FAQ", href: "#faq" },
];

const socialPaths = [
  "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z",
  "M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932zm-1.29 19.494h2.039L6.486 3.24H4.298z",
  "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z",
];

export function Footer() {
  return (
    <footer className="px-5 pb-12 pt-6 sm:px-8">
      <div className="mx-auto flex max-w-[1200px] flex-col items-center gap-6 md:flex-row md:justify-between">
        <div className="flex items-center gap-6">
          <Link href="/" aria-label="BriefReady home">
            <BrandLogo />
          </Link>
          <span aria-hidden="true" className="hidden h-10 w-px bg-ink/30 sm:block" />
          <p className="hidden text-xs text-ink/80 sm:block">Smarter briefs. Stronger projects.</p>
        </div>

        <nav aria-label="Footer">
          <ul className="flex flex-wrap justify-center gap-x-8 gap-y-2 text-xs text-ink/85">
            {footerLinks.map((item) => (
              <li key={item.label}>
                <a href={item.href} className="transition-colors hover:text-violet-brand">
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div aria-hidden="true" className="flex items-center gap-4 text-violet-deep">
          {socialPaths.map((d) => (
            <svg key={d} viewBox="0 0 24 24" fill="currentColor" className="size-5">
              <path d={d} />
            </svg>
          ))}
        </div>
      </div>
    </footer>
  );
}