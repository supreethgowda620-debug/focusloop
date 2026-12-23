import { cn } from "@/lib/utils";

export function BrandLogo({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <div className="relative h-9 w-9 rounded-xl bg-gradient-to-br from-[#6b1c39] via-[#341122] to-[#0f2933] border border-cyan-400/35 flex items-center justify-center shadow-[0_0_20px_rgba(34,211,238,0.22)]">
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden="true">
          <path
            d="M16 5a11 11 0 1 1-9.5 5.5"
            stroke="#22d3ee"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M16 9a7 7 0 1 0 6.2 3.8"
            stroke="#ec4899"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="16" cy="16" r="2.2" fill="#f8f2f5" />
        </svg>
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className="text-[17px] font-bold tracking-tight text-[#f8f2f5]">
            Focus<span className="text-cyan-300">Loop</span>
          </span>
          <span className="text-[9.5px] font-medium uppercase tracking-[0.18em] text-[#a58a99] mt-0.5">
            Focus Recovery
          </span>
        </div>
      )}
    </div>
  );
}
