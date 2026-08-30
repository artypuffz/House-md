// OpenRouterSummaryProvider — first LLM-backed SummaryProvider.
//
// Calls a free-tier model on OpenRouter (https://openrouter.ai), which
// exposes many open-source models — several with a genuinely free
// (":free"-suffixed) variant — behind a single OpenAI-compatible API. This
// is an OPTIONAL upgrade over the default DeterministicSummaryProvider:
// the app still runs at $0 with zero config if OPTIONAL_LLM_API_KEY is
// unset (see docs/SUMMARIZATION.md).
//
// Safety design:
// - The model is instructed, in-prompt, to never invent numbers/claims and
//   to use the app's own "not stated" marker when the source doesn't say.
// - `sourceType`, `provider`, `providerVersion`, `isFallback`, and
//   `schemaVersion` are always set by THIS code, never trusted from the
//   model's output.
// - Every model response is Zod-validated before use. On any failure
//   (network, timeout, malformed JSON, schema mismatch, rate limit), this
//   provider transparently falls back to DeterministicSummaryProvider
//   rather than losing the article's summary entirely — matching the
//   pipeline's "no stage failure aborts the run" philosophy.

import { createThrottle, fetchWithRetry } from "@/lib/sources/http";
import { DeterministicSummaryProvider } from "./deterministicProvider";
import {
  NOT_STATED,
  StructuredMedicalSummarySchema,
  type SummaryInput,
  type StructuredMedicalSummary,
  type SummaryProvider,
} from "./types";
import { z } from "zod";

const PROVIDER_NAME = "openrouter";
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "minimax/minimax-m3:free";

// Free-tier OpenRouter models are rate-limited (commonly ~20 req/min).
// Stay well under that with a single in-flight request and a spacing gap.
const throttle = createThrottle(1, 3500);

// Only the narrative fields — everything else (sourceType, provider,
// providerVersion, isFallback, schemaVersion) is set by this module.
const ModelOutputSchema = z.object({
  bottomLine: z.string().min(1),
  whyItMatters: z.string().optional().nullable(),
  studyDesign: z.string().optional().nullable(),
  population: z.string().optional().nullable(),
  intervention: z.string().optional().nullable(),
  comparator: z.string().optional().nullable(),
  primaryOutcome: z.string().optional().nullable(),
  mainResults: z.string().optional().nullable(),
  clinicalTakeaway: z.string().optional().nullable(),
  limitations: z.string().optional().nullable(),
});

