# Contributing

This site's entire value is that it is **accurate, dated, and sourced**. The
discipline is mechanical: the build fails when content breaks the contract.
This file is the playbook for changing content without breaking trust.

## The citability contract

Every guide and every local overlay MUST carry:

- `lastVerified` — the date the content was last confirmed against its sources,
  by the maintainer or by an AI assistant following the playbook below (not the
  date you edited the file);
- `reviewBy` — when it is next due (must be later): at most 6 months for
  national guides and orientation pages, at most 12 months for comune and region
  overlays, staggered by region so they never fall due on one day;
- `sources` — **≥ 1 primary, official** source (`{title, url, accessed}`).
  Government/EU portals only; never blogs, forums, or news articles.

Enforced by `src/content.config.ts` (schema) and `scripts/check-freshness.mjs`
(part of `npm run build`). The scheduled freshness workflow flags overdue pages.

**Rule of thumb: never state a fact you did not read on a fetched official
page.** If a claim can't be sourced, cut it or mark the page's scope honestly.

Frontmatter schemas are `.strict()`: an unrecognised key is an error, not a
shrug. Without it, a guide with `documnets:` built green and shipped an empty
document checklist — a misspelling that degrades silently is worse than one that
fails.

## Verifying / re-verifying a page

1. Fetch every cited source (a plain `curl -A "Mozilla/5.0 …"` works on most;
   some comune/ASL portals are bot-walled — see `KNOWN_BOTWALL` in
   `scripts/check-links.mjs`; use the archived copy for reading).
2. Re-read the page against the sources; fix drift.
3. If a stated amount or rate moved, retire the old value in
   `src/data/figures.mjs` — the build then finds every other copy of it.
