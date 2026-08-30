// Funding / conflict-of-interest transparency.
//
// EBM rationale: industry-sponsored trials have a well-documented tendency
// toward more favorable reported effect sizes than independently funded
// ones. This doesn't invalidate a trial, but it's exactly the kind of
// context a critical reader wants visible rather than buried.
//
// Always keeps the raw funding statement (verbatim from the source) for
// transparency — the classification label is a best-effort hint, not a
// replacement for reading it yourself. If no funding statement is found
// anywhere, both the classification (UNKNOWN) and raw text (undefined)
// say so honestly rather than guessing.

export type FundingClassification = "INDUSTRY" | "PUBLIC_NONPROFIT" | "MIXED" | "UNKNOWN";

export interface FundingResult {
  classification: FundingClassification;
  rawText?: string;
}

const FUNDING_SENTENCE_PATTERN = /(?:funded|supported|sponsored)\s+by\s+([^.;]+)[.;]/i;

const INDUSTRY_SUFFIX_PATTERN =
  /\b(pharmaceuticals?|pharma|biosciences|biotech(?:nology)?|laboratories|gmbh|s\.a\.|co\.,?\s*ltd|inc\.?|ltd\.?|llc|corp(?:oration)?\.?)\b/i;

const KNOWN_INDUSTRY_NAMES = [
  "pfizer", "novartis", "roche", "merck", "astrazeneca", "glaxosmithkline", "gsk", "sanofi",
  "bristol myers squibb", "bristol-myers squibb", "eli lilly", "johnson & johnson", "janssen",
  "abbvie", "amgen", "gilead", "bayer", "boehringer ingelheim", "novo nordisk", "regeneron",
  "moderna", "biontech", "takeda", "biogen", "vertex", "genentech",
];

const PUBLIC_NONPROFIT_PATTERN =
  /\b(national institutes? of health|\bnih\b|national institute|medical research council|wellcome trust|ministry of health|european union|horizon (?:2020|europe)|foundation|charity|non-?profit|university|department of health|world health organization|\bwho\b)\b/i;

function matchesIndustry(text: string): boolean {
  const lower = text.toLowerCase();
  return INDUSTRY_SUFFIX_PATTERN.test(text) || KNOWN_INDUSTRY_NAMES.some((name) => lower.includes(name));
}

function matchesPublicNonprofit(text: string): boolean {
  return PUBLIC_NONPROFIT_PATTERN.test(text);
}

function classifyText(text: string): FundingClassification {
  const industry = matchesIndustry(text);
  const publicNonprofit = matchesPublicNonprofit(text);
  if (industry && publicNonprofit) return "MIXED";
  if (industry) return "INDUSTRY";
  if (publicNonprofit) return "PUBLIC_NONPROFIT";
  return "UNKNOWN";
}

export function classifyFunding(params: {
  // Structured funding-group text from JATS full text (Europe PMC) — most
  // reliable source when available.
  fundingStatementFromFullText?: string;
  abstract?: string;
}): FundingResult {
  const { fundingStatementFromFullText, abstract } = params;

  if (fundingStatementFromFullText && fundingStatementFromFullText.trim()) {
    return { classification: classifyText(fundingStatementFromFullText), rawText: fundingStatementFromFullText.trim() };
  }

  if (abstract) {
    const match = abstract.match(FUNDING_SENTENCE_PATTERN);
    if (match) {
      const rawText = match[1].trim();
      return { classification: classifyText(rawText), rawText };
    }
  }

  return { classification: "UNKNOWN", rawText: undefined };
}
