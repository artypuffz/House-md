// Importance scoring heuristic (build brief §14-16, §54-55).
//
// IMPORTANT: this produces an internal prioritization heuristic (0-100),
// not a validated bibliometric score. Weights live in
// lib/config/scoring.ts so they stay editable in one place.

import { SCORING_WEIGHTS } from "./config/scoring";
import type { ArticleType, EarlyStoppingReason } from "./classification";
import type { OutcomeType } from "./outcomeClassification";

export interface ScoringFactor {
  factor: string;
  points: number;
  explanation: string;
}

export interface ScoringInput {
  articleType: ArticleType;
  isControlled: boolean;
  isMulticenter: boolean;
  isMultinational: boolean;
  isBlinded: boolean;
  sampleSize?: number;
  journalTier: "A" | "B" | "UNRANKED";
  title: string;
  abstract?: string;
  outcomeType?: OutcomeType;
  wasStoppedEarly?: boolean;
  stoppedEarlyReason?: EarlyStoppingReason;
}

export interface ScoringResult {
  score: number;
  label: "MUST_READ" | "IMPORTANT" | "WORTH_KNOWING" | "LOW_PRIORITY";
  factors: ScoringFactor[];
}

const RANDOMIZED_TYPES: ArticleType[] = ["RCT", "RCT_PHASE_1", "RCT_PHASE_2", "RCT_PHASE_3"];

export function computeImportance(input: ScoringInput): ScoringResult {
  const factors: ScoringFactor[] = [];
  const w = SCORING_WEIGHTS;

  const base = w.articleTypeBase[input.articleType] ?? w.articleTypeBase.OTHER;
  factors.push({
    factor: "Çalışma tipi",
    points: base,
    explanation: `Sınıflandırılan çalışma tipi: ${input.articleType}`,
  });

  const isRandomized = RANDOMIZED_TYPES.includes(input.articleType);
  if (isRandomized) {
    factors.push({ factor: "Randomize tasarım", points: w.randomizedBonus, explanation: "Randomize kontrollü çalışma tasarımı." });
  }
  if (input.isControlled) {
    factors.push({ factor: "Kontrollü tasarım", points: w.controlledBonus, explanation: "Kontrol/plasebo grubu mevcut." });
  }
  if (input.isMulticenter) {
    factors.push({ factor: "Çok merkezli", points: w.multicenterBonus, explanation: "Çalışma birden fazla merkezde yürütülmüş." });
  }
  if (input.isMultinational) {
    factors.push({ factor: "Çok uluslu", points: w.multinationalBonus, explanation: "Çalışma birden fazla ülkede yürütülmüş." });
  }
  if (input.isBlinded) {
    factors.push({ factor: "Körleme", points: w.blindedBonus, explanation: "Tek veya çift kör tasarım." });
  }

  if (input.sampleSize) {
    const tier = w.sampleSizeThresholds.find((t) => input.sampleSize! >= t.min);
    if (tier) {
      factors.push({
        factor: "Örneklem büyüklüğü",
        points: tier.points,
        explanation: `Yaklaşık ${input.sampleSize.toLocaleString("tr-TR")} katılımcı.`,
      });
    }
  }

  const text = `${input.title} ${input.abstract ?? ""}`.toLowerCase();
  const matchedKeywords = w.clinicalRelevanceKeywords.filter((kw) => text.includes(kw));
  if (matchedKeywords.length > 0) {
    const points = Math.min(
      matchedKeywords.length * w.clinicalRelevanceKeywordPoints,
      w.clinicalRelevanceKeywordCap
    );
    factors.push({
      factor: "Klinik olarak anlamlı sonlanım noktaları",
      points,
      explanation: `Tespit edilen anahtar sonlanım noktaları: ${matchedKeywords.slice(0, 4).join(", ")}`,
    });
  }

  const journalBonus = w.journalTierBonus[input.journalTier] ?? 0;
  if (journalBonus > 0) {
    factors.push({
      factor: "Dergi sinyali",
      points: journalBonus,
      explanation:
        input.journalTier === "A"
          ? "Geniş etkili, üst düzey genel tıp dergisi (editoryal sınıflandırma)."
          : "Etkili bir uzmanlık dergisi (editoryal sınıflandırma).",
    });
  }

  if (input.outcomeType === "SURROGATE") {
    factors.push({
      factor: "Surrogate sonlanım noktası",
      points: w.surrogateOutcomePenalty,
      explanation: "Birincil sonlanım noktası hasta-merkezli değil, bir surrogate/biyobelirteç ölçümü.",
    });
  }

  if (input.wasStoppedEarly && input.stoppedEarlyReason === "EFFICACY") {
    factors.push({
      factor: "Erken sonlandırma (fayda için)",
      points: w.stoppedEarlyForEfficacyPenalty,
      explanation: "Çalışma fayda nedeniyle erken durdurulmuş; etki büyüklüğü abartılmış olabilir.",
    });
  }

  const rawTotal = factors.reduce((sum, f) => sum + f.points, 0);
  const score = Math.max(0, Math.min(w.maxScore, Math.round(rawTotal)));

  let label: ScoringResult["label"];
  if (score >= w.labelThresholds.MUST_READ) label = "MUST_READ";
  else if (score >= w.labelThresholds.IMPORTANT) label = "IMPORTANT";
  else if (score >= w.labelThresholds.WORTH_KNOWING) label = "WORTH_KNOWING";
  else label = "LOW_PRIORITY";

  return { score, label, factors };
}

export interface PracticeImpactResult {
  practiceImpact: "YES" | "POSSIBLY" | "NOT_YET" | "UNCLEAR";
  practiceImpactReason: string;
}

/**
 * Conservative practice-impact heuristic (build brief §16). Never infers
 * "YES" from statistical significance alone — only an explicit guideline
 * document gets an automatic YES. Everything else is graded down to
 * UNCLEAR when the signal is weak, per the "prefer UNCLEAR over
 * speculation" instruction.
 */
export function derivePracticeImpact(articleType: ArticleType, score: number): PracticeImpactResult {
  if (articleType === "GUIDELINE" || articleType === "CONSENSUS_STATEMENT") {
    return {
      practiceImpact: "YES",
      practiceImpactReason: "Resmi bir klinik kılavuz veya konsensüs belgesi; tanımı gereği klinik pratiği yönlendirir.",
    };
  }

  const highEvidenceTypes: ArticleType[] = ["META_ANALYSIS", "SYSTEMATIC_REVIEW", "RCT_PHASE_3", "RCT"];
  if (highEvidenceTypes.includes(articleType)) {
    if (score >= 75) {
      return {
        practiceImpact: "POSSIBLY",
        practiceImpactReason:
          "Yüksek kanıt düzeyi ve klinik olarak anlamlı sonlanım noktaları mevcut; ancak tek bir çalışma genellikle kılavuz değişikliği için yeterli değildir — mevcut kanıtla tutarlılığı doğrulanmalıdır.",
      };
    }
    if (score >= 50) {
      return {
        practiceImpact: "NOT_YET",
        practiceImpactReason: "Kanıt düzeyi orta; mevcut klinik pratiği kısa vadede değiştirmesi beklenmiyor.",
      };
    }
  }

  return {
    practiceImpact: "UNCLEAR",
    practiceImpactReason: "Kaynak veriden bu çalışmanın klinik pratiği değiştirip değiştirmeyeceği güvenilir şekilde çıkarılamıyor.",
  };
}
