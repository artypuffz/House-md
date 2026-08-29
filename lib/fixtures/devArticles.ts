// DEVELOPMENT / TEST FIXTURE DATA — NOT REAL RESEARCH.
//
// These records are hand-written to exercise the UI and pipeline logic
// (classification, scoring, specialties, archive weeks, retraction
// status, etc.) without depending on live PubMed/Crossref/Europe PMC
// calls. They are loaded only by `npm run seed`, are clearly labeled as
// fixtures, and must never be presented as real published research.
// See scripts/seed-fixtures.ts.

export interface DevArticleFixture {
  pmid: string;
  doi?: string;
  title: string;
  abstract?: string;
  abstractStructured?: { label: string; text: string }[];
  journal: string;
  language?: string;
  authors: { fullName: string }[];
  publicationTypes: string[];
  meshTerms: string[];
  daysAgo: number; // canonical publication date = today - daysAgo
  isRetracted?: boolean;
}

export const DEV_ARTICLE_FIXTURES: DevArticleFixture[] = [
  {
    pmid: "90000001",
    doi: "10.1056/fixture.hf-outcomes",
    title: "[DEV FIXTURE] Semaglutide-Analog X and Cardiovascular Outcomes in Heart Failure: A Phase III Randomized Trial",
    journal: "New England Journal of Medicine",
    authors: [{ fullName: "A. Demir" }, { fullName: "B. Yilmaz" }, { fullName: "C. Sahin" }],
    publicationTypes: ["Randomized Controlled Trial", "Clinical Trial, Phase III", "Multicenter Study"],
    meshTerms: ["Heart Failure", "Cardiovascular Diseases", "Randomized Controlled Trial"],
    daysAgo: 2,
    abstractStructured: [
      { label: "BACKGROUND", text: "Heart failure with preserved ejection fraction remains associated with substantial morbidity and mortality despite guideline-directed therapy." },
      { label: "METHODS", text: "In this multicenter, double-blind, placebo-controlled, phase III trial, we randomized 5,200 patients with heart failure to receive Drug X or placebo, with a median follow-up of 24 months." },
      { label: "RESULTS", text: "The primary composite outcome of cardiovascular death or heart failure hospitalization occurred in 14.9% of the Drug X group versus 19.8% of the placebo group (hazard ratio, 0.74; 95% CI, 0.66-0.83; p<0.001)." },
      { label: "CONCLUSIONS", text: "Among patients with heart failure, treatment with Drug X significantly reduced the composite risk of cardiovascular death or hospitalization compared with placebo." },
      { label: "LIMITATIONS", text: "Enrollment was concentrated in North America and Western Europe, which may limit generalizability to other populations." },
      { label: "FUNDING", text: "This trial was funded by Novartis." },
    ],
  },
  {
    pmid: "90000002",
    doi: "10.1016/fixture.lancet-onc-meta",
    title: "[DEV FIXTURE] Immune Checkpoint Inhibitors versus Chemotherapy in Advanced Solid Tumors: A Systematic Review and Meta-Analysis",
    journal: "Lancet Oncology",
    authors: [{ fullName: "D. Kaya" }, { fullName: "E. Aydin" }],
    publicationTypes: ["Meta-Analysis", "Systematic Review"],
    meshTerms: ["Neoplasms", "Immunotherapy", "Antineoplastic Agents"],
    daysAgo: 4,
    abstractStructured: [
      { label: "BACKGROUND", text: "Immune checkpoint inhibitors have transformed treatment across multiple tumor types, but comparative efficacy across trials has not been systematically pooled." },
      { label: "METHODS", text: "We performed a systematic review and meta-analysis of 42 randomized trials comprising 28,600 patients comparing checkpoint inhibitors with standard chemotherapy." },
      { label: "RESULTS", text: "Checkpoint inhibitor therapy was associated with improved overall survival (hazard ratio, 0.79; 95% CI, 0.74-0.85) compared with chemotherapy across tumor types." },
      { label: "CONCLUSIONS", text: "Checkpoint inhibitors are associated with a consistent overall survival benefit compared with chemotherapy across advanced solid tumors." },
    ],
  },
  {
    pmid: "90000003",
    doi: "10.1001/fixture.jama-af-guideline",
    title: "[DEV FIXTURE] 2026 Clinical Practice Guideline for the Management of Atrial Fibrillation",
    journal: "JAMA",
    authors: [{ fullName: "F. Öztürk" }, { fullName: "American Heart Rhythm Task Force" }],
    publicationTypes: ["Practice Guideline"],
    meshTerms: ["Atrial Fibrillation", "Cardiovascular Diseases"],
    daysAgo: 1,
  },
  {
    pmid: "90000004",
    doi: "10.1136/fixture.bmj-sepsis-sr",
    title: "[DEV FIXTURE] Early Goal-Directed Fluid Therapy in Sepsis: A Systematic Review",
    journal: "BMJ",
    authors: [{ fullName: "G. Arslan" }],
    publicationTypes: ["Systematic Review"],
    meshTerms: ["Sepsis", "Critical Care", "Fluid Therapy"],
    daysAgo: 6,
    abstractStructured: [
      { label: "OBJECTIVE", text: "To systematically review evidence on early goal-directed fluid therapy compared with usual care in adults with sepsis." },
      { label: "METHODS", text: "We searched five databases and included 18 randomized trials totaling 6,300 patients with sepsis or septic shock." },
      { label: "RESULTS", text: "Early goal-directed therapy showed no significant mortality benefit compared with usual care (relative risk, 0.98; 95% CI, 0.89-1.08; p=0.65)." },
      { label: "CONCLUSIONS", text: "Current evidence does not support routine early goal-directed fluid protocols over usual individualized care in sepsis." },
    ],
  },
  {
    pmid: "90000005",
    doi: "10.1161/fixture.circ-lipid-phase2",
    title: "[DEV FIXTURE] A Novel Lipoprotein(a)-Lowering Agent in Patients with Elevated Lp(a): A Phase II Randomized Trial",
    journal: "Circulation",
    authors: [{ fullName: "H. Koç" }, { fullName: "I. Şen" }],
    publicationTypes: ["Randomized Controlled Trial", "Clinical Trial, Phase II"],
    meshTerms: ["Cardiovascular Diseases", "Lipoproteins"],
    daysAgo: 3,
    abstractStructured: [
      { label: "BACKGROUND", text: "Elevated lipoprotein(a) is an independent, genetically determined risk factor for cardiovascular disease with no approved targeted therapy." },
      { label: "PRIMARY OUTCOME", text: "Percent change in the Lp(a) biomarker level from baseline at week 24." },
      { label: "METHODS", text: "This phase II, double-blind, placebo-controlled trial randomized 320 patients with elevated Lp(a) to receive the study drug or placebo for 24 weeks." },
      { label: "RESULTS", text: "The study drug reduced Lp(a) levels by a mean of 68% compared with 4% in the placebo group (p<0.001)." },
      { label: "CONCLUSIONS", text: "This agent produced substantial reductions in Lp(a); cardiovascular outcome trials are needed to establish clinical benefit." },
    ],
  },
  {
    pmid: "90000006",
    doi: "10.1182/fixture.blood-cll-retro",
    title: "[DEV FIXTURE] Real-World Outcomes of Bruton Tyrosine Kinase Inhibitors in Chronic Lymphocytic Leukemia: A Retrospective Cohort Study",
    journal: "Blood",
    authors: [{ fullName: "J. Yildiz" }],
    publicationTypes: ["Observational Study"],
    meshTerms: ["Leukemia, Lymphocytic, Chronic, B-Cell", "Hematologic Diseases"],
    daysAgo: 5,
    abstractStructured: [
      { label: "BACKGROUND", text: "BTK inhibitors have become standard therapy for chronic lymphocytic leukemia, but real-world outcome data remain limited." },
      { label: "METHODS", text: "We retrospectively analyzed outcomes for 850 patients with CLL treated with BTK inhibitors across 12 centers." },
      { label: "RESULTS", text: "Median progression-free survival was 42 months, consistent with prior clinical trial data." },
      { label: "CONCLUSIONS", text: "Real-world outcomes with BTK inhibitors in CLL are broadly consistent with pivotal trial results." },
    ],
  },
  {
    pmid: "90000007",
    doi: "10.1210/fixture.diabetescare-sglt2",
    title: "[DEV FIXTURE] SGLT2 Inhibition and Renal Outcomes in Type 2 Diabetes with Chronic Kidney Disease: A Randomized Controlled Trial",
    journal: "Diabetes Care",
    authors: [{ fullName: "K. Doğan" }, { fullName: "L. Şahin" }],
    publicationTypes: ["Randomized Controlled Trial", "Multicenter Study"],
    meshTerms: ["Diabetes Mellitus, Type 2", "Renal Insufficiency, Chronic", "Endocrine System Diseases"],
    daysAgo: 8,
    abstractStructured: [
      { label: "BACKGROUND", text: "Patients with type 2 diabetes and chronic kidney disease are at high risk for renal and cardiovascular events." },
      { label: "METHODS", text: "We randomized 3,100 patients with type 2 diabetes and CKD to an SGLT2 inhibitor or placebo, with a primary composite renal outcome." },
      { label: "RESULTS", text: "The composite renal outcome occurred in 11.2% of the SGLT2 inhibitor group versus 16.7% of the placebo group (hazard ratio, 0.66; 95% CI, 0.58-0.75; p<0.001)." },
      { label: "CONCLUSIONS", text: "SGLT2 inhibition significantly reduced the risk of the composite renal outcome in patients with type 2 diabetes and CKD." },
    ],
  },
  {
    pmid: "90000008",
    doi: "10.1136/fixture.gut-ibd-cohort",
    title: "[DEV FIXTURE] Long-Term Colorectal Cancer Risk in Inflammatory Bowel Disease: A Prospective Cohort Study",
    journal: "Gut",
    authors: [{ fullName: "M. Kurt" }],
    publicationTypes: ["Observational Study"],
    meshTerms: ["Inflammatory Bowel Diseases", "Colonic Neoplasms", "Gastrointestinal Diseases"],
    daysAgo: 9,
    abstractStructured: [
      { label: "BACKGROUND", text: "Chronic inflammation in inflammatory bowel disease is a recognized risk factor for colorectal cancer, but contemporary risk estimates under current surveillance protocols are limited." },
      { label: "METHODS", text: "We prospectively followed 12,400 patients with inflammatory bowel disease for a median of 11 years." },
      { label: "RESULTS", text: "The cumulative incidence of colorectal cancer at 20 years was 4.1%, higher among patients with extensive colitis." },
      { label: "CONCLUSIONS", text: "Contemporary colorectal cancer risk in IBD remains elevated, supporting continued risk-stratified surveillance." },
    ],
  },
  {
    pmid: "90000009",
    doi: "10.1038/fixture.natmed-ai-diagnostic",
    title: "[DEV FIXTURE] A Deep Learning Model for Early Detection of Diabetic Retinopathy from Fundus Photographs",
    journal: "Nature Medicine",
    authors: [{ fullName: "N. Er" }, { fullName: "O. Tekin" }],
    publicationTypes: ["Observational Study"],
    meshTerms: ["Artificial Intelligence", "Machine Learning", "Eye Diseases"],
    daysAgo: 7,
    abstractStructured: [
      { label: "BACKGROUND", text: "Diabetic retinopathy screening is limited by specialist availability in many health systems." },
      { label: "METHODS", text: "We trained and externally validated a deep learning model on 89,000 fundus photographs from four countries for detection of referable diabetic retinopathy." },
      { label: "RESULTS", text: "The model achieved a sensitivity of 94.2% and specificity of 91.6% for referable diabetic retinopathy on external validation." },
      { label: "CONCLUSIONS", text: "This deep learning model performed comparably to specialist graders and could support scalable retinopathy screening." },
    ],
  },
  {
    pmid: "90000010",
    doi: "10.1542/fixture.peds-rsv",
    title: "[DEV FIXTURE] Nirsevimab for Prevention of RSV-Associated Hospitalization in Infants: A Randomized Trial",
    journal: "Pediatrics",
    authors: [{ fullName: "P. Ak" }],
    publicationTypes: ["Randomized Controlled Trial", "Multicenter Study"],
    meshTerms: ["Infant", "Pediatrics"],
    daysAgo: 3,
    abstractStructured: [
      { label: "BACKGROUND", text: "Respiratory syncytial virus is a leading cause of infant hospitalization worldwide." },
      { label: "METHODS", text: "We randomized 2,900 healthy infants to receive a single dose of nirsevimab or placebo before their first RSV season." },
      { label: "RESULTS", text: "RSV-associated hospitalization occurred in 0.6% of the nirsevimab group versus 2.8% of the placebo group (relative risk reduction, 79%; 95% CI, 65-87). The trial was stopped early for efficacy after a planned interim analysis." },
      { label: "CONCLUSIONS", text: "A single dose of nirsevimab substantially reduced RSV-associated hospitalization in healthy infants." },
    ],
  },
  {
    pmid: "90000011",
    title: "[DEV FIXTURE] A Rare Presentation of Cutaneous Sarcoidosis Mimicking Melanoma: A Case Report",
    journal: "Journal of the American Academy of Dermatology",
    authors: [{ fullName: "R. Bulut" }],
    publicationTypes: ["Case Reports"],
    meshTerms: ["Skin Diseases"],
    daysAgo: 5,
    abstractStructured: [
      { label: "BACKGROUND", text: "Cutaneous sarcoidosis can rarely mimic melanoma clinically and dermoscopically." },
      { label: "CASE", text: "We describe a 54-year-old woman presenting with a pigmented lesion later confirmed as sarcoidosis on biopsy." },
      { label: "CONCLUSIONS", text: "Clinicians should maintain a broad differential for atypical pigmented lesions." },
    ],
  },
  {
    pmid: "90000012",
    title: "[DEV FIXTURE] Editorial: Rethinking Risk Communication in Shared Decision-Making",
    journal: "Annals of Internal Medicine",
    authors: [{ fullName: "S. Polat" }],
    publicationTypes: ["Editorial"],
    meshTerms: [],
    daysAgo: 4,
  },
  {
    pmid: "90000013",
    doi: "10.1053/fixture.kidney-diagnostic",
    title: "[DEV FIXTURE] Diagnostic Accuracy of a Novel Urinary Biomarker Panel for Early Acute Kidney Injury",
    journal: "Kidney International",
    authors: [{ fullName: "T. Güneş" }],
    publicationTypes: ["Observational Study"],
    meshTerms: ["Kidney Diseases", "Nephrology"],
    daysAgo: 10,
    abstractStructured: [
      { label: "BACKGROUND", text: "Early biomarkers of acute kidney injury could enable earlier intervention than serum creatinine alone." },
      { label: "METHODS", text: "We evaluated diagnostic accuracy of a urinary biomarker panel against sensitivity and specificity for AKI in 640 critically ill patients." },
      { label: "RESULTS", text: "The panel had a sensitivity of 82% and specificity of 77% for AKI within 12 hours of ICU admission." },
      { label: "CONCLUSIONS", text: "This biomarker panel showed moderate diagnostic accuracy for early AKI detection; prospective validation is warranted." },
    ],
  },
  {
    pmid: "90000014",
    doi: "10.1001/fixture.jamapsych-depression-rct",
    title: "[DEV FIXTURE] Digital Cognitive Behavioral Therapy versus Usual Care for Moderate Depression: A Randomized Trial",
    journal: "JAMA Psychiatry",
    authors: [{ fullName: "U. Aksoy" }],
    publicationTypes: ["Randomized Controlled Trial"],
    meshTerms: ["Depressive Disorder", "Mental Disorders"],
    daysAgo: 6,
    abstractStructured: [
      { label: "BACKGROUND", text: "Access to cognitive behavioral therapy remains limited; digital delivery could expand access." },
      { label: "METHODS", text: "We randomized 640 adults with moderate depression to digital CBT or usual care, assessed at 12 weeks." },
      { label: "RESULTS", text: "Depression remission occurred in 38% of the digital CBT group versus 24% of usual care (p=0.002)." },
      { label: "CONCLUSIONS", text: "Digital CBT significantly improved remission rates compared with usual care for moderate depression." },
    ],
  },
  {
    pmid: "90000015",
    doi: "10.1016/fixture.lancet-retracted-example",
    title: "[DEV FIXTURE] Withdrawn: Association Between Supplement Y and Reduced All-Cause Mortality",
    journal: "The Lancet",
    authors: [{ fullName: "V. Çelik" }],
    publicationTypes: ["Randomized Controlled Trial"],
    meshTerms: ["Dietary Supplements"],
    daysAgo: 12,
    isRetracted: true,
    abstractStructured: [
      { label: "BACKGROUND", text: "Observational data suggested a possible mortality benefit associated with Supplement Y." },
      { label: "METHODS", text: "We randomized 1,200 adults to Supplement Y or placebo." },
      { label: "RESULTS", text: "All-cause mortality was lower in the Supplement Y group (hazard ratio, 0.60; 95% CI, 0.45-0.80)." },
      { label: "CONCLUSIONS", text: "This is fixture data used to exercise the RETRACTED status badge in the UI — not a real finding." },
    ],
  },
  {
    pmid: "90000016",
    doi: "10.1093/fixture.epi-vaccine-publichealth",
    title: "[DEV FIXTURE] Population-Level Impact of Updated Pneumococcal Vaccination Schedule: A Public Health Surveillance Study",
    journal: "Lancet Public Health",
    authors: [{ fullName: "W. Yavuz" }],
    publicationTypes: ["Observational Study"],
    meshTerms: ["Public Health", "Epidemiology"],
    daysAgo: 11,
    abstractStructured: [
      { label: "BACKGROUND", text: "An updated pneumococcal vaccination schedule was introduced nationally two years ago." },
      { label: "METHODS", text: "We analyzed national surveillance data covering a population of 8.2 million before and after the schedule change." },
      { label: "RESULTS", text: "Invasive pneumococcal disease incidence declined by 34% following the schedule update (p<0.001)." },
      { label: "CONCLUSIONS", text: "The updated vaccination schedule was associated with a substantial population-level reduction in invasive pneumococcal disease." },
    ],
  },
];
