import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium border transition-colors whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "bg-white/[0.07] text-[#e8dce2] border-white/[0.12]",
        cyan: "bg-cyan-500/15 text-cyan-200 border-cyan-400/30",
        magenta: "bg-pink-500/15 text-pink-200 border-pink-400/30",
        emerald: "bg-emerald-500/15 text-emerald-200 border-emerald-400/30",
        amber: "bg-amber-500/15 text-amber-200 border-amber-400/30",
        purple: "bg-purple-500/15 text-purple-200 border-purple-400/30",
        danger: "bg-rose-500/15 text-rose-200 border-rose-400/30",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
