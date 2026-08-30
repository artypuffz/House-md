// SummaryProvider input/output contract. See docs/SUMMARIZATION.md for the
// full architecture write-up and instructions on plugging in a new
// provider (e.g. a future local/free LLM summarizer).

import { z } from "zod";

export const NOT_STATED = "Kaynak veride belirtilmemiş.";

// --- Input --------------------------------------------------------------

export const AbstractSectionSchema = z.object({
  label: z.string(),
  text: z.string(),
});

export const SummaryInputSchema = z.object({
  pmid: z.string().optional(),
  doi: z.string().optional(),
  title: z.string(),
  abstract: z.string().optional(),
  abstractStructured: z.array(AbstractSectionSchema).optional(),
  journal: z.string(),
  journalTier: z.enum(["A", "B", "UNRANKED"]),
  articleType: z.string(),
  meshTerms: z.array(z.string()).default([]),
  publicationTypes: z.array(z.string()).default([]),
  sampleSize: z.number().optional(),
  isRandomized: z.boolean().default(false),
  isControlled: z.boolean().default(false),
  isMulticenter: z.boolean().default(false),
  isMultinational: z.boolean().default(false),
  isBlinded: z.boolean().default(false),
  // Only ever populated with legally obtained open-access text. Unused by
  // the default deterministic provider in v1; wired for future providers.
  openAccessFullText: z.string().optional(),

  // EBM appraisal facts — pre-computed deterministically upstream (see
  // lib/outcomeClassification.ts, lib/fundingClassification.ts,
  // lib/statistics.ts, detectEarlyStopping() in lib/classification.ts).
  // Providers may reference these as established FACTS in their narrative
  // output, but must never guess/override them.
  outcomeType: z.enum(["HARD_CLINICAL", "SURROGATE", "UNCLEAR"]).optional(),
  wasStoppedEarly: z.boolean().optional(),
  stoppedEarlyReason: z.enum(["EFFICACY", "FUTILITY", "SAFETY", "UNSPECIFIED"]).optional(),
  arrNnt: z
    .object({
      treatmentRatePercent: z.number(),
      controlRatePercent: z.number(),
      arrPercentPoints: z.number(),
      nnt: z.number(),
      direction: z.enum(["BENEFIT", "HARM"]),
    })
    .optional(),
  fundingClassification: z.enum(["INDUSTRY", "PUBLIC_NONPROFIT", "MIXED", "UNKNOWN"]).optional(),
  fundingRawText: z.string().optional(),
});

export type SummaryInput = z.infer<typeof SummaryInputSchema>;

// --- Output ---------------------------------------------------------------

export const SummarySourceTypeSchema = z.enum([
  "ABSTRACT",
  "OPEN_ACCESS_FULL_TEXT",
  "METADATA_ONLY",
  "OTHER_VERIFIED_SOURCE",
]);
export type SummarySourceType = z.infer<typeof SummarySourceTypeSchema>;

export const StructuredMedicalSummarySchema = z.object({
  bottomLine: z.string().min(1),
  whyItMatters: z.string().optional(),
  studyDesign: z.string().optional(),
  population: z.string().optional(),
  intervention: z.string().optional(),
  comparator: z.string().optional(),
  primaryOutcome: z.string().optional(),
  mainResults: z.string().optional(),
  clinicalTakeaway: z.string().optional(),
  limitations: z.string().optional(),

  sourceType: SummarySourceTypeSchema,
  provider: z.string(),
  providerVersion: z.string(),
  isFallback: z.boolean(),
  schemaVersion: z.literal(1),
});

export type StructuredMedicalSummary = z.infer<typeof StructuredMedicalSummarySchema>;

/** Every SummaryProvider implementation must satisfy this interface. */
export interface SummaryProvider {
  readonly name: string;
  readonly version: string;
  generateSummary(input: SummaryInput): Promise<StructuredMedicalSummary>;
}
