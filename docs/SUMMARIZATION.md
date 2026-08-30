# Summarization architecture

This document explains how article summaries are generated, how they're
stored, and — most importantly — **how to plug in a new, free summarization
engine later** without touching the rest of the application.

## 1. Current architecture

Summaries are produced by a `SummaryProvider` — a small, swappable module
behind a single interface (`lib/summary/types.ts`). The application never
talks to a specific vendor or model directly; it only calls
`getSummaryProvider().generateSummary(input)`.

Two providers ship out of the box:

- **`DeterministicSummaryProvider`** (`lib/summary/deterministicProvider.ts`,
  the default): a rule-based, zero-cost summarizer that requires no API key
  and no network call. It organizes PubMed's structured abstract sections
  (when the source abstract has `Background:` / `Methods:` / `Results:` /
  `Conclusion:` style labels) into the app's structured summary schema. When
  information isn't present in the source, it says so explicitly
  (`"Kaynak veride belirtilmemiş."`) instead of inventing anything — see
  §7 "Anti-hallucination rules" below.
- **`OpenRouterSummaryProvider`** (`lib/summary/openRouterProvider.ts`,
  optional): a real LLM-backed provider using a free-tier model via
  [openrouter.ai](https://openrouter.ai) (default:
  `minimax/minimax-m3:free`). OpenRouter exposes many
  open-source models through one OpenAI-compatible API, several with a
  genuinely free `:free`-suffixed variant. Enable it with
  `SUMMARY_PROVIDER="openrouter"` and a free API key from
  [openrouter.ai/keys](https://openrouter.ai/keys) (`OPTIONAL_LLM_API_KEY`)
  — no credit card required. **If the key is missing, or the call fails,
  times out, returns malformed JSON, or fails schema validation, this
  provider transparently falls back to `DeterministicSummaryProvider`** —
  the resulting `Summary.provider` field will read `"deterministic"` and
  `isFallback: true` in that case, so it's always visible in the data which
  engine actually produced a given summary. Only the narrative fields
  (`bottomLine`, `mainResults`, etc.) are trusted from the model's output —
  `sourceType`, `provider`, `providerVersion`, `isFallback`, and
  `schemaVersion` are always set by application code, never by the LLM.

This means **the whole application works with $0 and no LLM API key** by
design — `openrouter` is an opt-in upgrade, not a requirement.

## 2. The `SummaryProvider` interface

```ts
// lib/summary/types.ts
export interface SummaryProvider {
  readonly name: string;
  readonly version: string;
  generateSummary(input: SummaryInput): Promise<StructuredMedicalSummary>;
}
```

Any provider — deterministic, a local LLM, a remote free-tier API, a
hand-written manual summary importer — just needs to implement this one
method.

## 3. Input schema (`SummaryInput`)

Defined and validated at runtime with Zod in `lib/summary/types.ts`:

```ts
{
  pmid?: string;
  doi?: string;
  title: string;
  abstract?: string;
  abstractStructured?: { label: string; text: string }[];
  journal: string;
  journalTier: "A" | "B" | "UNRANKED";
  articleType: string;              // see lib/classification.ts
  meshTerms: string[];
  publicationTypes: string[];
  sampleSize?: number;
  isRandomized: boolean;
  isControlled: boolean;
  isMulticenter: boolean;
  isMultinational: boolean;
  isBlinded: boolean;
  openAccessFullText?: string;      // only ever legally-obtained OA text

  // EBM appraisal facts — pre-computed deterministically upstream (never
  // by the provider itself). See "EBM appraisal signals" in README.md.
  outcomeType?: "HARD_CLINICAL" | "SURROGATE" | "UNCLEAR";
  wasStoppedEarly?: boolean;
  stoppedEarlyReason?: "EFFICACY" | "FUTILITY" | "SAFETY" | "UNSPECIFIED";
  arrNnt?: { treatmentRatePercent: number; controlRatePercent: number; arrPercentPoints: number; nnt: number; direction: "BENEFIT" | "HARM" };
  fundingClassification?: "INDUSTRY" | "PUBLIC_NONPROFIT" | "MIXED" | "UNKNOWN";
  fundingRawText?: string;
}
```

A provider MAY reference the EBM appraisal facts above as established
facts in its narrative output (e.g. "bu bir surrogate sonlanım noktasıdır"
in `whyItMatters`) — both shipped providers do — but must never guess or
override them; they're computed once, upstream, by dedicated modules
(`lib/statistics.ts`, `lib/outcomeClassification.ts`,
`lib/fundingClassification.ts`, `detectEarlyStopping()` in
`lib/classification.ts`), not by the summarizer itself.

**`openAccessFullText` is populated automatically** (not hypothetical) when
Europe PMC reports the article as open access and its `fullTextXML`
endpoint has the document indexed — see `lib/sources/europepmc.ts`
(`fetchEuropePmcFullText`). It's parsed from JATS XML, capped at ~14,000
characters to stay within a free-tier LLM's context budget, and merged
into `abstractStructured` as extra labeled sections (e.g. a real JATS
"Limitations" subsection the abstract itself never had) — see
`lib/ingestion/summaryInput.ts`. This text is fetched fresh every time
(ingestion, or `regenerate-summary`) and never persisted to the database.

This is exactly the JSON shape a future local summarization endpoint would
receive, per the build brief:

```json
{
  "title": "...",
  "abstract": "...",
  "metadata": { "journal": "...", "articleType": "RCT_PHASE_3", "...": "..." }
}
```

(The current shape is flat rather than nested under `metadata` — adjust the
mapping in your provider's `generateSummary`, not the rest of the app.)

## 4. Output schema (`StructuredMedicalSummary`)

Also Zod-validated:

```ts
{
  bottomLine: string;               // required — "en önemli şey ne?"
  whyItMatters?: string;
  studyDesign?: string;
  population?: string;
  intervention?: string;
  comparator?: string;
  primaryOutcome?: string;
  mainResults?: string;
  clinicalTakeaway?: string;
  limitations?: string;             // ONLY if explicitly supported by source

  sourceType: "ABSTRACT" | "OPEN_ACCESS_FULL_TEXT" | "METADATA_ONLY" | "OTHER_VERIFIED_SOURCE";
  provider: string;
  providerVersion: string;
  isFallback: boolean;
  schemaVersion: 1;
}
```

Every provider's return value is validated against
`StructuredMedicalSummarySchema` before being persisted
(`lib/ingestion/pipeline.ts`, Stage 8). A provider that returns malformed
data fails loudly rather than silently corrupting the database.

## 5. How to add a new provider

1. Create `lib/summary/yourProvider.ts` implementing `SummaryProvider`.
2. Read `input`, call your model/service, and **return data that matches
   `StructuredMedicalSummarySchema`** — parse your model's raw output into
   that shape yourself (don't let the app guess).
3. Set `isFallback: false` if this is a "real" AI-generated summary (vs.
   the deterministic fallback), and set `sourceType` honestly based on
   what your provider actually saw (abstract only vs. full text).
4. Register it in `lib/summary/index.ts`:

   ```ts
   import { OllamaSummaryProvider } from "./ollamaProvider";
   const PROVIDERS: Record<string, SummaryProvider> = {
     deterministic: DeterministicSummaryProvider,
     ollama: OllamaSummaryProvider,
   };
   ```

5. Set `SUMMARY_PROVIDER=ollama` in `.env`. Nothing else in the app
   changes — the ingestion pipeline, UI, and database schema are all
   provider-agnostic.

### Example targets for a future free provider

- **Ollama** (local LLM, e.g. a small quantized model): `SummaryProvider`
  implementation does a `fetch("http://localhost:11434/api/generate", ...)`
  and parses the model's JSON/text response into the schema.
- **A custom Python summarization microservice**: implementation does a
  `fetch(process.env.SUMMARY_PROVIDER_ENDPOINT, { method: "POST", body:
  JSON.stringify(input) })` and validates the JSON response with
  `StructuredMedicalSummarySchema.parse(...)`.
- **Manual summaries**: a provider that just looks up a hand-written
  summary keyed by PMID/DOI from a local JSON/CSV file, falling back to
  the deterministic provider when no manual entry exists.

`OpenRouterSummaryProvider` (§1) is a real, shipped example of exactly this
pattern — read it (`lib/summary/openRouterProvider.ts`) as a template. The
targets above aren't implemented yet — the interface, schema, and registry
are the hooks. `SUMMARY_PROVIDER_ENDPOINT` is already reserved in
`.env.example` for a provider that needs a custom endpoint URL.

## 6. Environment variables

| Variable | Purpose |
|---|---|
| `SUMMARY_PROVIDER` | Which provider to use (`deterministic` by default; `openrouter` to enable the free LLM provider). |
| `OPTIONAL_LLM_API_KEY` | Required only for `openrouter`. Free key from [openrouter.ai/keys](https://openrouter.ai/keys). Never required by the app itself. |
| `OPENROUTER_MODEL` | Optional — which OpenRouter model to call. Defaults to `minimax/minimax-m3:free`. Must support `response_format: json_object`. |
| `SUMMARY_PROVIDER_ENDPOINT` | Optional — URL for a future remote/local summarization service, if you add one. Unused by `deterministic`/`openrouter`. |

## 7. Anti-hallucination rules (apply to every provider)

- Never fabricate patient numbers, outcomes, hazard ratios, confidence
  intervals, p-values, doses, follow-up duration, inclusion criteria,
  subgroup findings, limitations, or guideline recommendations.
- If information isn't available in the source material, use
  `"Kaynak veride belirtilmemiş."` or omit the field — never guess.
- `limitations` must only ever be populated when the source explicitly
  states them (e.g. a labeled "Limitations:" section) or when they are
  unambiguously derivable from the study design metadata itself. Do not
  synthesize generic limitations.

## 8. Fallback behavior

If a configured provider throws (network error, malformed output,
schema-validation failure), the ingestion pipeline (`lib/ingestion/
pipeline.ts`, Stage 8) catches the error, logs it to the `IngestionRun`
record, and:

- **Persists the article without a summary** rather than failing the
  whole ingestion run.
- The UI shows the article with a "Özet oluşturulamadı — yeniden
  oluşturmayı deneyin" state and a "Regenerate Summary" action.

The deterministic provider is the implicit "last resort" — it has no
external dependencies, so in practice it essentially never fails except on
malformed input. `OpenRouterSummaryProvider` builds this in one layer
earlier: it catches its own failures (missing key, HTTP error, rate limit,
timeout, malformed JSON, schema mismatch) internally and calls
`DeterministicSummaryProvider.generateSummary()` directly, so the pipeline
sees a successful (fallback) summary rather than a thrown error in the
common case of a free-tier rate limit being hit.

## 9. How summaries are stored

Each `Article` has zero or more `Summary` rows (`prisma/schema.prisma`).
Only one is marked `isCurrent: true` at a time — that's the one the UI
displays. Older summaries are kept (not deleted) with `isCurrent: false`,
preserving `provider`, `providerVersion`, `schemaVersion`, `sourceType`,
and `generatedAt` for each, so you can audit how a summary changed after
switching providers.

## 10. How to regenerate existing summaries

**Single article:** open the article detail page → "Özeti Yeniden
Oluştur" (Regenerate Summary) button → calls
`POST /api/articles/[id]/regenerate-summary`, which re-runs the currently
configured `SummaryProvider` against the article's already-stored
`SourceMetadata` (no re-fetch from PubMed needed) and marks the new
summary `isCurrent`.

**Batch (all articles, or all articles from a given provider):** run

```bash
npx tsx scripts/regenerate-summaries.ts [--provider deterministic] [--only-missing]
```

This iterates `Article` rows, rebuilds each `SummaryInput` from the stored
`SourceMetadata`, and calls the active provider. Use `--only-missing` to
only fill in articles that currently have no summary (e.g. after a
provider failure), or omit it to regenerate everything after upgrading a
provider.

## 11. How to test a provider independently

```bash
npx tsx scripts/test-summary-provider.ts
```

This script (see `scripts/test-summary-provider.ts`) constructs a couple
of realistic `SummaryInput` fixtures (a Phase III RCT abstract, a
guideline with no abstract) and runs them through
`getSummaryProvider().generateSummary()`, printing the validated output.
It's a fast way to check a new provider's output shape and behavior
before wiring it into the full ingestion pipeline. It does not touch the
database.
