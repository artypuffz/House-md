# Medical Evidence Weekly

A personal, $0-to-run weekly medical evidence curator. It continuously scans
PubMed for newly published research across all fields of medicine, filters
out low-value publications, classifies and ranks what's left by clinical
importance, generates a structured Turkish summary, and links straight back
to the original publication.

**Not a medical news site.** The goal is to answer, in about 20 minutes on a
weekend: *"What happened in medicine this week that I should actually know?"*

> For literature review and educational use. Not a substitute for clinical
> judgment or official clinical guidelines.

---

## What the app does

1. **Discovers** candidate articles daily from PubMed, restricted by
   default to a curated list of ~80 Tier A/B flagship and major specialty
   journals (`DISCOVERY_MODE="journals_only"`) — a deliberately strict
   journal-quality bar. An optional `"broad"` mode additionally sweeps in
   high-value publication types (RCTs, meta-analyses, systematic reviews,
   guidelines) from anywhere in PubMed for higher recall.
2. **Normalizes** identifiers, dates (preferring the true electronic/online
   first-publication date over PubMed's indexing date), authors, and
   journals.
3. **Deduplicates** by PMID → DOI → normalized title+journal.
4. **Enriches** with Crossref (canonical publisher metadata, license,
   retraction status) and Europe PMC (open-access status/links, and —for
   articles in Europe PMC's own licensed OA subset— full text used only to
   produce a better summary, never persisted) — never by scraping publisher
   sites or bypassing paywalls.
5. **Classifies** study design (RCT, meta-analysis, guideline, cohort, …)
   and tags every article with one or more of ~40 medical specialties.
6. **Scores** clinical importance with a transparent, editable heuristic
   (not a bibliometric score) and assigns **MUST READ / IMPORTANT / WORTH
   KNOWING** labels.
7. **Summarizes** each article into a structured, source-grounded format
   (Bottom Line, Study Design, Population, Main Results, Limitations, …) in
   Turkish, preserving English medical terminology where that's clearer.
8. **Surfaces** everything in a fast, filterable, bookmark-able weekly
   reading UI with a stable weekly archive.

## Architecture

- **Next.js 16 (App Router) + TypeScript + Tailwind CSS 4** — single
  full-stack app, no separate backend service.
- **Prisma ORM** — SQLite locally (zero setup), Postgres/Supabase in
  production (one-line provider change).
- **Zod** — runtime validation of the summary input/output schema.
- **No mandatory paid dependency.** No OpenAI/Anthropic/Gemini key is ever
  required for the app to function — see [`docs/SUMMARIZATION.md`](docs/SUMMARIZATION.md).

Why this stack: it's the simplest architecture that satisfies every
requirement (daily ingestion, structured summaries, a real UI, $0 hosting)
without microservices, queues, or an account system this single-user app
doesn't need.

```
PubMed / Crossref / Europe PMC
        │  (lib/sources/*)
        ▼
Ingestion pipeline (lib/ingestion/pipeline.ts)
  Discover → Normalize → Dedupe → Enrich → Classify → Score → Summarize → Persist
        │
        ▼
   Prisma / SQLite or Postgres
        │
        ▼
   Next.js UI (app/*)  +  Admin/debug page (app/admin)
```

## Data sources

| Source | Used for | Docs |
|---|---|---|
| PubMed / NCBI E-utilities | Primary discovery: titles, abstracts, authors, journal, publication types, MeSH terms, dates, DOI | `lib/sources/pubmed.ts` |
| Crossref | Canonical publisher metadata, license, published-online/print dates, retraction/update relations | `lib/sources/crossref.ts` |
| Europe PMC | Open-access status, PMCID, legitimate full-text link, and (for their own OA subset) full-text content for summarization — fetched fresh each time, never persisted, never scraped/paywall-bypassed | `lib/sources/europepmc.ts` |

All three clients share a throttle + retry-with-backoff helper
(`lib/sources/http.ts`) and respect each API's usage guidelines (optional
NCBI API key, Crossref "polite pool" contact email).

## How article discovery works

