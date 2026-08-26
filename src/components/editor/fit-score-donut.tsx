import { cn } from "@/lib/utils";

export function FitScoreDonut({ score, compact = false, decorative = false }: { score: number; compact?: boolean; decorative?: boolean }) {
  const value = Math.max(0, Math.min(100, Math.round(score)));
  return <span role={decorative ? undefined : "img"} aria-hidden={decorative || undefined} aria-label={decorative ? undefined : `Fit score ${value} out of 100`} className={cn("relative grid shrink-0 place-items-center rounded-full bg-white", compact ? "size-[19px]" : "size-20 shadow-[0_1px_5px_rgb(13_17_27/0.1)]")}>
    <svg viewBox="0 0 24 24" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
      <circle cx="12" cy="12" r="9" pathLength="100" fill="none" stroke="currentColor" strokeWidth={compact ? 2 : 1.8} className="text-n92" />
      <circle cx="12" cy="12" r="9" pathLength="100" fill="none" stroke="currentColor" strokeWidth={compact ? 2 : 1.8} strokeLinecap="round" strokeDasharray={`${value} 100`} className="text-brand" />
    </svg>
    <span className={cn("relative font-semibold leading-none tabular-nums text-content", compact ? "text-[7px]" : "text-[17px]")} aria-hidden="true">{value}</span>
  </span>;
}