function buildPrompt(input: SummaryInput): { system: string; user: string } {
  const system = `Sen tıbbi literatür özetleyen, son derece dikkatli ve UYDURMA YAPMAYAN bir asistansın.

KURALLAR (kesinlikle uy):
1. SADECE aşağıda verilen kaynak metinde (başlık/özet/üst veri) açıkça yer alan bilgileri kullan.
2. Kaynakta yer almayan hiçbir hasta sayısı, sonuç, hazard ratio, odds ratio, risk ratio, güven aralığı, p-değeri, doz, takip süresi, dahil etme kriteri, alt grup bulgusu, kısıtlılık veya kılavuz önerisi UYDURMA.
3. Bir bilgi kaynakta yoksa, o alan için tam olarak şu metni yaz: "${NOT_STATED}"
4. Çıktı dili Türkçe olmalı; ancak "hazard ratio", "primary endpoint", "overall survival" gibi tıbbi terimler İngilizce doğal kalabilir — zorla çevirme.
5. "limitations" alanını SADECE kaynak metinde açıkça bir kısıtlılık/limitation belirtilmişse doldur; aksi halde bu alanı hiç yazma (null bırak).
6. Sana "ÖNCEDEN HESAPLANMIŞ EBM BULGULARI" olarak verilen bilgiler (surrogate sonlanım noktası, erken durdurma, finansman kaynağı gibi) sistem tarafından deterministik olarak zaten hesaplanmıştır — bunlar KESİN OLGULARDIR, sen bunları uydurmuyorsun, sadece "whyItMatters" veya "clinicalTakeaway" alanında doğal bir cümleyle belirtebilirsin. Bu bulgular verilmemişse (yok/UNCLEAR/UNKNOWN ise) hiçbir şey uydurma, hiç bahsetme.
7. Sadece geçerli JSON döndür, başka hiçbir açıklama/yorum ekleme.

Beklenen JSON şeması (tüm alanlar string veya null, "bottomLine" zorunlu):
{
  "bottomLine": string,
  "whyItMatters": string | null,
  "studyDesign": string | null,
  "population": string | null,
  "intervention": string | null,
  "comparator": string | null,
  "primaryOutcome": string | null,
  "mainResults": string | null,
  "clinicalTakeaway": string | null,
  "limitations": string | null
}`;

  const ebmFactLines: string[] = [];
  if (input.outcomeType === "SURROGATE") {
    ebmFactLines.push("- Birincil sonlanım noktası bir surrogate/biyobelirteç ölçümüdür (hasta-merkezli sert bir klinik sonlanım değildir).");
  } else if (input.outcomeType === "HARD_CLINICAL") {
    ebmFactLines.push("- Birincil sonlanım noktası hasta-merkezli sert bir klinik sonlanımdır (ölüm, hastane yatışı vb. gibi).");
  }
  if (input.wasStoppedEarly) {
    const reasonTr =
      input.stoppedEarlyReason === "EFFICACY"
        ? "fayda nedeniyle"
        : input.stoppedEarlyReason === "FUTILITY"
        ? "etkisizlik nedeniyle"
        : input.stoppedEarlyReason === "SAFETY"
        ? "güvenlik endişesi nedeniyle"
        : "belirtilmeyen bir nedenle";
    ebmFactLines.push(`- Çalışma ${reasonTr} erken durdurulmuştur.`);
  }
  if (input.fundingClassification === "INDUSTRY") {
    ebmFactLines.push("- Çalışma endüstri (ilaç/cihaz şirketi) finansmanı ile yürütülmüştür.");
  } else if (input.fundingClassification === "MIXED") {
    ebmFactLines.push("- Çalışma hem endüstri hem kamu/kâr amacı gütmeyen kaynaklardan finanse edilmiştir.");
  }
  if (input.arrNnt) {
    const nntLabel = input.arrNnt.direction === "BENEFIT" ? "NNT" : "NNH";
    ebmFactLines.push(
      `- Tahmini mutlak risk farkı: ${input.arrNnt.arrPercentPoints.toFixed(1)} puan (${input.arrNnt.treatmentRatePercent}% vs ${input.arrNnt.controlRatePercent}%), ${nntLabel} ≈ ${input.arrNnt.nnt}.`
    );
  }
  const ebmFactsBlock =
    ebmFactLines.length > 0 ? `\n\nÖNCEDEN HESAPLANMIŞ EBM BULGULARI (kesin olgular):\n${ebmFactLines.join("\n")}` : "";

  const user = `BAŞLIK: ${input.title}

DERGİ: ${input.journal} (katman: ${input.journalTier})
ÇALIŞMA TİPİ (sistem sınıflandırması): ${input.articleType}
MeSH TERİMLERİ: ${input.meshTerms.join(", ") || "yok"}
PUBMED YAYIN TÜRLERİ: ${input.publicationTypes.join(", ") || "yok"}
ÖRNEKLEM BÜYÜKLÜĞÜ (varsa): ${input.sampleSize ?? "belirtilmemiş"}
TASARIM BAYRAKLARI: randomize=${input.isRandomized}, kontrollü=${input.isControlled}, çok merkezli=${input.isMulticenter}, çok uluslu=${input.isMultinational}, kör=${input.isBlinded}${ebmFactsBlock}

ÖZET METNİ (kaynak):
${input.openAccessFullText ?? input.abstract ?? "(Bu makale için özet/abstract mevcut değil — yalnızca başlık ve üst veriye dayanarak, uydurmadan doldur.)"}`;

  return { system, user };
}

