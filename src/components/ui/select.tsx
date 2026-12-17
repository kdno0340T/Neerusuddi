import * as React from "react";
import { cn } from "@/lib/cn";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, error, children, ...props }, ref) => {
    return (
      <select
        ref={ref}
        aria-invalid={error ? "true" : undefined}
        className={cn(
          "min-h-[44px] w-full rounded-[var(--radius-input)] border bg-surface px-3.5 py-2 text-sm text-text transition-colors duration-200 focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:bg-bg disabled:opacity-60",
          error ? "border-status-cancelled" : "border-border",
          className
        )}
        {...props}
      >
        {children}
      </select>
    );
  }
);

Select.displayName = "Select";
