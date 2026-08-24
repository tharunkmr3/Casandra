import Link from "next/link";
import {
  ArrowRight,
  Boxes,
  Check,
  FileCheck2,
  Layers,
  Link2,
  Plus,
  Sparkles,
  Target,
} from "lucide-react";
import { Mark } from "@/components/mark";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LiveDemo } from "@/components/marketing/live-demo";
import {
  EditorVisual,
  LayersVisual,
  RankingVisual,
  TintFrame,
  VaultVisual,
} from "@/components/marketing/visuals";
import { BEHAVIOR_LIST } from "@/lib/engine/behaviors";
import { cn } from "@/lib/utils";

const BEHAVIOR_TINTS: Record<string, { chip: string; dot: string }> = {
  executive: { chip: "bg-lilac-wash text-lilac-ink", dot: "bg-lilac-ink" },
  designer: { chip: "bg-blue-wash text-blue-ink", dot: "bg-blue-ink" },
  engineer: { chip: "bg-mint-wash text-mint-ink", dot: "bg-mint-ink" },
  founder: { chip: "bg-peach-wash text-peach-ink", dot: "bg-peach-ink" },
};

export default function Landing() {
  return (
    <div className="flex min-h-dvh flex-col">
      {/* ================= nav ================= */}
      <header className="sticky top-0 z-50 px-4 pt-4">
        <nav className="mx-auto flex h-14 w-full max-w-[1080px] items-center gap-6 rounded-pill border border-line bg-paper/90 px-5 shadow-card backdrop-blur-md">
          <Link href="/">
            <Mark />
          </Link>

          <div className="hidden items-center gap-1 md:flex">
            <NavItem href="#how">How it works</NavItem>
            <NavItem href="#behaviors">Behaviors</NavItem>
            <NavItem href="#layers">Two layers</NavItem>
            <NavItem href="#faq">FAQ</NavItem>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/sign-in">Log in</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/sign-in">Start free</Link>
            </Button>
          </div>
        </nav>
      </header>

      <main className="flex-1">
        {/* ================= hero ================= */}
        <section className="relative overflow-hidden px-5 pt-20 pb-14 text-center sm:pt-24">
          {/* soft colour behind the headline */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[560px]"
            style={{
              background:
                "radial-gradient(58% 52% at 50% 0%, #dbe8ff 0%, rgba(219,232,255,0) 72%), " +
                "radial-gradient(34% 40% at 84% 10%, #fbdcea 0%, rgba(251,220,234,0) 72%), " +
                "radial-gradient(32% 38% at 14% 14%, #d5f2e2 0%, rgba(213,242,226,0) 72%)",
            }}
          />

          <div className="relative z-10">

          <Badge variant="accent" size="md" className="mb-6">
            <Sparkles className="size-3" />
            One vault. A different resume for every role.
          </Badge>

          <h1 className="mx-auto max-w-[16ch] text-[clamp(2.6rem,7vw,4.5rem)]">
            Your career, beautifully presented
          </h1>

          <p className="mx-auto mt-5 max-w-[54ch] text-[16px] leading-relaxed text-muted sm:text-[17px]">
            Folio keeps every achievement, metric and project in one Career
            Vault, then composes the strongest resume for the specific job
            you&rsquo;re applying to. Immaculate for people. Boring for parsers.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button size="lg" asChild>
              <Link href="/sign-in">
                Build my Folio
                <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button variant="secondary" size="lg" asChild>
              <a href="#how">See it compose</a>
            </Button>
          </div>

          {/* colour-chip capability row, in the spirit of Acctual's fee row */}
          <div className="mt-9 flex flex-wrap items-center justify-center gap-x-7 gap-y-3">
            {[
              ["Five layout behaviors", "text-blue-ink", "bg-blue-wash"],
              ["Two layers, one source", "text-lilac-ink", "bg-lilac-wash"],
              ["Layout, never content", "text-mint-ink", "bg-mint-wash"],
            ].map(([label, ink, wash]) => (
              <span
                key={label}
                className={cn("inline-flex items-center gap-2 text-[13.5px] font-medium", ink)}
              >
                <span className={cn("grid size-5 place-items-center rounded-pill", wash)}>
                  <Check className="size-3" />
                </span>
                {label}
              </span>
            ))}
          </div>
          </div>
        </section>

        {/* ================= live demo ================= */}
        <section id="how" className="scroll-mt-24 px-5 pb-20">
          <div className="mx-auto max-w-[880px]">
            <LiveDemo />
          </div>
        </section>

        {/* ================= pull quote ================= */}
        <section className="border-y border-line bg-paper px-5 py-20">
          <figure className="mx-auto max-w-[760px] text-center">
            <blockquote className="text-[clamp(1.4rem,3.2vw,2.05rem)] font-display font-semibold leading-[1.25] tracking-[-0.03em] text-ink">
              &ldquo;Most builders ask what your resume should look like. The
              better question is what your career can actually prove.&rdquo;
            </blockquote>
            <figcaption className="mt-5 text-[13px] text-faint">
              The idea Folio is built on
            </figcaption>
          </figure>
        </section>

        {/* ================= four colored cards ================= */}
        <section className="px-5 py-24">
          <div className="mx-auto max-w-[1080px]">
            <div className="mx-auto max-w-[54ch] text-center">
              <SectionLabel tint="mint">Why it&rsquo;s different</SectionLabel>
              <h2 className="mt-4 text-[clamp(1.9rem,4vw,2.8rem)]">
                A resume that works harder than a template
              </h2>
            </div>

            <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <FeatureCard
                tint="blue"
                icon={<Boxes className="size-4" />}
                title="Career Vault"
                body="Every achievement, metric and project in one place — stored as structured evidence, not as sentences."
              />
              <FeatureCard
                tint="lilac"
                icon={<Target className="size-4" />}
                title="Targeted selection"
                body="Paste a posting. Folio ranks your evidence against it and shows you exactly why each line earned its spot."
              />
              <FeatureCard
                tint="pink"
                icon={<Sparkles className="size-4" />}
                title="Composition, not filling"
                body="Layout behaviors decide weighting, page budget and what surfaces. The default is already right."
              />
              <FeatureCard
                tint="mint"
                icon={<Layers className="size-4" />}
                title="Two layers"
                body="A share link for humans and a clean semantic document for parsers — one composition, two ways out."
              />
            </div>
          </div>
        </section>

        {/* ================= three colored panels ================= */}
        <section className="border-t border-line bg-paper px-5 py-24">
          <div className="mx-auto max-w-[1080px]">
            <div className="max-w-[62ch]">
              <SectionLabel tint="peach">The landscape</SectionLabel>
              <h2 className="mt-4 text-[clamp(1.9rem,4vw,2.8rem)]">
                Everything else is one of three things
              </h2>
              <p className="mt-4 text-[16px] leading-relaxed text-muted">
                And none of them change what the document fundamentally is: a
                form you fill in, then hope parses.
              </p>
            </div>

            <div className="mt-10 grid gap-4 md:grid-cols-3">
              <ComparePanel
                tint="blue"
                kicker="Template marketplaces"
                title="500 templates, one problem"
                body="More layouts does not help you decide which six lines of your career matter for this job."
              />
              <ComparePanel
                tint="pink"
                kicker="ATS optimisers"
                title="Keyword stuffing"
                body="Matching a posting's vocabulary is not the same as selecting the evidence that proves you can do the work."
              />
              <ComparePanel
                tint="lilac"
                kicker="AI rewriters"
                title="Improve this bullet ✨"
                body="Rewording a vague claim makes it sound better. It does not make it true, checkable, or specific."
              />
            </div>

            <div className="mt-8 flex items-start gap-3 rounded-card border border-line bg-mint-wash p-5">
              <span className="grid size-8 shrink-0 place-items-center rounded-pill bg-paper">
                <Check className="size-4 text-mint-ink" />
              </span>
              <p className="text-[14.5px] leading-relaxed text-mint-ink">
                <strong className="font-semibold">Folio takes the other route.</strong>{" "}
                Write your career down once as evidence, and let every
                application compose itself from that — beautiful for the person
                reading it, plain for the machine parsing it.
              </p>
            </div>
          </div>
        </section>

        {/* ================= alternating feature rows ================= */}
        <section className="px-5 py-24">
          <div className="mx-auto max-w-[1080px] space-y-6">
            <FeatureRow
              tint="butter"
              kicker="The Career Vault"
              title="Write it down once"
              body="Achievements, metrics, projects, promotions and open source — all in one place. Every resume you ever make selects from it, so nothing good gets forgotten between job searches."
              visual={<VaultVisual />}
            />

            <FeatureRow
              reverse
              tint="pink"
              kicker="The career editor"
              title="Not “improve this bullet with AI”"
              body="Vague work becomes credible evidence by being interrogated, not reworded. Impact, ownership, scope and timeframe are separate fields — so Folio knows exactly which one your claim is missing, and asks for it."
              visual={<EditorVisual />}
            />

            <FeatureRow
              tint="blue"
              kicker="Targeted composition"
              title="It picks your six best lines for this job"
              body="Paste the posting. Every achievement is scored on relevance, evidence strength, recency, ownership and fit — and the composer shows you the reasoning, so the ranking is never a black box."
              visual={<RankingVisual />}
            />

            <FeatureRow
              reverse
              tint="mint"
              kicker="One artifact"
              title="Stop trading beauty for parseability"
              body="The share link and the PDF are the same document, composed once. The link is responsive and instant to send; the download is one column of plain semantic text. Neither is a second draft of the other."
              visual={<LayersVisual />}
            />
          </div>
        </section>

        {/* ================= behaviors ================= */}
        <section
          id="behaviors"
          className="scroll-mt-24 border-t border-line bg-paper px-5 py-24"
        >
          <div className="mx-auto max-w-[1080px]">
            <div className="max-w-[62ch]">
              <SectionLabel tint="lilac">Layout behaviors</SectionLabel>
              <h2 className="mt-4 text-[clamp(1.9rem,4vw,2.8rem)]">
                You don&rsquo;t pick Template #27
              </h2>
              <p className="mt-4 text-[16px] leading-relaxed text-muted">
                You pick how you want your career perceived. A behavior changes
                what the engine weights, how much of the page each section
                earns, and which supporting material surfaces at all — from the
                same vault.
              </p>
            </div>

            <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {BEHAVIOR_LIST.filter((b) => b.id !== "generalist").map((b) => {
                const t = BEHAVIOR_TINTS[b.id];
                return (
                  <div
                    key={b.id}
                    className="rounded-card border border-line bg-canvas p-5 transition-shadow hover:shadow-card"
                  >
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-pill px-2.5 py-1 text-[11.5px] font-medium",
                        t.chip,
                      )}
                    >
                      <span className={cn("size-1.5 rounded-full", t.dot)} />
                      {b.name}
                    </span>
                    <h3 className="mt-3 text-[15px]">{b.tagline}</h3>
                    <p className="mt-2 text-[13px] leading-relaxed text-muted">
                      {b.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================= two layers ================= */}
        <section id="layers" className="scroll-mt-24 px-5 py-24">
          <div className="mx-auto max-w-[1080px]">
            <div className="max-w-[62ch]">
              <SectionLabel tint="blue">One artifact, two layers</SectionLabel>
              <h2 className="mt-4 text-[clamp(1.9rem,4vw,2.8rem)]">
                Send a link. Attach a PDF. Same source.
              </h2>
            </div>

            <div className="mt-10 grid gap-4 md:grid-cols-2">
              <LayerCard
                tint="blue"
                icon={<Link2 className="size-4" />}
                title="The human layer"
                sub="folio.app/r/you/stripe"
                points={[
                  "An immaculate one-page resume, first impression intact.",
                  "Reads identically to the PDF — no surprises between the two.",
                  "Live the moment it exists, and always current.",
                  "Responsive, fast, and yours to send.",
                ]}
              />
              <LayerCard
                tint="mint"
                icon={<FileCheck2 className="size-4" />}
                title="The ATS layer"
                sub="the download"
                points={[
                  "One column. No tables, no text boxes, no sidebars.",
                  "Real headings and real list items a parser can walk.",
                  "Selectable text — never an image of a resume.",
                  "Deliberately, reassuringly boring.",
                ]}
              />
            </div>
          </div>
        </section>

        {/* ================= faq ================= */}
        <section
          id="faq"
          className="scroll-mt-24 border-t border-line bg-paper px-5 py-24"
        >
          <div className="mx-auto max-w-[820px]">
            <h2 className="text-[clamp(1.9rem,4vw,2.8rem)]">
              Questions worth asking
            </h2>

            <div className="mt-8 divide-y divide-line border-y border-line">
              {[
                [
                  "Will a fancy resume break the ATS?",
                  "That worry is the reason Folio has two layers. The download is a single column of plain semantic text — real headings, real list items, no tables, no text boxes, no images of text. The interactive version only exists on the share link, where a human is reading it.",
                ],
                [
                  "Is this just an AI resume writer?",
                  "No. The composition engine is deterministic TypeScript — scoring, selection and bullet compilation all run without a model, which is why the preview recomposes on every keystroke. AI is useful at the edges, like pulling evidence out of a resume you paste in, but the document itself is compiled from your structured data.",
                ],
                [
                  "What makes the Career Vault different from a master resume?",
                  "A master resume is still prose you copy from. The vault stores each achievement as fields — impact, baseline, reach, ownership, team size, timeframe, tags. That is what lets Folio rank it against a specific posting and recompile it differently for every application.",
                ],
                [
                  "Do I have to write everything up front?",
                  "No. Add one achievement and Folio will tell you what it is missing and what each answer is worth. The vault gets stronger as you use it, which is the point — it is meant to outlast any single job search.",
                ],
                [
                  "What happens to a link after I edit my resume?",
                  "It updates. There is no publish step — every resume gets its URL the moment you create it and stays live, so a link you sent last week always shows the current composition. Each application has its own resume and its own link, so tightening one never touches another.",
                ],
              ].map(([q, a]) => (
                <details key={q} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center gap-4 text-[15px] font-medium text-ink [&::-webkit-details-marker]:hidden">
                    {q}
                    <Plus className="ml-auto size-4 shrink-0 text-faint transition-transform group-open:rotate-45" />
                  </summary>
                  <p className="mt-3 max-w-[70ch] text-[14px] leading-relaxed text-muted">
                    {a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ================= cta ================= */}
        <section className="px-5 py-24">
          <div
            className="mx-auto max-w-[1080px] overflow-hidden rounded-card border border-line px-8 py-16 text-center"
            style={{
              background:
                "linear-gradient(160deg, #eef3ff 0%, #f6efff 42%, #fdeef4 72%, #e7f7ee 100%)",
            }}
          >
            <h2 className="mx-auto max-w-[18ch] text-[clamp(1.9rem,4vw,3rem)]">
              Write your career down once
            </h2>
            <p className="mx-auto mt-4 max-w-[48ch] text-[15px] leading-relaxed text-muted">
              Then let every application draw from it. Resume, share link, cover
              letter and bio — all composed from the same source.
            </p>
            <div className="mt-8">
              <Button size="lg" asChild>
                <Link href="/sign-in">
                  Start your vault
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
            <p className="mt-4 text-[12.5px] text-faint">
              Free while you build it. No card, no template gallery.
            </p>
          </div>
        </section>
      </main>

      {/* ================= footer ================= */}
      <footer className="border-t border-line bg-paper px-5 py-14">
        <div className="mx-auto grid w-full max-w-[1080px] gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <Mark />
            <p className="mt-3 max-w-[30ch] text-[13px] leading-relaxed text-muted">
              The professional identity system for your career.
            </p>
          </div>

          <FooterCol
            title="Product"
            links={[
              ["How it works", "#how"],
              ["Layout behaviors", "#behaviors"],
              ["Two layers", "#layers"],
              ["FAQ", "#faq"],
            ]}
          />
          <FooterCol
            title="App"
            links={[
              ["Editor", "/compose"],
              ["Sign in", "/sign-in"],
            ]}
          />
          <FooterCol
            title="Example"
            links={[["A published Folio", "/r/tharun/stripe"]]}
          />
        </div>

        <div className="mx-auto mt-12 flex w-full max-w-[1080px] flex-wrap items-center gap-3 border-t border-line pt-6">
          <p className="text-[12.5px] text-faint">
            © {new Date().getFullYear()} Folio
          </p>
          <p className="ml-auto text-[12.5px] text-faint">
            Your career, beautifully presented.
          </p>
        </div>
      </footer>
    </div>
  );
}

/* ========================================================================== */

function NavItem({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      className="rounded-pill px-3 py-1.5 text-[13.5px] text-muted transition-colors hover:bg-sunken hover:text-ink"
    >
      {children}
    </a>
  );
}

const TINT_CHIP: Record<string, string> = {
  blue: "bg-blue-wash text-blue-ink",
  lilac: "bg-lilac-wash text-lilac-ink",
  pink: "bg-pink-wash text-pink-ink",
  mint: "bg-mint-wash text-mint-ink",
  peach: "bg-peach-wash text-peach-ink",
  butter: "bg-butter-wash text-butter-ink",
};

function SectionLabel({
  tint,
  children,
}: {
  tint: keyof typeof TINT_CHIP;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-pill px-3 py-1.5 text-[12px] font-medium",
        TINT_CHIP[tint],
      )}
    >
      {children}
    </span>
  );
}

function FeatureCard({
  tint,
  icon,
  title,
  body,
}: {
  tint: keyof typeof TINT_CHIP;
  icon: React.ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="rounded-card border border-line bg-paper p-5 shadow-card transition-shadow hover:shadow-lift">
      <span
        className={cn(
          "grid size-9 place-items-center rounded-pill",
          TINT_CHIP[tint],
        )}
      >
        {icon}
      </span>
      <h3 className="mt-4 text-[15px]">{title}</h3>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">{body}</p>
    </div>
  );
}

function ComparePanel({
  tint,
  kicker,
  title,
  body,
}: {
  tint: keyof typeof TINT_CHIP;
  kicker: string;
  title: string;
  body: string;
}) {
  const wash = {
    blue: "bg-blue-wash", lilac: "bg-lilac-wash", pink: "bg-pink-wash",
    mint: "bg-mint-wash", peach: "bg-peach-wash", butter: "bg-butter-wash",
  }[tint];

  return (
    <div className={cn("rounded-card p-6", wash)}>
      <div className="text-[11.5px] font-medium uppercase tracking-[0.09em] opacity-60">
        {kicker}
      </div>
      <h3 className="mt-2.5 text-[17px]">{title}</h3>
      <p className="mt-2.5 text-[13.5px] leading-relaxed text-ink/70">{body}</p>
    </div>
  );
}

function FeatureRow({
  tint,
  kicker,
  title,
  body,
  visual,
  reverse,
}: {
  tint: "blue" | "lilac" | "pink" | "mint" | "peach" | "butter";
  kicker: string;
  title: string;
  body: string;
  visual: React.ReactNode;
  reverse?: boolean;
}) {
  return (
    <div className="grid items-center gap-8 rounded-card border border-line bg-paper p-6 shadow-card lg:grid-cols-2 lg:gap-12 lg:p-8">
      <div className={cn(reverse && "lg:order-2")}>
        <SectionLabel tint={tint}>{kicker}</SectionLabel>
        <h3 className="mt-4 text-[clamp(1.5rem,3vw,2.05rem)]">{title}</h3>
        <p className="mt-3.5 max-w-[52ch] text-[15px] leading-relaxed text-muted">
          {body}
        </p>
      </div>

      <TintFrame tint={tint} className={cn(reverse && "lg:order-1")}>
        {visual}
      </TintFrame>
    </div>
  );
}

function LayerCard({
  tint,
  icon,
  title,
  sub,
  points,
}: {
  tint: keyof typeof TINT_CHIP;
  icon: React.ReactNode;
  title: string;
  sub: string;
  points: string[];
}) {
  return (
    <div className="rounded-card border border-line bg-paper p-6 shadow-card">
      <div className="flex items-center gap-2.5">
        <span
          className={cn("grid size-9 place-items-center rounded-pill", TINT_CHIP[tint])}
        >
          {icon}
        </span>
        <div>
          <h3 className="text-[16px]">{title}</h3>
          <p className="text-[12px] text-faint">{sub}</p>
        </div>
      </div>

      <ul className="mt-5 space-y-2.5">
        {points.map((p) => (
          <li key={p} className="flex gap-2.5 text-[13.5px] leading-relaxed text-muted">
            <Check className="mt-0.5 size-3.5 shrink-0 text-faint" />
            {p}
          </li>
        ))}
      </ul>
    </div>
  );
}

function FooterCol({
  title,
  links,
}: {
  title: string;
  links: [string, string][];
}) {
  return (
    <div>
      <h4 className="text-[12px] font-semibold uppercase tracking-[0.09em] text-faint">
        {title}
      </h4>
      <ul className="mt-3 space-y-2">
        {links.map(([label, href]) => (
          <li key={label}>
            <Link
              href={href}
              className="text-[13.5px] text-muted transition-colors hover:text-ink"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