// Even with an explicit "return only JSON" instruction and
// response_format: json_object, some free-tier models (observed with
// minimax-m3:free) still wrap their output in a markdown code fence
// (```json ... ```). Strip that before parsing rather than failing.
function extractJsonPayload(content: string): string {
  const trimmed = content.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```[a-zA-Z]*\r?\n?/, "")
      .replace(/```\s*$/, "")
      .trim();
  }
  return trimmed;
}

async function callOpenRouter(input: SummaryInput, model: string, apiKey: string): Promise<Response> {
  const { system, user } = buildPrompt(input);

  return throttle.run(() =>
    fetchWithRetry(OPENROUTER_URL, {
      method: "POST",
      timeoutMs: 45000,
      retries: 1,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://github.com/medical-evidence-weekly",
        "X-Title": "Medical Evidence Weekly",
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    })
  );
}

export const OpenRouterSummaryProvider: SummaryProvider = {
  name: PROVIDER_NAME,
  version: process.env.OPENROUTER_MODEL || DEFAULT_MODEL,

  async generateSummary(input: SummaryInput): Promise<StructuredMedicalSummary> {
    const apiKey = process.env.OPTIONAL_LLM_API_KEY;
    const model = process.env.OPENROUTER_MODEL || DEFAULT_MODEL;

    if (!apiKey) {
      console.warn("[openrouter] OPTIONAL_LLM_API_KEY not set — falling back to deterministic provider.");
      return DeterministicSummaryProvider.generateSummary(input);
    }

    try {
      const res = await callOpenRouter(input, model, apiKey);
      if (!res.ok) {
        throw new Error(`OpenRouter HTTP ${res.status}: ${await res.text().catch(() => "")}`);
      }
      const json = await res.json();
      // OpenRouter sometimes returns HTTP 200 with an error payload
      // instead of a proper HTTP error status (e.g. upstream provider
      // hiccup, moderation block, out of credits on a paid model) — check
      // for that explicitly rather than reporting a generic "no content".
      if (json?.error) {
        throw new Error(`OpenRouter error: ${json.error.message ?? JSON.stringify(json.error)}`);
      }
      const content: string | undefined = json?.choices?.[0]?.message?.content;
      const finishReason: string | undefined = json?.choices?.[0]?.finish_reason;
      if (!content) {
        throw new Error(
          `OpenRouter response had no message content (finish_reason: ${finishReason ?? "unknown"})`
        );
      }

      const parsedJson = JSON.parse(extractJsonPayload(content));
      const modelOutput = ModelOutputSchema.parse(parsedJson);

      const sourceType: StructuredMedicalSummary["sourceType"] = input.openAccessFullText
        ? "OPEN_ACCESS_FULL_TEXT"
        : input.abstract
        ? "ABSTRACT"
        : "METADATA_ONLY";

      const summary: StructuredMedicalSummary = {
        bottomLine: modelOutput.bottomLine,
        whyItMatters: modelOutput.whyItMatters ?? undefined,
        studyDesign: modelOutput.studyDesign ?? undefined,
        population: modelOutput.population ?? undefined,
        intervention: modelOutput.intervention ?? undefined,
        comparator: modelOutput.comparator ?? undefined,
        primaryOutcome: modelOutput.primaryOutcome ?? undefined,
        mainResults: modelOutput.mainResults ?? undefined,
        clinicalTakeaway: modelOutput.clinicalTakeaway ?? undefined,
        limitations: modelOutput.limitations ?? undefined,
        sourceType,
        provider: PROVIDER_NAME,
        providerVersion: model,
        isFallback: false,
        schemaVersion: 1,
      };

      return StructuredMedicalSummarySchema.parse(summary);
    } catch (err) {
      console.warn(
        `[openrouter] Generation failed, falling back to deterministic provider: ${String(err)}`
      );
      return DeterministicSummaryProvider.generateSummary(input);
    }
  },
};