Daily, the pipeline searches PubMed restricted to a rolling window —
`DISCOVERY_DAYS_BACK`, default **7 days** — that also catches delayed
PubMed indexing without re-surfacing already-ingested articles, thanks to
deduplication. *What* gets searched depends on `DISCOVERY_MODE`
(`lib/sources/pubmed.ts`, `getDiscoveryMode()`):

- **`journals_only`** (default) — **only** articles published in the
  curated Tier A/B journal list (`lib/config/journals.ts`, ~80 flagship +
  major specialty journals). A deliberately strict journal-quality bar.
  This mode has **no publication-type filter** — editorials, letters, and
  case reports from those journals are discovered too, then correctly
  scored `LOW_PRIORITY` and hidden from the default feed (see `/admin`
  for the full breakdown) rather than being excluded from discovery
  itself. This is the current default — the user chose it over broader
  recall, then widened the day window and journal list after finding the
  original 3-day window (with the original ~44-journal list) surfaced too
  few visible articles per run.
- **`broad`** — Tier A/B journals **OR** high-value publication types
  (RCT, meta-analysis, systematic review, practice guideline, multicenter
  study, Phase II/III trial, observational study) searched across **all**
  of PubMed, not just the journal list. Higher recall — catches important
  evidence published outside the curated list — but lets in articles from
  unranked journals. Set `DISCOVERY_MODE="broad"` to switch.

A wider window and a larger journal list both mean more candidates per
run, each going through the (rate-limited, if using `openrouter`)
summarizer — a run can take longer as a result. Tune
`DISCOVERY_DAYS_BACK` down if runs are consistently too slow, or up (or
switch to `broad`) if the feed still feels too quiet.

Every candidate is still persisted (even ones scored `LOW_PRIORITY`) — the
default UI just hides them — so nothing is silently discarded and you can
inspect filtering decisions from `/admin`.

## Ranking logic

`lib/scoring.ts` computes a 0–100 **internal prioritization heuristic** — not
a validated bibliometric score, and the UI says so explicitly. All weights
live in `lib/config/scoring.ts` so they're editable without touching logic
code. Inputs: article type/evidence maturity, randomized/controlled/
multicenter/multinational/blinded design flags, sample size, clinically
meaningful outcome keywords (mortality, hospitalization, PFS/OS, …), and a
**modest** journal-tier bonus (journal prestige is one signal among many,
never the deciding factor — see build brief requirement that a paper must
not be rated important merely for appearing in a famous journal).

The score maps to `MUST_READ` / `IMPORTANT` / `WORTH_KNOWING` /
`LOW_PRIORITY` (hidden from the default feed). Every article's detail page
has a "Bu çalışma neden öncelikli?" (Why was this prioritized?) disclosure
showing the exact scoring factors — no hidden reasoning.

`practiceImpact` (`YES`/`POSSIBLY`/`NOT_YET`/`UNCLEAR`) is deliberately
conservative: only an explicit guideline/consensus document is auto-marked
`YES`. A high score alone never implies `YES` — see
`derivePracticeImpact()` in `lib/scoring.ts`.

### EBM appraisal signals

Four additional, conservative heuristics feed into scoring and are shown
directly on the article card/detail page — never guessed when the source
data is ambiguous:

