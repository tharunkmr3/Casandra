import { cn } from "@/lib/utils";

/** A small ring showing how completely an achievement is evidenced. */
export function StrengthRing({
  value,
  size = 34,
}: {
  value: number;
  size?: number;
}) {
  const stroke = 3;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const tone =
    value >= 85 ? "text-positive" : value >= 60 ? "text-accent" : "text-warn";

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          className="stroke-line-strong"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * value) / 100}
          className={cn("transition-[stroke-dashoffset] duration-500", tone)}
          stroke="currentColor"
        />
      </svg>
      <span className="tabular absolute inset-0 grid place-items-center font-display text-[10px] font-semibold text-ink">
        {value}
      </span>
    </div>
  );
}

export function StrengthBar({ value }: { value: number }) {
  const tone =
    value >= 85 ? "bg-positive" : value >= 60 ? "bg-accent" : "bg-warn";
  return (
    <div className="h-1 w-full overflow-hidden rounded-pill bg-line-strong">
      <div
        className={cn("h-full rounded-pill transition-[width] duration-500", tone)}
        style={{ width: `${value}%` }}
      />
    </div>
  );
}
