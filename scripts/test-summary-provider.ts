// Independent SummaryProvider smoke test. See docs/SUMMARIZATION.md §11.
// Does not touch the database — just exercises getSummaryProvider().
//
// Usage: npx tsx scripts/test-summary-provider.ts

// Standalone scripts must load .env explicitly — unlike `next dev`/`next
// build`, tsx does not do this automatically, and (unlike the other
// scripts here) this one deliberately never imports Prisma, so it can't
// rely on @prisma/client's own incidental .env loading either.
import "dotenv/config";
import { getSummaryProvider, StructuredMedicalSummarySchema, type SummaryInput } from "@/lib/summary";

const fixtures: SummaryInput[] = [
  {
    pmid: "99999001",
    doi: "10.1000/example-rct",
    title: "Efficacy of Drug X versus Placebo in Patients with Heart Failure: A Phase III Randomized Trial",
    abstract:
      "BACKGROUND: Heart failure remains a major cause of hospitalization and mortality. " +
      "METHODS: We conducted a multicenter, double-blind, placebo-controlled, phase III trial. " +
      "A total of 4,200 patients with heart failure were randomized 1:1 to receive Drug X or placebo. " +
      "RESULTS: The primary composite outcome of cardiovascular death or hospitalization occurred in 18.2% of " +
      "the Drug X group versus 24.6% of the placebo group (hazard ratio, 0.71; 95% CI, 0.63-0.80; p<0.001). " +
      "CONCLUSIONS: In patients with heart failure, Drug X significantly reduced the composite risk of " +
      "cardiovascular death or hospitalization compared with placebo. " +
      "LIMITATIONS: The trial enrolled mostly patients from high-income countries, which may limit generalizability.",
    abstractStructured: [
      { label: "BACKGROUND", text: "Heart failure remains a major cause of hospitalization and mortality." },
      {
        label: "METHODS",
        text: "We conducted a multicenter, double-blind, placebo-controlled, phase III trial. A total of 4,200 patients with heart failure were randomized 1:1 to receive Drug X or placebo.",
      },
      {
        label: "RESULTS",
        text: "The primary composite outcome of cardiovascular death or hospitalization occurred in 18.2% of the Drug X group versus 24.6% of the placebo group (hazard ratio, 0.71; 95% CI, 0.63-0.80; p<0.001).",
      },
      {
        label: "CONCLUSIONS",
        text: "In patients with heart failure, Drug X significantly reduced the composite risk of cardiovascular death or hospitalization compared with placebo.",
      },
      {
        label: "LIMITATIONS",
        text: "The trial enrolled mostly patients from high-income countries, which may limit generalizability.",
      },
    ],
    journal: "New England Journal of Medicine",
    journalTier: "A",
    articleType: "RCT_PHASE_3",
    meshTerms: ["Heart Failure", "Cardiovascular Diseases"],
    publicationTypes: ["Randomized Controlled Trial", "Clinical Trial, Phase III"],
    sampleSize: 4200,
    isRandomized: true,
    isControlled: true,
    isMulticenter: true,
    isMultinational: false,
    isBlinded: true,
  },
  {
    pmid: "99999002",
    title: "2026 Practice Guideline for Management of Atrial Fibrillation",
    journal: "Circulation",
    journalTier: "B",
    articleType: "GUIDELINE",
    meshTerms: ["Atrial Fibrillation"],
    publicationTypes: ["Practice Guideline"],
    isRandomized: false,
    isControlled: false,
    isMulticenter: false,
    isMultinational: false,
    isBlinded: false,
  },
];

async function main() {
  const provider = getSummaryProvider();
  console.log(`[test-summary-provider] Using provider: ${provider.name}@${provider.version}\n`);

  for (const input of fixtures) {
    const output = await provider.generateSummary(input);
    const validated = StructuredMedicalSummarySchema.parse(output);
    console.log(`--- ${input.title} ---`);
    console.log(JSON.stringify(validated, null, 2));
    console.log();
  }
}

main().catch((err) => {
  console.error("[test-summary-provider] Failed:", err);
  process.exitCode = 1;
});
