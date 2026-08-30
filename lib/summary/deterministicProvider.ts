// DeterministicSummaryProvider — the default, $0, no-API-key summarizer.
//
// It does NOT pretend to be AI. It organizes structured/labeled abstract
// sections (Background/Methods/Results/Conclusion, when PubMed provides
// them) into the StructuredMedicalSummary schema, and otherwise falls
// back to explicit "Kaynak veride belirtilmemiş." rather than inventing
// content. See build brief §21 (anti-hallucination) and §24 (fallback
// requirements), and docs/SUMMARIZATION.md.

import {
  NOT_STATED,
  type SummaryInput,
  type StructuredMedicalSummary,
  type SummaryProvider,
} from "./types";

const PROVIDER_NAME = "deterministic";
const PROVIDER_VERSION = "1.0.0";

// Factual, deterministic caution notes derived from pre-computed EBM
// appraisal facts (see lib/outcomeClassification.ts,
// lib/fundingClassification.ts, lib/statistics.ts, detectEarlyStopping()
// in lib/classification.ts). These are never guessed here — they only
// restate what was already established upstream, so appending them is
// safe under the anti-hallucination policy.
function buildEbmCautionNotes(input: SummaryInput): string[] {
  const notes: string[] = [];

  if (input.outcomeType === "SURROGATE") {
    notes.push(
      "Birincil sonlanım noktası bir surrogate/biyobelirteç ölçümüdür; hasta için doğrudan önemli bir sonuç (ölüm, hastane yatışı vb.) değildir."
    );
  }

  if (input.wasStoppedEarly) {
    const reasonText =
      input.stoppedEarlyReason === "EFFICACY"
        ? "fayda nedeniyle erken durdurulmuş — bu tür çalışmalarda etki büyüklüğü abartılmış olabilir"
        : input.stoppedEarlyReason === "FUTILITY"
        ? "etkisizlik (fayda görülmemesi) nedeniyle erken durdurulmuş"
        : input.stoppedEarlyReason === "SAFETY"
        ? "güvenlik endişesi nedeniyle erken durdurulmuş"
        : "erken durdurulmuş";
    notes.push(`Çalışma ${reasonText}.`);
  }

  if (input.fundingClassification === "INDUSTRY") {
    notes.push("Çalışma endüstri (ilaç/cihaz şirketi) finansmanı ile yürütülmüştür.");
  } else if (input.fundingClassification === "MIXED") {
    notes.push("Çalışma hem endüstri hem de kamu/kâr amacı gütmeyen kaynaklardan finanse edilmiştir.");
  }

  return notes;
}

const SECTION_ALIASES: Record<string, string[]> = {
  background: ["background", "objective", "objectives", "purpose", "aim", "aims", "introduction", "rationale"],
  methods: ["methods", "method", "design", "setting", "participants", "patients", "population"],
  intervention: ["intervention", "interventions", "treatment", "exposure"],
  comparator: ["comparison", "comparator", "control"],
  outcome: ["outcome", "outcomes", "main outcome measures", "primary outcome", "measurements"],
  results: ["results", "result", "findings", "main results"],
  conclusion: ["conclusion", "conclusions", "interpretation", "significance"],
  limitations: ["limitations", "limitation"],
};

function findSection(
  sections: { label: string; text: string }[] | undefined,
  keys: string[]
): string | undefined {
  if (!sections) return undefined;
  const found = sections.find((s) =>
    keys.some((k) => s.label.toLowerCase().includes(k))
  );
  return found?.text.trim();
}

function firstSentences(text: string, maxChars: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars) return trimmed;
  const cut = trimmed.slice(0, maxChars);
  const lastPeriod = cut.lastIndexOf(". ");
  return (lastPeriod > 40 ? cut.slice(0, lastPeriod + 1) : cut).trim() + (lastPeriod > 40 ? "" : "…");
}

function buildStudyDesign(input: SummaryInput): string | undefined {
  const parts: string[] = [];
  if (input.isMulticenter) parts.push("multicenter");
  if (input.isMultinational) parts.push("multinational");
  if (input.isRandomized) parts.push("randomized");
  if (input.isBlinded) parts.push("blinded");
  if (input.isControlled) parts.push("controlled");

  const typeLabel = humanReadableArticleType(input.articleType);
  if (parts.length === 0 && !typeLabel) return undefined;
  const prefix = parts.length > 0 ? capitalize(parts.join(", ")) + " " : "";
  return `${prefix}${typeLabel ?? "çalışma"}.`.trim();
}

function humanReadableArticleType(articleType: string): string | undefined {
  const map: Record<string, string> = {
    RCT: "randomize kontrollü çalışma",
    RCT_PHASE_1: "Faz I klinik çalışma",
    RCT_PHASE_2: "Faz II klinik çalışma",
    RCT_PHASE_3: "Faz III klinik çalışma",
    SYSTEMATIC_REVIEW: "sistematik derleme",
    META_ANALYSIS: "meta-analiz",
    GUIDELINE: "klinik kılavuz",
    CONSENSUS_STATEMENT: "konsensüs bildirgesi",
    PROSPECTIVE_COHORT: "prospektif kohort çalışması",
    RETROSPECTIVE_COHORT: "retrospektif kohort çalışması",
    CASE_CONTROL: "vaka-kontrol çalışması",
    CROSS_SECTIONAL: "kesitsel çalışma",
    DIAGNOSTIC_STUDY: "tanısal doğruluk çalışması",
    PROGNOSTIC_STUDY: "prognostik çalışma",
    COMPARATIVE_EFFECTIVENESS: "karşılaştırmalı etkinlik çalışması",
    PUBLIC_HEALTH: "halk sağlığı çalışması",
    TRANSLATIONAL: "translasyonel araştırma",
    BASIC_SCIENCE: "temel bilim araştırması",
    REVIEW: "derleme",
  };
  return map[articleType];
}

