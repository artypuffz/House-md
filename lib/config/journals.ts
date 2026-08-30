// Journal tier configuration.
//
// The "tier" here is an internal EDITORIAL classification used as one
// modest input to the importance scoring heuristic (see
// lib/config/scoring.ts). It is NOT an impact factor and no bibliometric
// numbers are attached — see requirement #10/#11 in the build brief.
//
// Tier A: broad, extremely influential general medical/scientific journals.
// Tier B: major, widely respected specialty journals.
// Anything not listed here is "UNRANKED" — no journal-prestige bonus in
// scoring. Whether UNRANKED journals can be discovered at all is a
// separate, stricter gate controlled by DISCOVERY_MODE (see
// lib/sources/pubmed.ts): the default "journals_only" mode only ever
// discovers articles from the journals listed here.

export interface JournalDef {
  canonicalName: string;
  aliases: string[]; // alternate names / abbreviations as they appear in PubMed
  issn?: string[];
  tier: "A" | "B";
  specialtySlugs: string[]; // default specialty tags contributed by the journal itself
}

export const JOURNALS: JournalDef[] = [
  // --- Tier A: broad, extremely influential ---
  { canonicalName: "New England Journal of Medicine", aliases: ["N Engl J Med", "NEJM"], issn: ["0028-4793"], tier: "A", specialtySlugs: ["internal-medicine"] },
  { canonicalName: "The Lancet", aliases: ["Lancet"], issn: ["0140-6736"], tier: "A", specialtySlugs: ["internal-medicine"] },
  { canonicalName: "JAMA", aliases: ["JAMA", "J Am Med Assoc"], issn: ["0098-7484"], tier: "A", specialtySlugs: ["internal-medicine"] },
  { canonicalName: "BMJ", aliases: ["BMJ", "Br Med J"], issn: ["0959-8138"], tier: "A", specialtySlugs: ["internal-medicine"] },
  { canonicalName: "Nature Medicine", aliases: ["Nat Med"], issn: ["1078-8956"], tier: "A", specialtySlugs: ["translational-medicine"] },
  { canonicalName: "Nature", aliases: ["Nature"], issn: ["0028-0836"], tier: "A", specialtySlugs: ["translational-medicine"] },
  { canonicalName: "Science", aliases: ["Science"], issn: ["0036-8075"], tier: "A", specialtySlugs: ["translational-medicine"] },
  { canonicalName: "Cell", aliases: ["Cell"], issn: ["0092-8674"], tier: "A", specialtySlugs: ["translational-medicine", "genetics"] },
  { canonicalName: "PLOS Medicine", aliases: ["PLoS Med"], issn: ["1549-1277"], tier: "A", specialtySlugs: ["internal-medicine", "public-health"] },

  // --- Tier B: major specialty journals ---
  { canonicalName: "Circulation", aliases: ["Circulation"], issn: ["0009-7322"], tier: "B", specialtySlugs: ["cardiology"] },
  { canonicalName: "Journal of the American College of Cardiology", aliases: ["J Am Coll Cardiol", "JACC"], issn: ["0735-1097"], tier: "B", specialtySlugs: ["cardiology"] },
  { canonicalName: "European Heart Journal", aliases: ["Eur Heart J"], issn: ["0195-668X"], tier: "B", specialtySlugs: ["cardiology"] },
  { canonicalName: "Journal of Clinical Oncology", aliases: ["J Clin Oncol"], issn: ["0732-183X"], tier: "B", specialtySlugs: ["oncology"] },
  { canonicalName: "Lancet Oncology", aliases: ["Lancet Oncol"], issn: ["1470-2045"], tier: "B", specialtySlugs: ["oncology"] },
  { canonicalName: "Lancet Neurology", aliases: ["Lancet Neurol"], issn: ["1474-4422"], tier: "B", specialtySlugs: ["neurology"] },
  { canonicalName: "Lancet Infectious Diseases", aliases: ["Lancet Infect Dis"], issn: ["1473-3099"], tier: "B", specialtySlugs: ["infectious-diseases"] },
  { canonicalName: "Lancet Psychiatry", aliases: ["Lancet Psychiatry"], issn: ["2215-0366"], tier: "B", specialtySlugs: ["psychiatry"] },
  { canonicalName: "Lancet Respiratory Medicine", aliases: ["Lancet Respir Med"], issn: ["2213-2600"], tier: "B", specialtySlugs: ["pulmonology"] },
  { canonicalName: "Lancet Diabetes & Endocrinology", aliases: ["Lancet Diabetes Endocrinol"], issn: ["2213-8587"], tier: "B", specialtySlugs: ["endocrinology"] },
  { canonicalName: "Lancet Gastroenterology & Hepatology", aliases: ["Lancet Gastroenterol Hepatol"], issn: ["2468-1253"], tier: "B", specialtySlugs: ["gastroenterology", "hepatology"] },
  { canonicalName: "Lancet Haematology", aliases: ["Lancet Haematol"], issn: ["2352-3026"], tier: "B", specialtySlugs: ["hematology"] },
  { canonicalName: "Lancet Rheumatology", aliases: ["Lancet Rheumatol"], issn: ["2665-9913"], tier: "B", specialtySlugs: ["rheumatology"] },
  { canonicalName: "Lancet Public Health", aliases: ["Lancet Public Health"], issn: ["2468-2667"], tier: "B", specialtySlugs: ["public-health"] },
  { canonicalName: "JAMA Internal Medicine", aliases: ["JAMA Intern Med"], issn: ["2168-6106"], tier: "B", specialtySlugs: ["internal-medicine"] },
  { canonicalName: "JAMA Oncology", aliases: ["JAMA Oncol"], issn: ["2374-2437"], tier: "B", specialtySlugs: ["oncology"] },
  { canonicalName: "JAMA Neurology", aliases: ["JAMA Neurol"], issn: ["2168-6149"], tier: "B", specialtySlugs: ["neurology"] },
  { canonicalName: "JAMA Cardiology", aliases: ["JAMA Cardiol"], issn: ["2380-6583"], tier: "B", specialtySlugs: ["cardiology"] },
  { canonicalName: "JAMA Psychiatry", aliases: ["JAMA Psychiatry"], issn: ["2168-622X"], tier: "B", specialtySlugs: ["psychiatry"] },
  { canonicalName: "JAMA Pediatrics", aliases: ["JAMA Pediatr"], issn: ["2168-6203"], tier: "B", specialtySlugs: ["pediatrics"] },
  { canonicalName: "JAMA Surgery", aliases: ["JAMA Surg"], issn: ["2168-6254"], tier: "B", specialtySlugs: ["surgery"] },
  { canonicalName: "Annals of Internal Medicine", aliases: ["Ann Intern Med"], issn: ["0003-4819"], tier: "B", specialtySlugs: ["internal-medicine"] },
  { canonicalName: "Intensive Care Medicine", aliases: ["Intensive Care Med"], issn: ["0342-4642"], tier: "B", specialtySlugs: ["critical-care"] },
  { canonicalName: "American Journal of Respiratory and Critical Care Medicine", aliases: ["Am J Respir Crit Care Med"], issn: ["1073-449X"], tier: "B", specialtySlugs: ["pulmonology", "critical-care"] },
  { canonicalName: "Gut", aliases: ["Gut"], issn: ["0017-5749"], tier: "B", specialtySlugs: ["gastroenterology"] },
  { canonicalName: "Gastroenterology", aliases: ["Gastroenterology"], issn: ["0016-5085"], tier: "B", specialtySlugs: ["gastroenterology"] },
  { canonicalName: "Journal of Hepatology", aliases: ["J Hepatol"], issn: ["0168-8278"], tier: "B", specialtySlugs: ["hepatology"] },
  { canonicalName: "Kidney International", aliases: ["Kidney Int"], issn: ["0085-2538"], tier: "B", specialtySlugs: ["nephrology"] },
  { canonicalName: "Journal of the American Society of Nephrology", aliases: ["J Am Soc Nephrol"], issn: ["1046-6673"], tier: "B", specialtySlugs: ["nephrology"] },
  { canonicalName: "Diabetes Care", aliases: ["Diabetes Care"], issn: ["0149-5992"], tier: "B", specialtySlugs: ["endocrinology"] },
  { canonicalName: "Blood", aliases: ["Blood"], issn: ["0006-4971"], tier: "B", specialtySlugs: ["hematology"] },
  { canonicalName: "Annals of the Rheumatic Diseases", aliases: ["Ann Rheum Dis"], issn: ["0003-4967"], tier: "B", specialtySlugs: ["rheumatology"] },
  { canonicalName: "Brain", aliases: ["Brain"], issn: ["0006-8950"], tier: "B", specialtySlugs: ["neurology"] },
  { canonicalName: "Neurology", aliases: ["Neurology"], issn: ["0028-3878"], tier: "B", specialtySlugs: ["neurology"] },
  { canonicalName: "Stroke", aliases: ["Stroke"], issn: ["0039-2499"], tier: "B", specialtySlugs: ["neurology", "cardiology"] },
  { canonicalName: "American Journal of Obstetrics and Gynecology", aliases: ["Am J Obstet Gynecol"], issn: ["0002-9378"], tier: "B", specialtySlugs: ["obstetrics", "gynecology"] },
  { canonicalName: "Obstetrics and Gynecology", aliases: ["Obstet Gynecol"], issn: ["0029-7844"], tier: "B", specialtySlugs: ["obstetrics", "gynecology"] },
  { canonicalName: "Pediatrics", aliases: ["Pediatrics"], issn: ["0031-4005"], tier: "B", specialtySlugs: ["pediatrics"] },
  { canonicalName: "Clinical Infectious Diseases", aliases: ["Clin Infect Dis"], issn: ["1058-4838"], tier: "B", specialtySlugs: ["infectious-diseases"] },
  { canonicalName: "American Journal of Transplantation", aliases: ["Am J Transplant"], issn: ["1600-6135"], tier: "B", specialtySlugs: ["transplantation"] },
  { canonicalName: "Annals of Surgery", aliases: ["Ann Surg"], issn: ["0003-4932"], tier: "B", specialtySlugs: ["surgery"] },
  { canonicalName: "British Journal of Ophthalmology", aliases: ["Br J Ophthalmol"], issn: ["0007-1161"], tier: "B", specialtySlugs: ["ophthalmology"] },
  { canonicalName: "Journal of Bone and Joint Surgery", aliases: ["J Bone Joint Surg Am"], issn: ["0021-9355"], tier: "B", specialtySlugs: ["orthopedics"] },

  // --- Tier B: additional coverage (added to widen the journals_only ---
  // --- discovery pool while keeping the same curated-quality bar) ---
  { canonicalName: "Annals of Oncology", aliases: ["Ann Oncol"], tier: "B", specialtySlugs: ["oncology"] },
  { canonicalName: "American Journal of Psychiatry", aliases: ["Am J Psychiatry"], tier: "B", specialtySlugs: ["psychiatry"] },
  { canonicalName: "World Psychiatry", aliases: ["World Psychiatry"], tier: "B", specialtySlugs: ["psychiatry"] },
  { canonicalName: "Journal of Clinical Endocrinology and Metabolism", aliases: ["J Clin Endocrinol Metab"], tier: "B", specialtySlugs: ["endocrinology"] },
  { canonicalName: "American Journal of Gastroenterology", aliases: ["Am J Gastroenterol"], tier: "B", specialtySlugs: ["gastroenterology"] },
  { canonicalName: "American Journal of Kidney Diseases", aliases: ["Am J Kidney Dis"], tier: "B", specialtySlugs: ["nephrology"] },
  { canonicalName: "JAMA Dermatology", aliases: ["JAMA Dermatol"], tier: "B", specialtySlugs: ["dermatology"] },
  { canonicalName: "British Journal of Dermatology", aliases: ["Br J Dermatol"], tier: "B", specialtySlugs: ["dermatology"] },
  { canonicalName: "European Urology", aliases: ["Eur Urol"], tier: "B", specialtySlugs: ["urology"] },
  { canonicalName: "Journal of Urology", aliases: ["J Urol"], tier: "B", specialtySlugs: ["urology"] },
  { canonicalName: "Radiology", aliases: ["Radiology"], tier: "B", specialtySlugs: ["radiology"] },
  { canonicalName: "European Radiology", aliases: ["Eur Radiol"], tier: "B", specialtySlugs: ["radiology"] },
  { canonicalName: "Annals of Emergency Medicine", aliases: ["Ann Emerg Med"], tier: "B", specialtySlugs: ["emergency-medicine"] },
  { canonicalName: "Anesthesiology", aliases: ["Anesthesiology"], tier: "B", specialtySlugs: ["anesthesiology"] },
  { canonicalName: "British Journal of Anaesthesia", aliases: ["Br J Anaesth"], tier: "B", specialtySlugs: ["anesthesiology"] },
  { canonicalName: "JAMA Otolaryngology-Head & Neck Surgery", aliases: ["JAMA Otolaryngol Head Neck Surg"], tier: "B", specialtySlugs: ["otolaryngology"] },
  { canonicalName: "Journal of the American Geriatrics Society", aliases: ["J Am Geriatr Soc"], tier: "B", specialtySlugs: ["geriatrics"] },
  { canonicalName: "Age and Ageing", aliases: ["Age Ageing"], tier: "B", specialtySlugs: ["geriatrics"] },
  { canonicalName: "Annals of Family Medicine", aliases: ["Ann Fam Med"], tier: "B", specialtySlugs: ["family-medicine"] },
  { canonicalName: "American Journal of Preventive Medicine", aliases: ["Am J Prev Med"], tier: "B", specialtySlugs: ["preventive-medicine", "public-health"] },
  { canonicalName: "American Journal of Epidemiology", aliases: ["Am J Epidemiol"], tier: "B", specialtySlugs: ["epidemiology"] },
  { canonicalName: "Journal of Allergy and Clinical Immunology", aliases: ["J Allergy Clin Immunol"], tier: "B", specialtySlugs: ["immunology"] },
  { canonicalName: "Nature Genetics", aliases: ["Nat Genet"], tier: "B", specialtySlugs: ["genetics"] },
  { canonicalName: "American Journal of Human Genetics", aliases: ["Am J Hum Genet"], tier: "B", specialtySlugs: ["genetics"] },
  { canonicalName: "Lancet Digital Health", aliases: ["Lancet Digit Health"], tier: "B", specialtySlugs: ["medical-ai"] },
  { canonicalName: "npj Digital Medicine", aliases: ["NPJ Digit Med"], tier: "B", specialtySlugs: ["medical-ai"] },
  { canonicalName: "Modern Pathology", aliases: ["Mod Pathol"], tier: "B", specialtySlugs: ["pathology"] },
  { canonicalName: "Archives of Disease in Childhood", aliases: ["Arch Dis Child"], tier: "B", specialtySlugs: ["pediatrics"] },
];

export function findJournalConfig(rawJournalName: string): JournalDef | undefined {
  const normalized = rawJournalName.trim().toLowerCase();
  return JOURNALS.find(
    (j) =>
      j.canonicalName.toLowerCase() === normalized ||
      j.aliases.some((a) => a.toLowerCase() === normalized)
  );
}
