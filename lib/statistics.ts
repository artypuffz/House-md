// Absolute Risk Reduction / Number Needed to Treat (or Harm) extraction.
//
// EBM rationale: relative measures (hazard ratio, relative risk) alone can
// overstate clinical significance — the classic example is a "50% relative
// risk reduction" that's actually an absolute drop from 2% to 1%. Showing
// ARR/NNT alongside the relative measure gives a truer sense of the
// effect's real-world magnitude.
//
// This is intentionally conservative (build brief §19: "Do NOT calculate
// NNT unless sufficient reliable data are available and the calculation is
// explicitly implemented correctly"). It only computes a result when
// exactly ONE unambiguous "X% ... versus/vs Y% ..." pattern is found in
// the text — zero matches or multiple conflicting candidate matches both
// return undefined rather than guessing which pair of numbers is right.

export type NntDirection = "BENEFIT" | "HARM";

export interface ArrNntResult {
  treatmentRatePercent: number;
  controlRatePercent: number;
  arrPercentPoints: number; // absolute difference, in percentage points
  nnt: number; // rounded up (ceiling) — "at least this many patients"
  direction: NntDirection;
}

// Matches phrasing like:
//   "occurred in 18.2% of the Drug X group versus 24.6% of the placebo group"
//   "developed in 11.2% ... compared with 16.7% ..."
//
// Deliberately requires an "occurred in / developed in / experienced by /
// reported in / observed in / seen in" trigger phrase immediately before
// the first percentage. This restricts extraction to genuine binary EVENT
// rates (an adverse/composite outcome happening to X% of patients), where
// "higher = worse" is a safe, near-universal reporting convention.
//
// Without this anchor, the same "X% ... versus Y%" shape also matches
// response/reduction/improvement metrics (e.g. "Lp(a) levels reduced by
// 68% versus 4%", "response rate was 45% vs 30%") where higher is BETTER —
// blindly assuming higher=worse there would compute NNH instead of NNT
// and actively mislead. Better to under-extract than to get the direction
// backwards on a clinical safety-relevant number.
//
// By medical-writing convention, the first percentage is the
// intervention/treatment arm and the second is the comparator — this is a
// documented assumption, not a certainty, which is why the UI must always
// show both raw numbers and a "kaynaktan doğrulayın" disclaimer alongside
// any computed ARR/NNT.
const EVENT_RATE_PATTERN =
  /(?:occurred in|developed in|experienced by|reported in|observed in|seen in)\s+(\d{1,3}(?:\.\d+)?)%\s*(?:of\s+(?:the\s+)?[\w\-]+(?:\s+[\w\-]+)?\s+(?:group|arm)\s*)?(?:versus|vs\.?|compared\s+(?:to|with))\s*(\d{1,3}(?:\.\d+)?)%/gi;

export function extractArrNnt(text: string | undefined): ArrNntResult | undefined {
  if (!text) return undefined;

  const matches = Array.from(text.matchAll(EVENT_RATE_PATTERN));
  if (matches.length !== 1) return undefined; // ambiguous (0 or >1) — don't guess

  const treatmentRatePercent = Number(matches[0][1]);
  const controlRatePercent = Number(matches[0][2]);

  if (
    !Number.isFinite(treatmentRatePercent) ||
    !Number.isFinite(controlRatePercent) ||
    treatmentRatePercent < 0 ||
    treatmentRatePercent > 100 ||
    controlRatePercent < 0 ||
    controlRatePercent > 100
  ) {
    return undefined;
  }

  const arrPercentPoints = Math.abs(controlRatePercent - treatmentRatePercent);
  // Below this, NNT becomes so large (or division so sensitive to rounding
  // in the source percentages) that reporting it is more misleading than
  // helpful.
  if (arrPercentPoints < 0.1) return undefined;

  const nnt = Math.ceil(100 / arrPercentPoints);
  const direction: NntDirection = treatmentRatePercent < controlRatePercent ? "BENEFIT" : "HARM";

  return { treatmentRatePercent, controlRatePercent, arrPercentPoints, nnt, direction };
}
