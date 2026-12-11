import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bell,
  ChevronDown,
  Folder,
  Info,
  LayoutDashboard,
  Settings,
} from "lucide-react";
import { BrandMark } from "@/components/brand/BrandMark";
import { AvatarPlaceholder } from "./AvatarPlaceholder";

const navItems = [
  { label: "Dashboard", icon: LayoutDashboard, active: true },
  { label: "Projects", icon: Folder, active: false },
  { label: "Analytics", icon: Activity, active: false },
  { label: "Settings", icon: Settings, active: false },
  { label: "Help", icon: Info, active: false },
];

const stats = [
  { label: "Total Projects", value: "24", trend: "12%" },
  { label: "Verified Briefs", value: "20", trend: "8%" },
  { label: "Pending Clarifications", value: "4", trend: "2%" },
];

export function DashboardPreview() {
  return (
    <div className="relative mx-auto w-full max-w-[660px] pb-20 pt-4 lg:mx-0 lg:max-w-none">
      {/* Platform rings */}
      <div
        aria-hidden="true"
        className="absolute inset-x-[4%] bottom-2 h-28 rounded-[50%] border border-violet-brand/25 bg-gradient-to-b from-white/40 to-violet-soft/50"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 -bottom-2 h-32 rounded-[50%] border border-violet-brand/10"
      />

      {/* Stacked cards behind */}
      <div
        aria-hidden="true"
        className="absolute left-0 top-10 hidden h-[78%] w-[86%] rounded-3xl border border-white/70 bg-white/35 shadow-[0_20px_50px_-24px_rgba(91,42,158,0.35)] lg:block"
      />
      <div
        aria-hidden="true"
        className="absolute left-4 top-6 hidden h-[84%] w-[88%] rounded-3xl border border-white/70 bg-white/45 shadow-[0_20px_50px_-24px_rgba(91,42,158,0.35)] lg:block"
      />

      {/* Decorative carousel arrows */}
      <span
        aria-hidden="true"
        className="absolute -left-3 top-[44%] z-20 hidden size-10 place-items-center rounded-full border border-white bg-white/90 text-violet-deep shadow-[0_10px_24px_-10px_rgba(91,42,158,0.5)] lg:grid"
      >
        <ArrowLeft className="size-4" />
      </span>
      <span
        aria-hidden="true"
        className="absolute -right-3 top-[44%] z-20 hidden size-10 place-items-center rounded-full border border-white bg-white/90 text-violet-deep shadow-[0_10px_24px_-10px_rgba(91,42,158,0.5)] lg:grid"
      >
        <ArrowRight className="size-4" />
      </span>

      {/* Main window */}
      <div className="relative z-10 lg:ml-10 lg:[transform:perspective(1600px)_rotateY(-9deg)_rotateX(3deg)]">
        <span className="absolute -top-3 left-5 z-20 rounded-full bg-violet-deep px-3 py-1 text-[11px] font-medium text-white shadow-[0_8px_20px_-8px_rgba(63,26,120,0.8)]">
          Sample Preview
        </span>

        <div className="flex gap-3 rounded-[1.5rem] border border-white/80 bg-white/70 p-3 shadow-[0_30px_70px_-28px_rgba(91,42,158,0.5)] backdrop-blur-xl">
          <aside className="hidden w-36 shrink-0 flex-col rounded-2xl bg-gradient-to-b from-[#4a2386] to-[#33145f] p-3 text-white sm:flex">
            <ul className="mt-2 space-y-1">
              {navItems.map(({ label, icon: Icon, active }) => (
                <li
                  key={label}
                  className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11px] ${
                    active ? "bg-white/15 font-medium" : "text-white/75"
                  }`}
                >
                  <Icon className="size-3.5" aria-hidden="true" />
                  {label}
                </li>
              ))}
            </ul>
            <div className="mt-auto pt-24">
              <AvatarPlaceholder className="size-7 rounded-full" />
            </div>
          </aside>

          <div className="min-w-0 flex-1 rounded-2xl bg-white/60 p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-serif text-sm text-violet-deep">
                <BrandMark className="size-4" />
                BriefReady
              </span>
              <span className="flex items-center gap-2 text-violet-deep" aria-hidden="true">
                <Bell className="size-3.5" />
                <AvatarPlaceholder className="size-5 rounded-full" />
              </span>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <p className="text-[13px] font-semibold text-ink">Project Overview</p>
              <span className="inline-flex items-center gap-1 rounded-full border border-violet-brand/15 bg-white/80 px-2.5 py-1 text-[10px] text-muted-ink">
                Last 30 days
                <ChevronDown className="size-3" aria-hidden="true" />
              </span>
            </div>

            <ul className="mt-3 grid grid-cols-3 gap-2">
              {stats.map(({ label, value, trend }) => (
                <li
                  key={label}
                  className="rounded-xl border border-white/80 bg-white/80 p-2.5 shadow-[0_8px_20px_-14px_rgba(91,42,158,0.4)]"
                >
                  <p className="text-[9px] leading-tight text-muted-ink">{label}</p>
                  <p className="mt-1 flex items-baseline gap-1.5 text-lg font-semibold text-ink">
                    {value}
                    <span className="inline-flex items-center text-[9px] font-medium text-emerald-600">
                      <ArrowUp className="size-2.5" aria-hidden="true" />
                      {trend}
                    </span>
                  </p>
                </li>
              ))}
            </ul>

            <svg
              viewBox="0 0 400 140"
              role="img"
              aria-label="Sample chart showing steady growth"
              className="mt-3 h-auto w-full"
            >
              <defs>
                <linearGradient id="dash-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#8f5de0" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#8f5de0" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[30, 60, 90, 120].map((y) => (
                <line key={y} x1="0" x2="400" y1={y} y2={y} stroke="#6a2fc2" strokeOpacity="0.08" />
              ))}
              <path
                d="M0 105 C30 100 50 110 80 95 S130 75 160 90 S210 100 240 75 S300 60 330 62 S380 38 400 42 L400 140 L0 140 Z"
                fill="url(#dash-fill)"
              />
              <path
                d="M0 105 C30 100 50 110 80 95 S130 75 160 90 S210 100 240 75 S300 60 330 62 S380 38 400 42"
                fill="none"
                stroke="#6a2fc2"
                strokeWidth="2"
              />
              <line
                x1="300"
                x2="300"
                y1="66"
                y2="140"
                stroke="#6a2fc2"
                strokeOpacity="0.4"
                strokeDasharray="3 3"
              />
              <circle cx="300" cy="66" r="4.5" fill="#3f1a78" stroke="#fff" strokeWidth="2" />
              <rect x="276" y="34" width="48" height="22" rx="11" fill="#3f1a78" />
              <text x="300" y="49" textAnchor="middle" fontSize="11" fontWeight="600" fill="#fff">
                +12%
              </text>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}