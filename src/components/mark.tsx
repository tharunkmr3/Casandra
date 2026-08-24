import { cn } from "@/lib/utils";

/**
 * The Folio mark: two stacked leaves of a document, the lower one offset —
 * a folio is a single sheet folded to make two leaves.
 */
export function Mark({
  className,
  showWordmark = true,
}: {
  className?: string;
  showWordmark?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg
        width="22"
        height="22"
        viewBox="0 0 22 22"
        fill="none"
        aria-hidden
        className="shrink-0"
      >
        <rect
          x="3.25"
          y="1.75"
          width="12"
          height="15.5"
          rx="3"
          className="fill-none stroke-ink"
          strokeWidth="1.7"
        />
        <path
          d="M6.75 20.25h8a3 3 0 0 0 3-3V6.5"
          className="stroke-ink"
          strokeWidth="1.7"
          strokeLinecap="round"
          opacity="0.38"
        />
      </svg>
      {showWordmark ? (
        <span className="font-display text-[17px] font-semibold tracking-[-0.035em] text-ink">
          Folio
        </span>
      ) : null}
    </span>
  );
}
