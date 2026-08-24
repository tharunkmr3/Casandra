import { Check, FileText, Globe, Pin, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The visuals in the feature rows are real product surfaces rebuilt at small
 * scale rather than flat illustrations, so the marketing page shows what the
 * app actually looks like.
 */

export function TintFrame({
  tint,
  className,
  children,
}: {
  tint: "blue" | "lilac" | "pink" | "mint" | "peach" | "butter";
  className?: string;
  children: React.ReactNode;
}) {
  const bg = {
    blue: "bg-blue-wash",
    lilac: "bg-lilac-wash",
    pink: "bg-pink-wash",
    mint: "bg-mint-wash",
    peach: "bg-peach-wash",
    butter: "bg-butter-wash",
  }[tint];

  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-card p-6 sm:p-10",
        bg,
        className,
      )}
    >
      {children}
    </div>
  );
}

/* --- 1. the career editor asking for what is missing --- */
export function EditorVisual() {
  return (
    <div className="w-full max-w-[420px] rounded-card border border-line bg-paper p-5 shadow-lift">
      <p className="text-[13.5px] text-ink">Designed checkout redesign.</p>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="text-[12px] text-faint">Missing:</span>
        {[
          ["What changed, in a number?", "+34"],
          ["How many people?", "+14"],
          ["What was it before?", "+12"],
        ].map(([q, w]) => (
          <span
            key={q}
            className="inline-flex items-center gap-1 rounded-pill border border-dashed border-line-strong bg-paper px-2.5 py-1 text-[11.5px] font-medium text-muted"
          >
            {q}
            <span className="tabular text-positive">{w}</span>
          </span>
        ))}
      </div>

      <div className="mt-4 flex items-center gap-2 border-t border-line pt-4">
        <span className="grid size-7 shrink-0 place-items-center rounded-pill bg-mint-wash">
          <Check className="size-3.5 text-mint-ink" />
        </span>
        <span className="text-[12px] text-muted">
          Answers are stored as fields, not prose.
        </span>
      </div>
    </div>
  );
}

