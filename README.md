# Trasferirsi in Italia

An authoritative, dated, primary-source-cited reference for relocating to Italy —
built so that both humans and AI assistants can trust and cite it.

**Scope (closed):** the core is the **eight-step residency journey for EU/EEA
citizens** — `codice fiscale → anagrafe → SSN → digital identity → bank account →
driving licence → tax residency → non-EU family` — with verified local overlays
for 55 comuni (anagrafe) and all 20 regions (SSN), in English and Italian.
Around it sit shorter orientation pages (non-EU visa routes, moving from the US,
citizenship, renting, schools, driving on a non-EU licence, pets).

No new topics are being added. Every page here carries a review obligation, and
the review load is already the project's binding constraint; effort goes into
keeping what exists correct. See *How content is verified* below.

## The core idea

Authority comes from being **accurate, dated, and sourced on a narrow slice** —
not broad and stale. So the citability discipline is mechanical, not aspirational:

- The content schema (`src/content.config.ts`) **fails the build** if a guide page
  has no primary `sources` or is missing `lastVerified` / `reviewBy` dates.
- `scripts/check-freshness.mjs` re-checks this before every build and in CI, and
  the scheduled GitHub Action (`.github/workflows/freshness.yml`) turns overdue
  pages into a red check so they get re-verified.
- `scripts/check-links.mjs` (+ `.github/workflows/link-health.yml`) fetches every
  cited source URL and **fails on dead links (404/410) or parking/hijack
  redirects** — so a citation that rots, or starts redirecting to a parked
  domain, is caught rather than trusted. Off-host / collapsed-to-homepage
  redirects are flagged for review on the scheduled run; known anti-bot hosts
  (some comune/ASL portals) are listed as expected, not failures.
- `scripts/fetch-archives.mjs` records a Wayback Machine snapshot for each cited
  source (`src/data/archives.json`); guide pages and the `/sources` index show an
  **"archived copy"** link, so a citation survives link rot and readers can reach
  pages that anti-bot protection blocks. Refresh with `npm run fetch:archives`;
  `.github/workflows/refresh-archives.yml` does it monthly, build-gated.
- `/sources` (and `/it/sources`) is an auto-generated, auditable index of every
  primary source the site cites, grouped by authority, each with the date it was
  last checked and the pages that rely on it.
- Every page renders a visible **"Last verified"** badge and a **Sources** list.
- `llms.txt`, `robots.txt` (AI crawlers welcomed), a sitemap whose `<lastmod>`
  is the same date the page prints, and one schema.org `@graph` per page —
  `Organization`, `WebSite`, `WebPage`, `BreadcrumbList` and the page's own
  `HowTo`/`Article`/`FAQPage`, every node addressable by `@id` — make the
  content easy and unambiguous to cite.

## Tech

