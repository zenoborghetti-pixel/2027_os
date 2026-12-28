"use client";
import { motion } from "framer-motion";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { NAV } from "@/lib/nav";
import { Icon, type IconName } from "./icons";

export const Card = ({ title, icon, action, children, className = "" }: { title?: string; icon?: IconName; action?: ReactNode; children: ReactNode; className?: string }) => (
  <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className={`card ${className}`}>
    {(title || action) && (
      <header className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2.5 text-[15px] font-semibold tracking-tight">
          {icon && <Icon name={icon} className="size-5 text-accent" />}
          {title}
        </h2>
        {action}
      </header>
    )}
    {children}
  </motion.section>
);
export const Page = ({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) => {
  const icon = NAV.find((n) => n.href === usePathname())?.icon;
  return (
    <div className="space-y-4 md:space-y-5">
      <header className="hero flex items-center gap-4 py-4 md:py-7">
        {icon && <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-accent/30 bg-accent/15 text-accent shadow-[0_0_28px_rgb(22_119_255/.3)]"><Icon name={icon} className="size-6" /></span>}
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
          {subtitle && <p className="text-sm text-soft">{subtitle}</p>}
        </div>
      </header>
      {children}
    </div>
  );
};
export const Empty = ({ children }: { children: ReactNode }) => (
  <p className="my-1 rounded-xl border border-dashed border-line px-4 py-5 text-center text-sm text-soft">{children}</p>
);
export const Stat = ({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) => (
  <div className="card">
    <p className="text-xs font-medium tracking-wide text-soft capitalize">{label}</p>
    <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">{value}</p>
    {hint && <p className="text-xs text-soft">{hint}</p>}
  </div>
);
export const Check = ({ checked, label, onToggle }: { checked: boolean; label: string; onToggle: () => void }) => (
  <button type="button" role="checkbox" aria-checked={checked} onClick={onToggle} className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 text-left">
    <motion.span whileTap={{ scale: 0.8 }} animate={{ scale: checked ? [1, 1.2, 1] : 1 }} initial={false}
      className={`grid size-6 shrink-0 place-items-center rounded-full border transition ${checked ? "border-accent bg-accent shadow-[0_0_14px_rgb(22_119_255/.6)]" : "border-white/30"}`}>
      {checked && <Icon name="check" className="size-3.5" />}
    </motion.span>
    <span className={`break-words transition ${checked ? "text-soft line-through" : ""}`}>{label}</span>
  </button>
);
export const Bar = ({ value, color = "var(--color-accent)", label }: { value: number; color?: string; label: string }) => (
  <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} className="h-1.5 overflow-hidden rounded-full bg-white/10">
    <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} transition={{ duration: 0.6 }} />
  </div>
);
export const Ring = ({ value, color = "var(--color-accent)", size = 88, stroke = 7, children }: { value: number; color?: string; size?: number; stroke?: number; children?: ReactNode }) => {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg aria-hidden width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.09)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(0, Math.min(1, value)))} opacity={value > 0 ? 1 : 0}
          style={{ transition: "stroke-dashoffset .5s linear", filter: `drop-shadow(0 0 6px ${color})` }} />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">{children}</div>
    </div>
  );
};