function capitalize(s: string): string {
  return s.length > 0 ? s[0].toUpperCase() + s.slice(1) : s;
}

function extractResultsSentences(abstract: string): string | undefined {
  const statPattern = /[^.]*?(hazard ratio|odds ratio|risk ratio|relative risk|\bHR\b|\bOR\b|\bRR\b|confidence interval|\bCI\b|\bp\s*[<=]\s*0?\.\d+|%\s)[^.]*\./gi;
  const matches = abstract.match(statPattern);
  if (!matches || matches.length === 0) return undefined;
  return matches.slice(0, 4).map((s) => s.trim()).join(" ");
}

export const DeterministicSummaryProvider: SummaryProvider = {
  name: PROVIDER_NAME,
  version: PROVIDER_VERSION,

  async generateSummary(input: SummaryInput): Promise<StructuredMedicalSummary> {
    const hasAbstract = !!input.abstract && input.abstract.trim().length > 0;
    const sourceType: StructuredMedicalSummary["sourceType"] = input.openAccessFullText
      ? "OPEN_ACCESS_FULL_TEXT"
      : hasAbstract
      ? "ABSTRACT"
      : "METADATA_ONLY";

    const sections = input.abstractStructured;
    const sourceText = input.openAccessFullText ?? input.abstract ?? "";

    const conclusion = findSection(sections, SECTION_ALIASES.conclusion);
    const backgroundSection = findSection(sections, SECTION_ALIASES.background);
    const methodsSection = findSection(sections, SECTION_ALIASES.methods);
    const interventionSection = findSection(sections, SECTION_ALIASES.intervention);
    const comparatorSection = findSection(sections, SECTION_ALIASES.comparator);
    const outcomeSection = findSection(sections, SECTION_ALIASES.outcome);
    const resultsSection = findSection(sections, SECTION_ALIASES.results);
    const limitationsSection = findSection(sections, SECTION_ALIASES.limitations);

    let bottomLine: string;
    if (conclusion) {
      bottomLine = firstSentences(conclusion, 260);
    } else if (hasAbstract) {
      const firstStop = sourceText.indexOf(". ");
      bottomLine = firstStop > 20 ? sourceText.slice(0, firstStop + 1).trim() : firstSentences(sourceText, 220);
    } else {
      bottomLine = `${NOT_STATED} Yalnızca başlık ve üst veri mevcut; özet için orijinal kaynağa bakınız.`;
    }

    const typeLabel = humanReadableArticleType(input.articleType) ?? "bir çalışma";
    const tierNote =
      input.journalTier === "A"
        ? "geniş etkili, üst düzey genel tıp dergisi"
        : input.journalTier === "B"
        ? "etkili bir uzmanlık dergisi"
        : "bir tıp dergisi";
    const cautionNotes = buildEbmCautionNotes(input);
    const whyItMatters = [
      `Bu makale, ${input.journal} (${tierNote}) dergisinde yayımlanmış bir ${typeLabel} niteliğindedir. (Bu ifade yalnızca kaynak/tür bilgisine dayanır; klinik önem değerlendirmesi için "Bu Çalışma Neden Öncelikli?" bölümüne bakınız.)`,
      ...cautionNotes,
    ].join(" ");

    const studyDesign = buildStudyDesign(input);

    const population = methodsSection
      ? firstSentences(methodsSection, 300)
      : input.sampleSize
      ? `Toplam yaklaşık ${input.sampleSize.toLocaleString("tr-TR")} katılımcı (kaynak özette ayrıntılı popülasyon tanımı verilmemiş).`
      : NOT_STATED;

    const mainResults = resultsSection
      ? firstSentences(resultsSection, 500)
      : hasAbstract
      ? extractResultsSentences(sourceText) ?? NOT_STATED
      : NOT_STATED;

    const clinicalTakeaway = conclusion
      ? firstSentences(conclusion, 320)
      : backgroundSection
      ? NOT_STATED
      : NOT_STATED;

    const summary: StructuredMedicalSummary = {
      bottomLine,
      whyItMatters,
      studyDesign,
      population,
      intervention: interventionSection ? firstSentences(interventionSection, 250) : NOT_STATED,
      comparator: comparatorSection ? firstSentences(comparatorSection, 200) : NOT_STATED,
      primaryOutcome: outcomeSection ? firstSentences(outcomeSection, 250) : NOT_STATED,
      mainResults,
      clinicalTakeaway,
      // Only ever populated from an EXPLICIT "Limitations" section in the
      // source abstract — never inferred/invented (build brief §19, §21).
      limitations: limitationsSection ? firstSentences(limitationsSection, 300) : undefined,
      sourceType,
      provider: PROVIDER_NAME,
      providerVersion: PROVIDER_VERSION,
      isFallback: true,
      schemaVersion: 1,
    };

    return summary;
  },
};