- [Astro](https://astro.build) (static, zero-JS by default) + content collections
- Tailwind CSS v4 (via `@tailwindcss/vite`)
- Vanilla-JS islands only where a page needs one: the document checklist, the
  start wizard, the SSN cost estimator and the search page
- Full-text search by [Pagefind](https://pagefind.app): the index is built from
  `dist/` after `astro build`, covers only self-canonical indexable pages, and is
  split by language
- Vercel Web Analytics (`@vercel/analytics`, ~3 kB inlined by BaseLayout) —
  cookieless and served first-party from `/_vercel/insights/`, so no
  third-party host is contacted and no consent banner is required

## Develop

```bash
npm install
npm run dev          # local dev server
npm run build        # freshness/figures/theme → astro build → search index → SEO/journey/prose gates
npm run check:freshness   # the freshness gate on its own
npm run check:figures     # statutory amounts/rates that stopped being true
npm run check:theme       # literal colours with no dark-mode override
npm run check:seo         # the SEO gate on its own (canonicals, hreflang, sitemap, titles, JSON-LD graph, llms.txt)
npm run check:journeys    # orphan pages, locale asymmetries, dead ends
npm run check:prose       # paragraphs/sentences past the readable limit
npm run check:links       # fetch every cited URL; flag dead/hijacked citations (needs network)
npm run test:gates        # prove each gate rule still fires (fault injection)
npm run test:smoke        # islands, a11y/contrast (both themes), layout overflow (needs Chromium)
npm run fetch:archives    # refresh Wayback snapshots for cited sources (needs network)
npm run build:history     # regenerate src/data/history.json (verification log) from git
npm run submit:indexnow   # ping IndexNow with the live sitemap (after deploy, when public)
```

## Content model

Guide pages live in `src/content/guides/*.md`. Required frontmatter:

| field          | meaning                                                        |
| -------------- | -------------------------------------------------------------- |
| `title`        | page title                                                     |
| `description`  | ≤200 chars; used for meta + structured data                    |
| `step`         | position in the journey (1, 2, 3 …)                            |
| `journey`      | currently always `eu-residency`                                |
| `lastVerified` | date the content was last confirmed against its sources        |
| `reviewBy`     | date the page is next due for review (must be after the above) |
| `regionScope`  | `national` \| `regional` \| `comune`                           |
| `sources`      | **≥1** primary source `{ title, url, accessed }`               |
| `documents`    | optional — drives the interactive document checklist           |
| `faq`          | optional — on-page Q&A + `FAQPage` JSON-LD                     |

### Local overlays (region & comune)

The national guides are layered with location-specific overlays, matching how
Italy actually works:

- **Comune overlays** — `src/content/comune-notes/<city>/<guide>.md` — for the
  **anagrafe** step (residency registration is run per comune). Frontmatter:
  `city`, `guide`, `sources` (≥1), `lastVerified`, `reviewBy`.
- **Region overlays** — `src/content/region-notes/<region>/<guide>.md` — for the
  **SSN** step (the health authority is regional). Same contract.

Selection is by **city** (`/cities/<city>/residency/<step>`, cities grouped by
region in the selector). A city page composes: national base + the comune overlay
for anagrafe + the region overlay for SSN. The **codice fiscale is national and
uniform** — there is no comune-specific procedure, only the local Agenzia delle
Entrate office, and the page says so. Pages self-canonicalize only when they carry
a substantive overlay; otherwise they consolidate to the national (or, for SSN,
the region) page, so near-duplicate pages aren't penalized.

Cities and regions are curated in `src/data/cities.ts` and `src/data/regions.ts`.

## How content is verified

Verification is done with an AI assistant working under the maintainer's
direction, to the playbook in `CONTRIBUTING.md`: fetch every cited official page,
compare every amount, deadline, office and article number, correct the page, and
only then move `lastVerified`. The public statement of this is `/how-we-verify`.

What that method does not cover, stated on the site as well:

- **Practice at the counter.** An office can ask for more than its website says.
  Corrections from readers who have been through a procedure have fixed errors
  that source-reading missed.
- **Sources that block automated access** (`KNOWN_BOTWALL` in
  `scripts/check-links.mjs`). A source's `accessed` date moves only when the page
  was actually read.
- **No professional review.** This is informational, not legal or tax advice.

**Review cadence.** National guides: at most 6 months, and before a known legal
change takes effect. Local overlays (comune and region notes): at most 12 months,
staggered by region so they do not fall due together. Orientation pages: 6
months. Cited links are checked weekly by CI.

## Internationalisation (i18n)

English is the default (unprefixed) locale; Italian is served under `/it/`
(`astro.config.mjs` → `i18n`). Chrome strings live in `src/i18n/ui.ts`; guide
content carries a `lang` field (Italian guides under `src/content/guides/it/`),
and region/comune overlays carry `lang` too (Italian overlays under
`it/<place>/`). Every guide, orientation page and overlay exists in both
languages; cities without a verified overlay fall back to honest "national
procedure" text in either language. The header language switch lands on the
same page in the other language. `hreflang` alternates are emitted on the bilingual pages.

## Roadmap

1. ✅ Scaffold + enforced content schema + Step 1–3 of the EU journey.
2. ✅ Region layer — SSN health authority for all 20 regions.
3. ✅ City layer — comune anagrafe overlays for the 34 largest cities /
   provincial capitals, with selection by city.
4. ✅ Findability & Trust — search, browse hubs, About/How-we-verify, schema.
5. ✅ Italian (i18n) — national journey, all 20 region SSN overlays, and the 34
   city anagrafe overlays, end-to-end.
6. ✅ Verify draft content against primary sources. **2026-06-12:** the three
   national guides (codice fiscale, anagrafe, SSN) in both languages, plus a
   full link audit of every cited source — all dead or redirected citations
   were repaired (see below). **2026-07-02:** all 20 region SSN overlays and
   all 34 comune anagrafe overlays deep-verified against primary sources and
   promoted out of draft, in both languages. **2026-07-10:** link sweep re-run
   — 0 broken citations; Milano and Palermo joined the known bot-walled hosts
   (their citations carry Wayback fallbacks).
7. ✅ Life-setup steps 5–8 (2026-07-10, verified against live primary sources):
   bank account & conto di base, driving licence validity/conversion, tax
   residency basics, and the residence card for non-EU family members — all
   bilingual, all national-scope.
8. ✅ Comune coverage milestone (2026-07): every one of the 20 regional
   capitals — plus Como, Siena, Lucca, Matera, and (2026-07-21) Pescara,
   La Spezia, Siracusa, and Ravenna — now has a verified anagrafe overlay
   (47 comuni, both languages). Smaller comuni keep the honest
   national-procedure fallback; add overlays on request.
9. 🔶 Non-EU journey: verified orientation pages now cover the type D visa,
   decreto flussi, and permesso basics (`/non-eu`) and the digital-nomad /
   remote-worker visa in detail (`/non-eu/digital-nomad`), and map which
   guides apply to third-country residents. The full non-EU journey
   (visa-by-visa, renewals, long-term residence) is next.

10. ✅ Since 2026-07: verified overlays for 55 comuni; orientation pages for
    seven non-EU routes, the United States, citizenship, renting, schools,
    driving and pets; an SEO and hardening pass (single JSON-LD graph, CSP,
    gate fault-injection tests); custom domain.
11. ✅ 2026-12: scope closed. Local overlays moved to a staggered 12-month review
    cycle; the bank-account orientation page merged into step 5; full-text
    search; the verification method stated plainly on the site.

## Verifying content

Follow *Verifying / re-verifying a page* in `CONTRIBUTING.md`. A pass needs
network access to the official Italian and EU sites; most answer a plain `curl`
with a browser user agent, `normattiva.it` rate-limits and needs spaced
requests, and the hosts in `KNOWN_BOTWALL` refuse automated clients altogether.
