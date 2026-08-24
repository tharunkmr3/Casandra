import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium " +
    "transition-[background-color,color,box-shadow,transform] duration-150 " +
    "disabled:pointer-events-none disabled:opacity-45 active:translate-y-px " +
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "bg-ink text-white hover:bg-ink/90 shadow-[0_1px_2px_rgb(13_17_27/0.16)]",
        secondary:
          "bg-paper text-ink border border-line-strong hover:bg-sunken",
        accent: "bg-accent text-white hover:bg-accent-ink",
        ghost: "text-muted hover:text-ink hover:bg-sunken",
        quiet: "text-ink hover:bg-sunken",
        danger: "bg-paper text-[#b42318] border border-[#f3d3d0] hover:bg-[#fdf3f2]",
      },
      size: {
        sm: "h-8 px-3.5 text-[13px] rounded-pill",
        md: "h-10 px-5 text-sm rounded-pill",
        lg: "h-12 px-7 text-[15px] rounded-pill",
        icon: "size-9 rounded-pill",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
