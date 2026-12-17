import * as React from "react";
import { cn } from "@/lib/cn";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "danger" | "ghost" | "terracotta";
  size?: "sm" | "md" | "lg";
}

const variantClasses: Record<NonNullable<ButtonProps["variant"]>, string> = {
  primary:
    "bg-accent text-white hover:bg-accent-hover border border-transparent shadow-xs",
  terracotta:
    "bg-terracotta text-white hover:bg-terracotta-hover border border-transparent shadow-xs",
  secondary:
    "bg-accent-soft text-deep-sea hover:bg-[#c5dfd8] border border-transparent",
  outline:
    "bg-surface text-text border border-border hover:border-border-strong hover:bg-bg",
  danger:
    "bg-status-cancelled text-white hover:bg-terracotta-hover border border-transparent",
  ghost:
    "bg-transparent text-text hover:bg-bg border border-transparent",
};

const sizeClasses: Record<NonNullable<ButtonProps["size"]>, string> = {
  sm: "min-h-[44px] px-3.5 text-sm",
  md: "min-h-[44px] px-5 text-sm",
  lg: "min-h-[48px] px-6 text-base",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-[var(--radius-input)] font-medium transition-all duration-200 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";