/* --- 2. evidence ranked against a posting --- */
export function RankingVisual() {
  const rows = [
    { score: 97, text: "Cut contribution-change support tickets", why: "Matches interaction design · Quantified", on: true },
    { score: 95, text: "Rebuilt retirement enrollment end to end", why: "Matches user research · Fully evidenced", on: true },
    { score: 88, text: "Shipped the card disputes experience", why: "Matches payments · You led it", on: true },
    { score: 54, text: "Designed a remote patient monitoring app", why: "Older work · Thin match", on: false },
  ];

  return (
    <div className="w-full max-w-[440px] rounded-card border border-line bg-paper p-4 shadow-lift">
      <div className="mb-3 flex items-baseline justify-between px-1">
        <span className="text-[12.5px] font-semibold text-ink">Evidence</span>
        <span className="tabular text-[11.5px] text-faint">3 of 4 on the page</span>
      </div>

      <ul className="space-y-1.5">
        {rows.map((r) => (
          <li
            key={r.score}
            className={cn(
              "flex items-start gap-2.5 rounded-well border p-2.5",
              r.on ? "border-line bg-paper" : "border-line bg-sunken opacity-60",
            )}
          >
            <span className="tabular w-7 shrink-0 font-display text-[14px] font-semibold text-ink">
              {r.score}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[12px] leading-snug text-ink">{r.text}</span>
              <span className="mt-0.5 block text-[11px] text-faint">{r.why}</span>
            </span>
            <span
              className={cn(
                "grid size-5 shrink-0 place-items-center rounded-pill",
                r.on ? "bg-ink text-white" : "bg-line-strong text-faint",
              )}
            >
              <Pin className="size-2.5" />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* --- 3. the two layers, side by side --- */
export function LayersVisual() {
  return (
    <div className="grid w-full max-w-[460px] gap-3 sm:grid-cols-2">
      <div className="rounded-card border border-line bg-paper p-4 shadow-lift">
        <span className="inline-flex items-center gap-1.5 rounded-pill bg-blue-wash px-2.5 py-1 text-[11px] font-medium text-blue-ink">
          <Globe className="size-3" />
          Human
        </span>
        {/* The link: same document, delivered as a page you can send. */}
        <div className="mt-3">
          <div className="flex items-center gap-1 rounded-pill bg-sunken px-2 py-1">
            <span className="size-1 rounded-full bg-line-strong" />
            <span className="h-1 w-2/3 rounded-pill bg-line-strong" />
          </div>
          <div className="mt-2.5 space-y-1.5">
            <div className="h-1.5 w-3/4 rounded-pill bg-ink/85" />
            <div className="h-1 w-1/2 rounded-pill bg-line-strong" />
            <div className="mt-2 h-1 w-full rounded-pill bg-line-strong" />
            <div className="h-1 w-11/12 rounded-pill bg-line-strong" />
            <div className="h-1 w-full rounded-pill bg-line-strong" />
            <div className="h-1 w-5/6 rounded-pill bg-line-strong" />
          </div>
        </div>
      </div>

      <div className="rounded-card border border-line bg-paper p-4 shadow-lift">
        <span className="inline-flex items-center gap-1.5 rounded-pill bg-sunken px-2.5 py-1 text-[11px] font-medium text-muted">
          <FileText className="size-3" />
          ATS
        </span>
        <div className="mt-3 space-y-1.5">
          <div className="h-1.5 w-3/4 rounded-pill bg-ink/85" />
          <div className="h-1 w-1/2 rounded-pill bg-line-strong" />
          <div className="mt-3 space-y-1.5">
            {[
              "w-full", "w-11/12", "w-full", "w-4/5", "w-full", "w-3/4",
            ].map((w, i) => (
              <div key={i} className={cn("h-1 rounded-pill bg-line-strong", w)} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* --- the "one vault, many resumes" fan --- */
export function VaultVisual() {
  const targets = [
    { name: "Stripe", tint: "bg-blue-wash text-blue-ink", behavior: "Product Designer" },
    { name: "Ramp", tint: "bg-lilac-wash text-lilac-ink", behavior: "Executive" },
    { name: "Vercel", tint: "bg-mint-wash text-mint-ink", behavior: "Engineer" },
  ];

  return (
    <div className="w-full max-w-[440px]">
      <div className="rounded-card border border-line bg-paper p-4 shadow-lift">
        <div className="flex items-center gap-2">
          <Sparkles className="size-3.5 text-accent" />
          <span className="text-[12.5px] font-semibold text-ink">Career Vault</span>
          <span className="tabular ml-auto text-[11.5px] text-faint">
            24 items · avg 88
          </span>
        </div>
        <div className="mt-3 grid grid-cols-6 gap-1">
          {Array.from({ length: 24 }).map((_, i) => (
            <div
              key={i}
              className={cn(
                "h-5 rounded-[5px]",
                i % 7 === 0
                  ? "bg-mint-wash"
                  : i % 5 === 0
                    ? "bg-blue-wash"
                    : i % 4 === 0
                      ? "bg-lilac-wash"
                      : "bg-sunken",
              )}
            />
          ))}
        </div>
      </div>

      <div className="mx-auto my-2 h-5 w-px bg-line-strong" />

      <div className="grid grid-cols-3 gap-2">
        {targets.map((t) => (
          <div
            key={t.name}
            className="rounded-well border border-line bg-paper p-2.5 shadow-card"
          >
            <span
              className={cn(
                "inline-block rounded-pill px-2 py-0.5 text-[10.5px] font-medium",
                t.tint,
              )}
            >
              {t.name}
            </span>
            <div className="mt-2 space-y-1">
              <div className="h-1 w-full rounded-pill bg-line-strong" />
              <div className="h-1 w-4/5 rounded-pill bg-line-strong" />
              <div className="h-1 w-full rounded-pill bg-line-strong" />
            </div>
            <div className="mt-2 text-[10px] text-faint">{t.behavior}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
