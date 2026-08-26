import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-pill font-medium whitespace-nowrap",
  {
    variants: {
      variant: {
        neutral: "bg-sunken text-muted border border-line",
        accent: "bg-accent-soft text-accent-ink",
        positive: "bg-positive-soft text-positive",
        warn: "bg-warn-soft text-warn",
        ink: "bg-ink text-white",
        outline: "border border-line-strong text-ink",
      },
      size: {
        sm: "h-5 px-2 text-[11px]",
        md: "h-7 px-3 text-[12px]",
      },
    },
    defaultVariants: { variant: "neutral", size: "sm" },
  },
);

function Badge({
  className,
  variant,
  size,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span className={cn(badgeVariants({ variant, size, className }))} {...props} />
  );
}

export { Badge, badgeVariants };
