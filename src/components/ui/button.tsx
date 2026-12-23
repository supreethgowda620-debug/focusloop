import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/60 disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-r from-cyan-500 to-teal-400 text-[#0b1318] font-semibold shadow-[0_0_24px_rgba(34,211,238,0.28)] hover:from-cyan-400 hover:to-teal-300 active:scale-[0.98]",
        magenta:
          "bg-gradient-to-r from-pink-500 to-rose-500 text-white font-semibold shadow-[0_0_24px_rgba(236,72,153,0.28)] hover:from-pink-400 hover:to-rose-400 active:scale-[0.98]",
        secondary:
          "bg-white/[0.06] text-[#f8f2f5] border border-white/[0.12] hover:bg-white/[0.11] hover:border-white/[0.2]",
        outline:
          "border border-cyan-400/35 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20",
        ghost:
          "text-[#cbb9c3] hover:text-white hover:bg-white/[0.07]",
        danger:
          "bg-rose-500/15 text-rose-300 border border-rose-500/30 hover:bg-rose-500/25",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 px-3 text-xs rounded-lg",
        lg: "h-12 px-6 text-base rounded-2xl",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
);
Button.displayName = "Button";
