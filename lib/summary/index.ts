// SummaryProvider registry. Selects the active provider from
// process.env.SUMMARY_PROVIDER. See docs/SUMMARIZATION.md for how to add
// a new provider (Ollama, a custom local endpoint, etc.) without touching
// the rest of the application.

import { DeterministicSummaryProvider } from "./deterministicProvider";
import { OpenRouterSummaryProvider } from "./openRouterProvider";
import type { SummaryProvider } from "./types";

export * from "./types";

const PROVIDERS: Record<string, SummaryProvider> = {
  deterministic: DeterministicSummaryProvider,
  openrouter: OpenRouterSummaryProvider,
  // Register future providers here, e.g.:
  // ollama: OllamaSummaryProvider,
  // "custom-endpoint": CustomEndpointSummaryProvider,
};

export function getSummaryProvider(): SummaryProvider {
  const configured = process.env.SUMMARY_PROVIDER?.trim() || "deterministic";
  const provider = PROVIDERS[configured];
  if (!provider) {
    console.warn(
      `[summary] Unknown SUMMARY_PROVIDER "${configured}" — falling back to "deterministic". ` +
        `See docs/SUMMARIZATION.md for how to register a new provider.`
    );
    return DeterministicSummaryProvider;
  }
  return provider;
}
