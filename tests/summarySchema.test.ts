import { describe, it, expect } from "vitest";
import { StructuredMedicalSummarySchema, SummaryInputSchema, NOT_STATED } from "@/lib/summary/types";
import { DeterministicSummaryProvider } from "@/lib/summary/deterministicProvider";

describe("StructuredMedicalSummarySchema", () => {
  it("accepts a minimal valid summary", () => {
    const result = StructuredMedicalSummarySchema.safeParse({
      bottomLine: "Some conclusion.",
      sourceType: "ABSTRACT",
      provider: "deterministic",
      providerVersion: "1.0.0",
      isFallback: true,
      schemaVersion: 1,
    });
    expect(result.success).toBe(true);
  });

  it("rejects a summary missing the required bottomLine field", () => {
    const result = StructuredMedicalSummarySchema.safeParse({
      sourceType: "ABSTRACT",
      provider: "deterministic",
      providerVersion: "1.0.0",
      isFallback: true,
      schemaVersion: 1,
    });
    expect(result.success).toBe(false);
  });

  it("rejects an invalid sourceType", () => {
    const result = StructuredMedicalSummarySchema.safeParse({
      bottomLine: "x",
      sourceType: "MADE_UP_SOURCE",
      provider: "deterministic",
      providerVersion: "1.0.0",
      isFallback: true,
      schemaVersion: 1,
    });
    expect(result.success).toBe(false);
  });

  it("rejects a schemaVersion other than 1", () => {
    const result = StructuredMedicalSummarySchema.safeParse({
      bottomLine: "x",
      sourceType: "ABSTRACT",
      provider: "deterministic",
      providerVersion: "1.0.0",
      isFallback: true,
      schemaVersion: 2,
    });
    expect(result.success).toBe(false);
  });
});

describe("SummaryInputSchema", () => {
  it("applies defaults for optional design flags", () => {
    const parsed = SummaryInputSchema.parse({
      title: "t",
      journal: "j",
      journalTier: "UNRANKED",
      articleType: "OTHER",
    });
    expect(parsed.isRandomized).toBe(false);
    expect(parsed.meshTerms).toEqual([]);
  });
});

describe("DeterministicSummaryProvider anti-hallucination behavior", () => {
  it("never fabricates a limitations section when none is present in the source", async () => {
    const summary = await DeterministicSummaryProvider.generateSummary({
      title: "A study with no structured abstract",
      abstract: "This is a short unstructured abstract with a conclusion sentence.",
      journal: "Some Journal",
      journalTier: "UNRANKED",
      articleType: "OTHER",
      meshTerms: [],
      publicationTypes: [],
      isRandomized: false,
      isControlled: false,
      isMulticenter: false,
      isMultinational: false,
      isBlinded: false,
    });
    expect(summary.limitations).toBeUndefined();
  });

  it("uses the explicit 'not stated in source' marker instead of guessing when no abstract exists", async () => {
    const summary = await DeterministicSummaryProvider.generateSummary({
      title: "A guideline with no abstract",
      journal: "Some Journal",
      journalTier: "B",
      articleType: "GUIDELINE",
      meshTerms: [],
      publicationTypes: ["Practice Guideline"],
      isRandomized: false,
      isControlled: false,
      isMulticenter: false,
      isMultinational: false,
      isBlinded: false,
    });
    expect(summary.sourceType).toBe("METADATA_ONLY");
    expect(summary.population).toBe(NOT_STATED);
    expect(summary.intervention).toBe(NOT_STATED);
  });

  it("marks output as isFallback (never claims to be AI-generated)", async () => {
    const summary = await DeterministicSummaryProvider.generateSummary({
      title: "t",
      journal: "j",
      journalTier: "UNRANKED",
      articleType: "OTHER",
      meshTerms: [],
      publicationTypes: [],
      isRandomized: false,
      isControlled: false,
      isMulticenter: false,
      isMultinational: false,
      isBlinded: false,
    });
    expect(summary.isFallback).toBe(true);
    const validated = StructuredMedicalSummarySchema.parse(summary);
    expect(validated.provider).toBe("deterministic");
  });

  it("appends a factual caution note when the outcome is a surrogate endpoint", async () => {
    const summary = await DeterministicSummaryProvider.generateSummary({
      title: "t",
      journal: "j",
      journalTier: "UNRANKED",
      articleType: "RCT",
      meshTerms: [],
      publicationTypes: [],
      isRandomized: true,
      isControlled: false,
      isMulticenter: false,
      isMultinational: false,
      isBlinded: false,
      outcomeType: "SURROGATE",
    });
    expect(summary.whyItMatters).toContain("surrogate");
  });

  it("appends a caution note when the trial was stopped early for efficacy", async () => {
    const summary = await DeterministicSummaryProvider.generateSummary({
      title: "t",
      journal: "j",
      journalTier: "UNRANKED",
      articleType: "RCT",
      meshTerms: [],
      publicationTypes: [],
      isRandomized: true,
      isControlled: false,
      isMulticenter: false,
      isMultinational: false,
      isBlinded: false,
      wasStoppedEarly: true,
      stoppedEarlyReason: "EFFICACY",
    });
    expect(summary.whyItMatters).toContain("erken durdurulmuş");
  });

  it("does not add any caution note when no EBM facts are present", async () => {
    const summaryWithFacts = await DeterministicSummaryProvider.generateSummary({
      title: "t",
      journal: "j",
      journalTier: "UNRANKED",
      articleType: "RCT",
      meshTerms: [],
      publicationTypes: [],
      isRandomized: true,
      isControlled: false,
      isMulticenter: false,
      isMultinational: false,
      isBlinded: false,
      outcomeType: "SURROGATE",
    });
    const summaryWithoutFacts = await DeterministicSummaryProvider.generateSummary({
      title: "t",
      journal: "j",
      journalTier: "UNRANKED",
      articleType: "RCT",
      meshTerms: [],
      publicationTypes: [],
      isRandomized: true,
      isControlled: false,
      isMulticenter: false,
      isMultinational: false,
      isBlinded: false,
    });
    expect(summaryWithoutFacts.whyItMatters!.length).toBeLessThan(summaryWithFacts.whyItMatters!.length);
  });
});
