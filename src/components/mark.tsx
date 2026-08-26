import Image from "next/image";
import { cn } from "@/lib/utils";

/** Shared Northstar brand artwork for marketing, product and published pages. */
export function Mark({
  className,
  showWordmark = true,
}: {
  className?: string;
  showWordmark?: boolean;
}) {
  return (
    <span className={cn("inline-flex shrink-0 items-center", className)}>
      <Image
        src={showWordmark ? "/logo.svg" : "/logo_icon.svg"}
        alt={showWordmark ? "Northstar" : ""}
        width={showWordmark ? 197 : 30}
        height={30}
        unoptimized
        draggable={false}
        className={cn(
          "brand-logo block shrink-0 w-auto",
          showWordmark ? "h-[22px]" : "size-[22px]",
        )}
      />
    </span>
  );
}
