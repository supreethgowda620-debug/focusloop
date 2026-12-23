import * as React from "react";
import { cn } from "@/lib/utils";

export function Progress({
  value,
  color = "cyan",
  className,
}: {
  value: number;
  color?: "cyan" | "magenta" | "emerald" | "amber";
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, value));
  const bar =
    color === "magenta"
      ? "from-pink-500 to-rose-400"
      : color === "emerald"
        ? "from-emerald-400 to-teal-400"
        : color === "amber"
          ? "from-amber-400 to-orange-400"
          : "from-cyan-400 to-sky-400";

  return (
    <div
      className={cn(
        "h-2 w-full overflow-hidden rounded-full bg-white/[0.08]",
        className
      )}
    >
      <div
        className={cn("h-full rounded-full bg-gradient-to-r transition-all duration-500", bar)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-2xl border border-dashed border-white/[0.12] bg-white/[0.02]">
      <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-cyan-500/15 to-pink-500/15 border border-white/[0.1] flex items-center justify-center text-cyan-300 mb-3">
        {icon}
      </div>
      <h4 className="text-sm font-semibold text-[#f8f2f5] mb-1">{title}</h4>
      <p className="text-xs text-[#9e8894] max-w-sm leading-relaxed mb-4">{description}</p>
      {action}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-6">
      <div>
        {eyebrow && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-cyan-300/90 mb-1">
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#f8f2f5]">
          {title}
        </h1>
        <p className="text-sm text-[#b39ca8] mt-1 max-w-2xl leading-relaxed">
          {description}
        </p>
      </div>
      {actions && <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>}
    </div>
  );
}
