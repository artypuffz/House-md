import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { StructuredMedicalSummarySchema, type SummaryInput } from "@/lib/summary/types";

// This sandbox's network egress policy blocks openrouter.ai, so the real
// HTTP call is mocked here — this test verifies the provider's parsing,
// validation, and fallback logic, which is what can actually break in
// code review without ever hitting the network. Run
// `npm run test-summary-provider` with a real OPTIONAL_LLM_API_KEY set to
// smoke-test the live call from an environment that can reach OpenRouter.

const baseInput: SummaryInput = {
  title: "A Phase III Trial of Drug X in Heart Failure",
  abstract: "BACKGROUND: ... METHODS: ... RESULTS: ... CONCLUSIONS: Drug X reduced events.",
  journal: "New England Journal of Medicine",
  journalTier: "A",
  articleType: "RCT_PHASE_3",
  meshTerms: ["Heart Failure"],
  publicationTypes: ["Randomized Controlled Trial"],
  sampleSize: 4200,
  isRandomized: true,
  isControlled: true,
  isMulticenter: true,
  isMultinational: false,
  isBlinded: true,
};

function mockChatCompletion(contentObj: unknown) {
  return {
    ok: true,
    status: 200,
    json: async () => ({ choices: [{ message: { content: JSON.stringify(contentObj) } }] }),
    text: async () => "",
  };
}

// Some free-tier models (observed with minimax-m3:free in production)
// wrap their JSON output in a markdown code fence despite being told not
// to — this simulates that raw response shape.
function mockFencedChatCompletion(contentObj: unknown) {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      choices: [{ message: { content: "```json\n" + JSON.stringify(contentObj, null, 2) + "\n```" } }],
    }),
    text: async () => "",
  };
}

describe("OpenRouterSummaryProvider", () => {
  const originalFetch = global.fetch;
  const originalKey = process.env.OPTIONAL_LLM_API_KEY;

  beforeEach(() => {
    process.env.OPTIONAL_LLM_API_KEY = "sk-or-v1-test-key";
    vi.resetModules();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    process.env.OPTIONAL_LLM_API_KEY = originalKey;
    vi.restoreAllMocks();
  });

  it("parses a well-formed model response into a validated StructuredMedicalSummary", async () => {
    global.fetch = vi.fn().mockResolvedValue(
      mockChatCompletion({
        bottomLine: "Drug X significantly reduced cardiovascular events versus placebo.",
        whyItMatters: "Large phase III trial in a common condition.",
        studyDesign: "Multicenter, randomized, double-blind, placebo-controlled trial.",
        population: "4,200 patients with heart failure.",
        mainResults: "Hazard ratio 0.74 (95% CI, 0.66-0.83).",
        limitations: null,
      })
    ) as unknown as typeof fetch;

    const { OpenRouterSummaryProvider } = await import("@/lib/summary/openRouterProvider");
    const summary = await OpenRouterSummaryProvider.generateSummary(baseInput);

    const validated = StructuredMedicalSummarySchema.parse(summary);
    expect(validated.provider).toBe("openrouter");
    expect(validated.isFallback).toBe(false);
    expect(validated.sourceType).toBe("ABSTRACT");
    expect(validated.bottomLine).toContain("Drug X");
    expect(validated.limitations).toBeUndefined();
  });

  it("strips a markdown code fence around the JSON before parsing (real-world model behavior)", async () => {
    global.fetch = vi.fn().mockResolvedValue(
      mockFencedChatCompletion({
        bottomLine: "Drug X significantly reduced cardiovascular events versus placebo.",
        mainResults: "Hazard ratio 0.74 (95% CI, 0.66-0.83).",
      })
    ) as unknown as typeof fetch;

    const { OpenRouterSummaryProvider } = await import("@/lib/summary/openRouterProvider");
    const summary = await OpenRouterSummaryProvider.generateSummary(baseInput);

    expect(summary.provider).toBe("openrouter");
    expect(summary.isFallback).toBe(false);
    expect(summary.bottomLine).toContain("Drug X");
  });

  it("falls back to the deterministic provider when the model returns malformed JSON", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content: "not valid json {{{" } }] }),
      text: async () => "",
    }) as unknown as typeof fetch;

    const { OpenRouterSummaryProvider } = await import("@/lib/summary/openRouterProvider");
    const summary = await OpenRouterSummaryProvider.generateSummary(baseInput);

    expect(summary.provider).toBe("deterministic");
    expect(summary.isFallback).toBe(true);
  });

  it("surfaces the real error message when OpenRouter returns HTTP 200 with an error payload", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ error: { message: "Provider returned an internal error" } }),
      text: async () => "",
    }) as unknown as typeof fetch;
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const { OpenRouterSummaryProvider } = await import("@/lib/summary/openRouterProvider");
    const summary = await OpenRouterSummaryProvider.generateSummary(baseInput);

    expect(summary.provider).toBe("deterministic");
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("Provider returned an internal error"));
  });

  it("includes finish_reason in the fallback warning when the model returns no content", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: {}, finish_reason: "content_filter" }] }),
      text: async () => "",
    }) as unknown as typeof fetch;
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const { OpenRouterSummaryProvider } = await import("@/lib/summary/openRouterProvider");
    await OpenRouterSummaryProvider.generateSummary(baseInput);

    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining("content_filter"));
  });

  it("falls back to the deterministic provider on an HTTP error", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({}),
      text: async () => "rate limited",
    }) as unknown as typeof fetch;

    const { OpenRouterSummaryProvider } = await import("@/lib/summary/openRouterProvider");
    const summary = await OpenRouterSummaryProvider.generateSummary(baseInput);

    expect(summary.provider).toBe("deterministic");
    expect(summary.isFallback).toBe(true);
  });

  it("falls back to the deterministic provider when no API key is configured", async () => {
    delete process.env.OPTIONAL_LLM_API_KEY;
    global.fetch = vi.fn() as unknown as typeof fetch;

    const { OpenRouterSummaryProvider } = await import("@/lib/summary/openRouterProvider");
    const summary = await OpenRouterSummaryProvider.generateSummary(baseInput);

    expect(summary.provider).toBe("deterministic");
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it("never fabricates a limitations field even when the model omits it", async () => {
    global.fetch = vi.fn().mockResolvedValue(
      mockChatCompletion({ bottomLine: "x" })
    ) as unknown as typeof fetch;

    const { OpenRouterSummaryProvider } = await import("@/lib/summary/openRouterProvider");
    const summary = await OpenRouterSummaryProvider.generateSummary(baseInput);

    expect(summary.limitations).toBeUndefined();
  });
});