- **Absolute Risk Reduction / NNT (NNH)** (`lib/statistics.ts`) — relative
  measures (hazard ratio, relative risk) alone can overstate clinical
  significance. Only computed when the source text has an unambiguous
  "occurred in X% ... versus Y% ..." event-rate sentence (a single,
  clear match — zero or multiple candidate matches both yield nothing,
  and reduction/response-percentage phrasing like "reduced by X% versus
  Y%" is deliberately excluded, since higher isn't always worse there).
- **Hard clinical vs. surrogate outcome** (`lib/outcomeClassification.ts`)
  — a trial measuring death/hospitalization/stroke is stronger evidence of
  patient-important benefit than one measuring a biomarker (LDL, HbA1c,
  tumor size, …). Surrogate outcomes get a small scoring penalty and a
  cautionary badge. Only classifies when the primary outcome can actually
  be isolated (a labeled section or an explicit "primary outcome/endpoint
  was ..." sentence) — never by scanning the whole abstract, which risks
  false positives from background/rationale text.
- **Funding / conflict-of-interest transparency**
  (`lib/fundingClassification.ts`) — industry-sponsored trials have a
  documented tendency toward more favorable reported effect sizes. Prefers
  Europe PMC's structured JATS `<funding-group>` (reliable) over a
  regex fallback on the abstract, and always keeps the verbatim funding
  statement alongside any classification label.
- **Early trial termination** (`detectEarlyStopping()` in
  `lib/classification.ts`) — trials stopped early for efficacy tend to
  overestimate effect size; this is flagged prominently (a scoring
  penalty + a banner on the detail page) but futility/safety stops are
  not penalized, since they're a different (non-inflationary) situation.

All four facts are also passed into `SummaryInput` (see
`docs/SUMMARIZATION.md`) so both the deterministic and LLM-backed
providers can reference them as established facts in the narrative
summary — never invent or override them.

## Summary architecture

Fully documented in **[`docs/SUMMARIZATION.md`](docs/SUMMARIZATION.md)** —
the `SummaryProvider` interface, input/output Zod schemas, how to plug in a
future free/local summarizer (Ollama, a custom endpoint, …), environment
variables, fallback behavior, storage/versioning, and how to
regenerate summaries in bulk or test a provider standalone.

Two providers ship today:

- **`DeterministicSummaryProvider`** (default) — requires **no LLM and no
  API key**. Organizes PubMed's labeled abstract sections
  (Background/Methods/Results/Conclusion) into the structured summary schema
  and explicitly says `"Kaynak veride belirtilmemiş."` (not stated in the
  source) rather than ever inventing patient numbers, outcomes, hazard
  ratios, or limitations.
- **`OpenRouterSummaryProvider`** (optional, `SUMMARY_PROVIDER="openrouter"`)
  — a real LLM-backed summarizer using a free-tier model via
  [openrouter.ai](https://openrouter.ai) (get a free key at
  [openrouter.ai/keys](https://openrouter.ai/keys), no credit card). It's
  prompted with the same anti-hallucination rules as the deterministic
  provider, and if the call fails, times out, hits a rate limit, or returns
  malformed output, it **automatically falls back to the deterministic
  provider** rather than losing the summary — so the app never depends on
  the free LLM tier actually being up.

---

## Local development

```bash
npm install
cp .env.example .env        # defaults work out of the box (SQLite, no keys)
npx prisma migrate dev      # creates prisma/dev.db
npm run seed                # loads 16 clearly-labeled DEV FIXTURE articles
npm run dev                 # http://localhost:3000
```

Useful scripts:

| Command | What it does |
|---|---|
| `npm run dev` | Start the Next.js dev server |
| `npm run build` / `npm start` | Production build / run |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests |
| `npm run seed` | Load dev fixture articles (no network calls) |
| `npm run ingest` | Run one real ingestion pass against PubMed/Crossref/Europe PMC |
| `npm run regenerate-summaries` | Batch-regenerate summaries (see `docs/SUMMARIZATION.md`) |
| `npm run test-summary-provider` | Smoke-test the active SummaryProvider without touching the DB |
| `npm run db:studio` | Prisma Studio (browse the local DB) |

### Trying it with real data

`npm run seed` gives you a realistic-looking feed instantly (fixtures are
clearly titled `[DEV FIXTURE]` and marked in `statusNote`/source metadata —
never presented as real research). To pull real, current PubMed articles
instead:

```bash
npm run ingest
```

This calls the real PubMed/Crossref/Europe PMC APIs. It's polite by default
(throttled, retried with backoff) and works without any API keys, just at a
lower NCBI rate limit.

## Environment variables

See [`.env.example`](.env.example) for the full annotated list. Summary:

| Variable | Required? | Purpose |
|---|---|---|
| `DATABASE_URL` | Yes | `file:./dev.db` locally; Postgres connection string in production |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` | No | Only if you use Supabase's client SDK directly; Prisma only needs `DATABASE_URL` |
| `NCBI_API_KEY` | No | Raises the PubMed rate limit from ~3 req/s to ~10 req/s |
| `NCBI_EMAIL` | Recommended | NCBI asks requests identify a contact |
| `CROSSREF_CONTACT_EMAIL` | Recommended | Crossref's "polite pool" |
| `DISCOVERY_MODE` | No | `journals_only` (default, strict Tier A/B only) or `broad` (also sweeps in high-value pub types from all of PubMed) |
| `DISCOVERY_DAYS_BACK` | No | Rolling discovery window in days (default `7`) |
| `SUMMARY_PROVIDER` | No | `deterministic` (default) or `openrouter`; see `docs/SUMMARIZATION.md` |
| `OPTIONAL_LLM_API_KEY` | Only for `openrouter` | Free key from [openrouter.ai/keys](https://openrouter.ai/keys) |
| `OPENROUTER_MODEL` | No | Defaults to `minimax/minimax-m3:free` |
| `SUMMARY_PROVIDER_ENDPOINT` | No | Reserved for a future custom-endpoint provider; unused today |
| `CRON_SECRET` | Yes (for scheduled/manual HTTP ingestion) | Bearer-token protection for `/api/ingest` and `/api/cron/ingest` |
| `ADMIN_PASSWORD` | Recommended for public deployments | Gates `/admin`; leave blank for frictionless local use |

Never commit `.env`. Nothing above is ever exposed to the browser — API
routes and Server Actions are the only things that read these.

## Database setup

Local (default): SQLite, zero setup.

```bash
npx prisma migrate dev
```

Production (Supabase free tier):

1. Create a free Supabase project → copy its Postgres connection string.
2. In `prisma/schema.prisma`, change:
   ```prisma
   datasource db {
     provider = "postgresql"   // was "sqlite"
     url      = env("DATABASE_URL")
   }
   ```
3. Set `DATABASE_URL` to the Supabase connection string (locally in `.env`,
   and in Vercel's Environment Variables).
4. Run migrations against it:
   ```bash
   npx prisma migrate deploy
   ```

No other code changes are needed — the schema deliberately avoids any
Postgres- or SQLite-specific column types.

## How to run ingestion manually

Three ways, in order of convenience:

1. **Admin page**: visit `/admin` → "Şimdi Çalıştır" (Run Update). Runs
   server-side via a Server Action, gated by the same admin login.
2. **CLI**: `npm run ingest` (recommended for local testing — no HTTP auth
   needed).
3. **HTTP**: `POST /api/ingest` with header
   `Authorization: Bearer $CRON_SECRET`.

Every run is recorded in the `IngestionRun` table and visible on `/admin`:
candidates found, parsed, duplicates, rejected, summaries generated,
failures, and a truncated error log. No stage failure aborts the whole run
— a Crossref timeout, a bad summary, or one malformed record just gets
logged and skipped; every other article still gets persisted.

## How daily ingestion works ($0 scheduling)

**Recommended: GitHub Actions** (`.github/workflows/daily-ingest.yml`) runs
`npm run ingest` once a day. GitHub Actions has no serverless-function
duration cap (unlike Vercel Hobby's ~60s limit), and public repos get
unlimited free minutes / private repos get a generous free monthly
allowance — comfortably enough for one run/day. Set these as **repository
secrets**: `DATABASE_URL`, `NCBI_API_KEY` (optional), `NCBI_EMAIL`,
`CROSSREF_CONTACT_EMAIL`, `SUMMARY_PROVIDER` (optional), and —if using the
free LLM summarizer— `OPTIONAL_LLM_API_KEY` and `OPENROUTER_MODEL`
(optional). The workflow also supports manual "Run workflow" from the
Actions tab.

**Alternative: Vercel Cron** (`vercel.json` → `/api/cron/ingest`, daily at
06:00 UTC). Also free on Hobby. Vercel automatically sends
`Authorization: Bearer $CRON_SECRET` on cron invocations when a
`CRON_SECRET` env var is set on the project — just set it and the route's
auth check works out of the box. **Caveat**: Vercel Hobby serverless
functions are capped around 60 seconds, which may not be enough for a large
ingestion run; if you hit that limit, reduce `MAX_CANDIDATES` in
`lib/ingestion/pipeline.ts` or switch to the GitHub Actions path.

Either way, ingestion runs **daily**, not weekly — this catches delayed
indexing and online-first publications the UI still organizes into stable
**weekly cohorts** (`publicationWeekStart`, based on the canonical
publication date, not the ingestion date — see §7/§30 of the design brief
for why this matters).

## How to deploy for free

Target: **Git repo → Vercel Hobby → Supabase Free → GitHub Actions daily
ingestion.** All free tiers, no credit card requirement beyond what each
platform itself asks for.

### Configure Supabase

1. [supabase.com](https://supabase.com) → New project (free tier).
2. Copy the Postgres connection string (Project Settings → Database).
3. Switch `prisma/schema.prisma` to `provider = "postgresql"` (see
   "Database setup" above) and commit that change.
4. `npx prisma migrate deploy` against that connection string once, from
   your machine or a one-off GitHub Actions run.

### Configure Vercel

1. [vercel.com/new](https://vercel.com/new) → import this repo.
2. Add environment variables (Project Settings → Environment Variables):
   `DATABASE_URL`, `NCBI_EMAIL`, `CROSSREF_CONTACT_EMAIL`, `CRON_SECRET`,
   `ADMIN_PASSWORD` (strongly recommended once public), and
   `SUMMARY_PROVIDER` if you're not using the default.
3. Deploy. Vercel Hobby is free for personal projects.
4. (Optional) Leave `vercel.json`'s cron as a lighter-weight fallback
   scheduler, or remove it and rely solely on GitHub Actions.

### Configure GitHub Actions

1. Repo Settings → Secrets and variables → Actions → add `DATABASE_URL`
   (same Supabase string) and the other secrets listed above.
2. That's it — `.github/workflows/daily-ingest.yml` runs automatically.

### Known free-tier limitations (documented honestly)

- **Vercel Hobby** serverless functions cap around 60s — large ingestion
  runs should go through GitHub Actions instead (no such cap there).
- **Supabase Free** pauses inactive projects after a period of no traffic;
  daily ingestion traffic keeps it warm, but a long-idle personal project
  could need a manual "resume" click in the Supabase dashboard.
- **NCBI E-utilities** without an API key: ~3 requests/second. Fine for a
  personal daily run; get a free key from your NCBI account settings if
  you widen `MAX_CANDIDATES` a lot.
- **GitHub Actions** free minutes: unlimited on public repos; a monthly
  allowance (2,000 min on the free personal plan) on private repos — one
  daily run of this pipeline uses a small fraction of that.

## How to add a future SummaryProvider

Short version — full details in [`docs/SUMMARIZATION.md`](docs/SUMMARIZATION.md):

1. Implement the `SummaryProvider` interface (`lib/summary/types.ts`) in a
   new file under `lib/summary/`.
2. Return data matching `StructuredMedicalSummarySchema` (Zod-validated).
3. Register it in `lib/summary/index.ts`'s `PROVIDERS` map.
4. Set `SUMMARY_PROVIDER=<your-key>` in `.env`.

Nothing else in the app changes — the ingestion pipeline, database schema,
and UI are all provider-agnostic by design.

## Limitations

- The importance score and study-type classification are heuristics, not
  validated instruments — treat them as a personal reading-priority aid,
  not a systematic-review-grade methodology.
- Discovery is currently English-language PubMed only (`English[la]` filter
  in `lib/sources/pubmed.ts`) to keep the deterministic Turkish summarizer's
  input predictable; non-English important literature may be missed.
- Sample-size and design-flag (blinded/controlled/multicenter) extraction
  are regex/keyword heuristics against the abstract text, not a real NLP
  pipeline — they can miss or misfire on unusually phrased abstracts.
- The deterministic summarizer mostly reorganizes what's already in the
  abstract (plus any open-access full-text sections available); it cannot
  add outside clinical context the way an LLM-backed provider can.
- Open-access full text (when available) is fetched fresh at summarization
  time and used only in memory — it is never persisted to the database, by
  design, not an oversight (see build brief §53 / `docs/SUMMARIZATION.md`).
  Only the PMCID/link are stored.
- `/admin`'s protection is a simple password gate appropriate for a
  single-user tool, not a hardened auth system.

## Medical disclaimer

This application is for personal literature review and educational use. It
is **not** a substitute for clinical judgment, peer review, or official
clinical practice guidelines. Importance scores and practice-impact labels
are internal heuristics, not validated clinical recommendations. Always
verify against the original publication and current guidelines before
making clinical decisions.
