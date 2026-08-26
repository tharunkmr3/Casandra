# Folio

**Your career, beautifully presented.**

Folio is not a resume builder with nicer templates. It keeps everything you have
ever done in a **Career Vault** as structured evidence, then *composes* the
strongest resume for a specific job — and publishes it as two layers from one
source: an interactive link for humans, and a deliberately boring document for
parsers.

---

## The three ideas

**1. An achievement is evidence, not a sentence.**
Impact, ownership, scope, baseline and timeframe are separate columns. Because
the data is structured, the engine can rank it against a target role and
recompile the same achievement differently for every application.

**2. You don't pick a template, you pick a reading of your career.**
`executive`, `designer`, `engineer`, `founder`, `generalist`. A layout behavior
changes ranking weights, per-section page budget and which supporting material
surfaces at all — not fonts and colours.

**3. One artifact, two layers.**
The share link and the PDF are the same DOM. Every interactive affordance is
`.no-print`, so printing collapses to one column of semantic text with real
headings and real list items.

---

## Running it

Requires Node 20+, Docker, and the Supabase CLI.

```bash
npm install
```

Start the local database (this project uses ports `553xx` to avoid clashing with
other local Supabase projects):

```bash
supabase start
```

Apply the schema and seed the demo vault:

```bash
supabase db reset
```

Run the app:

```bash
npm run dev
```

Open http://localhost:3000 and sign in with:

| Email            | Password   |
| ---------------- | ---------- |
| `demo@folio.app` | `folio123` |

Local service URLs: app `:3000`, API `:55321`, database `:55322`,
Studio `:55323`, Mailpit `:55324`.

If `supabase start` reports a port clash, change the ports in
`supabase/config.toml` and update `.env.local` to match.

---

## What to look at

| Path                        | What it is                                             |
| --------------------------- | ------------------------------------------------------ |
| `/`                         | Marketing site; the demo runs the real engine in-browser |
| `/vault`                    | The Career Vault and the career editor                  |
| `/compose/[id]`             | The editor — three panes, live recomposition            |
| `/r/[handle]/[slug]`        | The public share link (try `/r/tharun/stripe`)          |

The editor is a three-pane surface: a sections tree on the left, the document
on a canvas in the middle, and a property inspector on the right.

- **Left** — reorder sections by dragging, hide them with the eye, and drill
  into a role or project to inspect just its evidence.
- **Middle** — the page, a Human/ATS layer toggle, and a floating toolbar for
  resume, layout behavior, font and background.
- **Right** — the target (company, role, pasted posting) plus whatever the tree
  selection is, from profile fields to ranked evidence.

Paste a job description and watch the evidence re-rank with visible reasons,
then switch behaviors and watch the page restructure. Hit **PDF** (or **⌘P**)
for the ATS layer.

---

## Architecture

```
src/lib/engine/
  behaviors.ts   layout behaviors — weights, page budgets, skill grouping
  compose.ts     target parsing, scoring, bullet compilation, composition
src/lib/
  types.ts       domain types, including the composed snapshot shape
  vault.ts       data access
supabase/migrations/
  ...career_vault.sql    schema, evidence-strength function, RLS
  ...public_handle.sql   denormalised handle for public share links
```

**The engine is pure, deterministic TypeScript.** No model call sits between
your data and the page, which is why the composer can recompose on every
keystroke and why the marketing site can run the real engine client-side. AI is
useful at the *edges* here — extracting evidence from a pasted resume, or
suggesting phrasing — but the composition itself is a compiler.

### Bullet compilation

Structured fields are assembled into an ATS-safe line, with clauses appended in
priority order and dropped when the line exceeds the behavior's character
budget — so the most valuable information always survives the trim:

```
Rebuilt retirement enrollment end to end, lifting enrollment completion 31%
(from 38% to 69%) for 4.1M retirement participants; led a team of 9 over three
quarters.
```

### Evidence strength

Scored 0–100 from which dimensions are actually filled in — a metric is worth
34, a baseline 12, reach 14, and so on. The same function exists in SQL
(`achievement_strength`) and TypeScript (`evidenceStrength`) so the UI can
preview instantly without a round trip. The gaps drive the career editor: rather
than "improve this bullet with AI", it asks *"What changed, in a number?"* and
stores the answer as a field.

### Security model

Every vault table is owner-only under RLS. Publishing freezes the composition
into `resumes.composed`, and the public page reads **only** that column — so a
share link never opens a door onto the rest of the vault. The handle is
denormalised onto `resumes` (via trigger) precisely so the public route never
has to read `profiles`.

Verified: an anonymous caller against the REST API gets `[]` from
`achievements`, `profiles`, `roles`, `recommendations` and `evidence`, and sees
only published rows in `resumes`.

---

## Notable design decisions

- **Two design systems, on purpose.** The marketing site uses the Acctual
  language — Open Runde at `-3%` tracking, `#F7FAFC` canvas, 100px pills, 16px
  cards, pastel panels. The editor is a dense tool: 12px Inter, a neutral grey
  scale, 4–6px radii and a single blue (`#3b82f6`) for selection, built from the
  Figma. Marketing tokens are prefixed by role (`canvas`, `ink`, `accent`);
  editor tokens map 1:1 to the Figma variables (`n10`…`n100`, `sel`, `brand`).
- **Google Sans is substituted with Inter** in the editor — Google Sans is not
  freely licensed, and Inter matches its metrics closely at 12px.
- **Colour lives in soft tinted panels**, not in type or chrome. Six washes
  (`blue`, `lilac`, `pink`, `mint`, `peach`, `butter`) each pair with an ink dark
  enough to stay readable on them, and every layout behavior owns one so it is
  recognisable at a glance across the marketing site and the app.
- **Publishing is a snapshot, not a live view.** Edits after publishing do not
  silently change a link a recruiter already has. The composer detects the drift
  and offers *Republish*.
- **Page budget is estimated, not enforced.** The composer warns when a
  composition runs past one page rather than silently truncating.

### Templates

Templates are **layout, never content** — which is what lets them exist without
turning Folio into a template marketplace. A *document template* is a named set
of section sub-templates, and each section additionally has its own variants, so
Profile can be Split while Experience stays Standard. Every variant is single
column with real headings and real list items, so the ATS guarantee holds
whichever you pick.

Registry lives in `src/lib/templates.ts`; the browser (⌘ via the toolbar) has a
Documents tab and a Sections tab, with wireframe previews drawn from the variant
itself rather than screenshots, so they cannot drift from what renders.

### The canvas

The document is directly editable. Click a block to select it, drag the blue
handles to set its width (floored at 40%) or the space beneath it, and use
`↑`/`↓` to walk blocks with `⌘↑`/`⌘↓` to reorder them. Name, role and summary
are editable inline.

The flow itself stays fixed — there is no free positioning — so the page can
never be dragged into something a parser cannot read. Geometry travels on the
snapshot alongside templates and section order, so the share link and the PDF
render exactly what the editor showed.

## Not built yet

Sign-up (the demo user is seeded), editing roles/projects/skills/education
through the UI (achievements and profile are editable; the rest are seeded),
evidence upload, avatar upload, and the cover-letter / bio surfaces the
positioning implies. The editor's tree reorders top-level sections but not the
roles nested under them.
