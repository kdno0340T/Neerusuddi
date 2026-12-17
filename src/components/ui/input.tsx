import * as React from "react";
import { cn } from "@/lib/cn";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, ...props }, ref) => {
    return (
      <input
        ref={ref}
        aria-invalid={error ? "true" : undefined}
        className={cn(
          "min-h-[44px] w-full rounded-[var(--radius-input)] border bg-surface px-3.5 py-2 text-sm text-text placeholder:text-text-muted transition-colors duration-200 focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:bg-bg disabled:opacity-60",
          error ? "border-status-cancelled" : "border-border",
          className
        )}
        {...props}
      />
    );
  }
);

Input.displayName = "Input";