4. Bump `lastVerified` (+ each source's `accessed`) and `reviewBy`.
5. `npm run check:links` — dead/hijacked citations fail; new bot-walls get
   added to the known list *only after* confirming the URL works in a browser
   or the Wayback Machine.
6. `npm run fetch:archives` — refresh Wayback snapshots for every citation
   (content, orientation pages, source-country notes, figures). A miss keeps the
   old snapshot; a URL no longer cited is dropped. The monthly
   `refresh-archives` workflow does the same and pushes to production after a
   green build.
7. `npm run build:history` — refresh the verification log that powers `/updates`
   and the per-page "Verified N times" line. It **merges**: git can only show
   what your clone contains, so in a shallow checkout a plain rebuild would
   silently delete every verification older than the clone's first commit. The
   script unions with the committed file, refuses to write a smaller log, and
   tells you when it kept events it could not derive.

**Scope is closed.** Do not add a topic or a journey step: every page added is a
page that must be re-verified on schedule, and that load is the project's
binding constraint. Adding a verified overlay for a city already in
`src/data/cities.ts` is in scope.

## Adding a city (comune overlay)

1. Ensure the city exists in `src/data/cities.ts` (slug, name, province, region).
2. Write `src/content/comune-notes/<slug>/iscrizione-anagrafica.md` (EN) and
   `src/content/comune-notes/it/<slug>/iscrizione-anagrafica.md` (IT,
   `lang: it`), following an existing example (Bergamo is a good template):
   office + address, submission channels (ANPR / PEC / desk / booking),
   EU-citizen documents, local quirks. 15–30 lines; cite the comune pages you
   actually fetched.
3. The city page then self-canonicalizes and enters the sitemap automatically;
   no route changes needed.

Region overlays (`src/content/region-notes/<region>/servizio-sanitario.md`)
follow the same contract; the health authority is the regional element.

## Adding a journey step (guide)

1. `src/content/guides/<slug>.md` (+ `it/<slug>.md` with `lang: it`): pick the
   next `step` number; `description` ≤ 200 chars (the visible lede) and
   `metaDescription` ≤ 135 (the search snippet — see *Findability plumbing*);
   add `documents` (drives the checklist + /checklist page) and `faq` (rendered
   on-page + FAQPage JSON-LD).
2. Add a compact label in `src/components/JourneyNav.astro` (`short` map) and
   an icon in `src/components/StepIcon.astro`.
3. Add city-page fallback texts in both
   `src/pages/{,it/}cities/[city]/residency/[guide].astro` (`fallbacks` map).
4. `npm run gen:og` — regenerate the per-guide social cards.
5. Consider glossary terms (`src/data/glossary.ts`) and wizard entries
   (`src/components/StartWizard.astro`, steps list) for the new step.

## Gates — all run in `npm run build` and CI

| gate                | catches                                                        |
| ------------------- | -------------------------------------------------------------- |
| `check:freshness`   | missing/overdue dates, missing sources                          |
| `check:figures`     | a statutory amount or rate that stopped being true              |
| `check:theme`       | a literal colour with no dark-mode override                      |
| `check:twins`       | an amount, rate or article number stated in one language only    |
| `check:seo`         | canonical/hreflang/sitemap/JSON-LD errors, broken internal links, overlong or duplicate titles, drifted `<lastmod>`, a page missing from `llms.txt` |
| `check:prose`       | walls of text — a paragraph or sentence past the readable limit  |
| `test:smoke`        | broken JS islands, a11y + contrast in both themes, layout overflow at phone widths |
| `check:journeys`    | orphan pages, locale asymmetries, dead ends — can a human get there? |
| `test:gates`        | any gate rule that has stopped firing                            |

**Search is built from the output, not maintained by hand.** `pagefind --site
dist` runs after `astro build` and indexes whatever carries `data-pagefind-body`:
`<main>` on self-canonical indexable pages, and only the local section on a city
or region page, so twenty copies of the national text do not drown the guide
that answers the question. A new page needs no index entry.

Run `npm run test:smoke` locally after touching any island or layout
(`CHROMIUM_PATH` selects the browser binary if Playwright's registry is empty).

### Second-network link check

`check:links` runs weekly on GitHub's runners, and a number of Italian
public hosts answer that network with a 403 or a timeout whatever the page's
state. Those citations are filed as "expected" or "could not verify", which
also means a dead one is invisible: in November 2026 the Regione Campania
health page had been a 404 for weeks, and only a run from another network
noticed.

Every run prints `Bot-protected hosts: N of M citation(s) read from this
network`. On 2026-12-21 the two networks compared like this:

| network | bot-walled read | unread citations |
| --- | --- | --- |
| GitHub runners | 24 of 42 | 30 |
| Claude cloud session | 27 of 42 | 32 |
| both together | — | 21 |

The blind spots differ, so a run from the other network covers about ten
more citations each way. The 21 that neither network reads are behind walls
that block datacenter traffic of every kind: Napoli, Catania, Potenza,
Siracusa, Modena, Rimini, L'Aquila, the Basilicata, Molise, Puglia and Abruzzo
(ASL1) health services, and Regione Marche. Only an ordinary home connection
reaches them. So once a month, run the same check from a laptop on a home
connection, which is the second network that matters:

    LINKS_STRICT=1 npm run check:links

A dead citation found this way is fixed like any other.

Two things that look like answers and are not:

- **The Wayback Machine as a second network.** Its index lags by months, and
  it had no post-death reading for any of the four citations that died in
  autumn 2026. Anonymous Save Page Now requests are refused, even for live
  pages.
- **EUR-Lex's own answer.** EUR-Lex returns an empty 202 to automated
  traffic for every URL, real or invented, and a 202 used to count as ok. A
  202 no longer passes. EUR-Lex citations are checked by their CELEX number
  at the EU Publications Office (`scripts/lib/eurlex.mjs`), which returns
  404 for an act that does not exist.

`check:journeys` walks the site the way a reader does — links inside `<main>`
only, ignoring the header and footer chrome that would make everything
trivially reachable — and asserts every page is reachable from **its own
locale's** homepage and offers at least one onward link. It exists because
`/from/united-states` once shipped reachable only from the footer: correct
canonicals, valid schema, in the sitemap and in `llms.txt`, link-checked, and
invisible to a person. Machine discoverability was instrumented; human
discoverability was not. Nav-only pages are allowed by name, with a reason.

## Findability plumbing

Four conventions that `check:seo` enforces, so you do not have to remember them:

**Titles fit a result snippet.** The `<title>` is `title · Trasferirsi in Italia`
only when that fits in 60 characters; past it the brand suffix is dropped rather
than the words that distinguish the page. Place pages read `<Place> — <title>`,
place first, region omitted. If a guide's title is long enough that the longest
city name overruns anyway, give it a `shortTitle` in frontmatter — never shown on
the page, used only for the city and region copies. This exists because every
city page once read `Registering your residency (anagrafe) — Bolzano ·
Trentino-Alto Adige · Trasferirsi in Italia`: 93 characters whose first 37 were
identical across all 75 cities, so the city sat exactly where the snippet stops.

**Descriptions fit a snippet, and the three copies agree.** A guide carries two
strings: `description` is the lede printed under the `<h1>`, written for someone
already reading; `metaDescription` (≤ 135 chars) is the `<meta name="description">`,
written for someone deciding whether to click. Orientation pages have only the
meta one, so theirs is capped directly. City and region copies prefix the place
name, which is why the frontmatter budget stops at 135 rather than 160 — it
leaves room for `Friuli-Venezia Giulia — `. The gate holds the composed result to
70–160 characters and requires `og:description` and `twitter:description` to
match it exactly. Before this, 187 of 218 indexable pages sent 160–278 characters,
so the last clause was written for nobody.

**The sitemap's `<lastmod>` is the date the page prints.** A page states its
verification date in a `<time data-verified>` (guides, via `FreshnessBadge`) or
in the orientation registry; `astro.config.mjs` builds `<lastmod>` from the same
source, and the gate holds the two together in both directions — a dated page
with no `lastmod`, and an undated hub that grew one, both fail. A place page's
date is the **older** of its overlay and the national guide it overlays: the page
renders both, so it can only claim the date both have met.

**One `<script type="application/ld+json">` per page, one `@graph`, every node
with an `@id`.** Builders live in `src/lib/schema.ts`; page-specific nodes reach
`BaseLayout` through the `schema` prop, and the `WebPage` node discovers its own
`breadcrumb` and `mainEntity` from what it was handed, so adding a node never
requires a second edit elsewhere. The gate rejects a node with no `@id`, two
nodes sharing one, and any `{"@id": …}` pointer that resolves to no node in the
same graph — the failure that still parses, still validates, and silently drops
the link between a page and its publisher.

**Citations render through a component, and the gate looks for its hook.** Guides
use `SourceList`, orientation pages use `PageSources`; both stamp the section
with `data-sources`, and `check:seo` uses that to find every citation on every
page and hold it against `/sources`. Before, the orientation markup existed in
32 identical copies and the only thing to anchor on was the visible heading
text. If neither component renders, the count collapses and a second rule fails
the build rather than letting the scan cover nothing.

**`llms.txt` has to keep up.** New pages enter the sitemap automatically and
`llms.txt` not at all, because its prose is hand-composed. The gate checks both
directions: nothing listed may 404, and no guide or orientation page may be
missing. City and region variants are described there by pattern on purpose —
enumerating 1,386 URLs would drown the file.

`check:figures` is the one gate that reads *numbers* rather than structure.
`src/data/figures.mjs` records, per tracked figure, the literals that are no
longer true, and the build refuses to contain them. It exists because the
tax-residency guide was re-verified in July 2026 still saying the middle IRPEF
band was 35%, when it had been 33% since 1 January 2026 — and the figure was
stated in four files, so fixing the one you happened to read would have left
three. **Correcting an amount means retiring the old value here**, which is what
makes the other copies fail loudly. Prose that names an old figure on purpose
("was 35% through 2025") is exempted by exact phrase, and the phrase must still
exist, so an exemption cannot outlive the sentence that earned it.

`check:twins` compares the two halves of every bilingual page. When a statutory
amount moves, the file that gets corrected is the one somebody happened to be
reading; the other language keeps the old figure, and nothing fails — both files
parse, both cite sources, both pass every other gate, and the site quietly says
two different things about the same law depending on which flag you clicked.
`check:figures` catches a *retired* value anywhere; this catches a value present
in one language and absent from the other, which is the more common shape.

It compares three classes of figure — monetary amounts, percentages, and cited
article numbers — because those are the ones where being wrong changes what a
reader does. Bare integers are deliberately excluded: "15 certificate types" vs
"15 tipi di certificato" would be noise, and a gate that cries wolf gets
switched off.

Most of the work is normalizing how the two languages *write* the same number.
`€20,658.28` and `20.658,28 €` are one amount; `7.5%` and `7,5%` one rate; a
range is `€100–500` in English and `da 100 a 500 €` in Italian. Two traps are
recorded in the code because both cost a debugging round: `€\b` demands a word
character *after* the euro sign, which silently defeats every Italian suffixed
amount; and making the currency mark optional in "da X a Y" makes the pattern
swallow "da 0 a 16 anni" and "da 3 a 10 giorni" as if they were money.

`check:theme` guards the one thing a colour token cannot do for itself.
`text-muted` and `bg-surface/60` resolve through custom properties, so they flip
under `prefers-color-scheme` automatically; a *literal* like `bg-white/90` or
`text-amber-800` does not, and needs an explicit override in the dark block of
`global.css`. The gate fails on any literal that has neither an override nor an
allowlist entry — and on any override whose class no longer appears in the
source. It exists because the dark block enumerated `bg-white/60`, `/70` and
`bg-white`, the start wizard's controls panel used `bg-white/90`, and it shipped
90% white with near-white text: **1.01:1**, invisible buttons, on the page whose
whole job is to orient a new reader.

The fix in that case was structural rather than one more override. Surfaces now
go through `--color-surface`, and the brand scale was split by role, because one
value cannot serve both: `--color-link` brightens in dark mode so link text
reads on near-black, while `--color-fill` stays dark so `--color-onfill` white
still reads on it. Reach for `bg-surface`, `text-link`, `bg-fill`/`text-onfill`,
`text-muted` before reaching for a literal.

`test:smoke` measures the result: axe's `color-contrast` rule over every page
template in both themes, with the start wizard's active state exercised so the
highlighted and dimmed rows are measured too. The original dark-mode test
asserted the body background colour and nothing else, so 13 distinct contrast
defects across 386 nodes were invisible to it.

`test:smoke` also asserts **no page is wider than the viewport** at 320/360/390.
That check exists because `/start` overflowed by 23px at 390px and 93px at 320px,
which reached us as "looks great in mobile Chrome, overflows in mobile Brave" —
the page was broken in both, and only one browser made it visible. Two structural
causes: an unwrapped flex row whose minimum width was a fixed `min-w-40` label
column plus a `shrink-0` badge plus the description's min-content width, and PEC
addresses in the comune notes that no engine will break mid-token. The assertion
is at document level (`scrollWidth` vs `clientWidth`), so content inside a
deliberate `overflow-x-auto` container — the journey nav's step pills — is not a
false positive.

`check:prose` is the only gate that reads the writing. Limits: **100 words per
paragraph**, **55 per sentence**, both taken from the site's own distribution
rather than from taste — measured across 34,000 paragraphs and 58,000 sentences,
the median paragraph is 28 words and the median sentence 15, so the limits sit
above the p99 and catch only the tail. That tail was real: a 148-word paragraph
and an 86-word sentence on the citizenship page, which is where a reader sits
while working out whether they qualify for anything at all.

Every outlier turned out to be the same defect — **a list flattened into prose** —
and every fix was to unflatten it. If a long sentence enumerates conditions or
options, it wants to be a `<ul>`; if a paragraph covers two things, it wants to be
two paragraphs. Do not pad the limits to fit new copy.

**List items are measured on the same limits**, and unflattening is not a way
out. A gate reading only `<p>` would hand you the prescribed remedy as an escape
hatch: it scanned 41,000 paragraphs while 70,000 list items went unread, and
eight sentences were sitting in them over the limit — on the city pages that are
the site's best-performing search cluster. Lists marked `not-prose` are skipped
(`/sources` renders its "cited by" index as one comma-separated run, which is
machine output, not writing), and block content nested inside an `<li>` is
excluded because the `<p>` scan already covers it.

`test:gates` is the gates' own test: it copies the gate's input (`dist/` for
`check:seo`, `check:journeys` and `check:prose`, `src/` for `check:freshness`,
`check:figures` and `check:theme`), injects one specific fault per case
(a duplicated canonical, a typo'd hreflang code, a guide stripped of its
`sources`, an unregistered orientation page…) and asserts the gate reports it.
It also asserts the *unmodified* input passes, so a broken baseline cannot make
the suite vacuous.

This exists because a gate that has stopped firing still reports success — the
completeness scan here once passed on 24 files while genuinely checking 14, and
every build was green throughout. **If you add a rule to any gate, add a
case to `test-gates.mjs`**: a rule nobody has watched fail is not yet a gate.

## Dependencies and advisories

`npm audit` reports advisories against Astro and its build-time dependencies.
Before treating one as urgent, check whether this deployment can reach it — the
site is fully prerendered, ships no adapter, and runs one first-party script:

| advisory | reachable here? |
| --- | --- |
| Astro — XSS via `define:vars` | **No.** The directive appears nowhere in `src/`. |
| Astro — server island parameter replay | **No.** No `server:defer`; every route is static. |
| `sharp` / libvips CVEs | **No.** sharp runs only in `gen:og`, over SVGs this repo writes. Pinned to a patched release via `overrides` anyway. |
| `esbuild` dev-server file read | **No.** Windows dev server only; the build is `astro build`. |

Record the finding rather than the fear: an advisory that cannot be reached is
not a reason to take a major version early, and re-deciding it every round costs
more than writing it down once.

The remaining Astro advisories are fixed only in **7.x**, which is a real
upgrade and not a drop-in. Three changes need work before it can land: the Rust
compiler errors on unclosed tags and no longer auto-corrects invalid nesting;
`compressHTML` defaults to `'jsx'`, which strips whitespace between inline
elements; and the markdown processor changes, so heading ids — which
`check:seo` validates every `#fragment` against — can move. v6 also raises the
floor to Node 22.12 and moves to Zod 4, where `z.string().url()` becomes
`z.url()` in `src/content.config.ts`.

Node is pinned in `engines` and `.nvmrc` so local, CI and Vercel agree; the
workflows all run 22.

## Language

English is the default locale; Italian lives under `/it/` and is a first-class
translation, not an afterthought: natural idiomatic Italian, "tu" register,
identical facts and sources. Chrome strings live in `src/i18n/ui.ts`.

## The launch switch

`SEARCH_INDEXING` in `src/data/site.ts` keeps the site `noindex` + fully
`Disallow`ed while false. Flip it, deploy, submit the sitemap in Search
Console, and run `npm run submit:indexnow` when going public.
