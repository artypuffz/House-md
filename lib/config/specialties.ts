// Specialty taxonomy for the personal medical evidence curator.
//
// Each specialty carries a list of MeSH terms / MeSH tree roots and simple
// keyword fallbacks used to tag articles. An article can (and usually will)
// match multiple specialties — matching is many-to-many by design (see
// lib/classification.ts).

export interface SpecialtyDef {
  slug: string;
  name: string; // Turkish display name
  nameEn: string;
  meshTerms: string[]; // MeSH descriptor names (case-insensitive substring match)
  keywords: string[]; // fallback keyword match against title/abstract
}

export const SPECIALTIES: SpecialtyDef[] = [
  { slug: "internal-medicine", name: "Dahiliye", nameEn: "Internal Medicine", meshTerms: ["Internal Medicine"], keywords: ["internal medicine"] },
  { slug: "cardiology", name: "Kardiyoloji", nameEn: "Cardiology", meshTerms: ["Cardiology", "Heart Diseases", "Cardiovascular Diseases", "Myocardial Infarction", "Heart Failure", "Arrhythmias, Cardiac", "Atrial Fibrillation"], keywords: ["cardiac", "cardiovascular", "myocardial", "coronary", "heart failure", "arrhythmia"] },
  { slug: "oncology", name: "Onkoloji", nameEn: "Oncology", meshTerms: ["Neoplasms", "Medical Oncology", "Antineoplastic Agents"], keywords: ["cancer", "tumor", "oncology", "carcinoma", "malignan", "chemotherapy"] },
  { slug: "hematology", name: "Hematoloji", nameEn: "Hematology", meshTerms: ["Hematology", "Hematologic Diseases", "Anemia", "Leukemia", "Lymphoma"], keywords: ["hematolog", "leukemia", "lymphoma", "anemia", "coagulation"] },
  { slug: "neurology", name: "Nöroloji", nameEn: "Neurology", meshTerms: ["Nervous System Diseases", "Neurology", "Stroke", "Epilepsy", "Multiple Sclerosis", "Parkinson Disease"], keywords: ["stroke", "epilepsy", "neurolog", "parkinson", "multiple sclerosis", "dementia", "alzheimer"] },
  { slug: "neurosurgery", name: "Beyin Cerrahisi", nameEn: "Neurosurgery", meshTerms: ["Neurosurgery", "Neurosurgical Procedures"], keywords: ["neurosurg", "craniotomy"] },
  { slug: "psychiatry", name: "Psikiyatri", nameEn: "Psychiatry", meshTerms: ["Psychiatry", "Mental Disorders", "Depressive Disorder", "Schizophrenia", "Anxiety Disorders"], keywords: ["psychiatr", "depression", "schizophrenia", "anxiety disorder", "mental health"] },
  { slug: "infectious-diseases", name: "Enfeksiyon Hastalıkları", nameEn: "Infectious Diseases", meshTerms: ["Communicable Diseases", "Infection", "Anti-Bacterial Agents", "Sepsis"], keywords: ["infection", "sepsis", "antibiotic", "antimicrobial", "bacteremia", "pathogen"] },
  { slug: "pulmonology", name: "Göğüs Hastalıkları", nameEn: "Pulmonology", meshTerms: ["Lung Diseases", "Pulmonary Disease, Chronic Obstructive", "Asthma", "Respiratory Tract Diseases"], keywords: ["pulmonary", "copd", "asthma", "respiratory", "lung disease"] },
  { slug: "critical-care", name: "Yoğun Bakım", nameEn: "Critical Care", meshTerms: ["Critical Care", "Intensive Care Units", "Respiration, Artificial", "Shock, Septic"], keywords: ["intensive care", "icu", "critical care", "mechanical ventilation"] },
  { slug: "gastroenterology", name: "Gastroenteroloji", nameEn: "Gastroenterology", meshTerms: ["Gastroenterology", "Gastrointestinal Diseases", "Inflammatory Bowel Diseases", "Colonic Neoplasms"], keywords: ["gastrointestinal", "colonoscopy", "inflammatory bowel", "crohn", "colitis"] },
  { slug: "hepatology", name: "Hepatoloji", nameEn: "Hepatology", meshTerms: ["Liver Diseases", "Hepatitis", "Liver Cirrhosis", "Fatty Liver"], keywords: ["hepatic", "liver disease", "cirrhosis", "hepatitis"] },
  { slug: "nephrology", name: "Nefroloji", nameEn: "Nephrology", meshTerms: ["Kidney Diseases", "Renal Insufficiency, Chronic", "Kidney Failure, Chronic", "Nephrology"], keywords: ["renal", "kidney disease", "dialysis", "nephrology"] },
  { slug: "endocrinology", name: "Endokrinoloji", nameEn: "Endocrinology", meshTerms: ["Endocrine System Diseases", "Diabetes Mellitus", "Thyroid Diseases", "Obesity"], keywords: ["diabetes", "thyroid", "endocrin", "obesity", "insulin"] },
  { slug: "rheumatology", name: "Romatoloji", nameEn: "Rheumatology", meshTerms: ["Rheumatology", "Arthritis, Rheumatoid", "Lupus Erythematosus, Systemic", "Osteoarthritis"], keywords: ["rheumatoid", "arthritis", "lupus", "rheumatolog"] },
  { slug: "immunology", name: "İmmünoloji", nameEn: "Immunology", meshTerms: ["Allergy and Immunology", "Autoimmune Diseases", "Immunotherapy"], keywords: ["immunolog", "autoimmune", "immunotherapy", "allergy"] },
  { slug: "dermatology", name: "Dermatoloji", nameEn: "Dermatology", meshTerms: ["Dermatology", "Skin Diseases", "Psoriasis", "Melanoma"], keywords: ["dermatolog", "skin disease", "psoriasis", "melanoma"] },
  { slug: "pediatrics", name: "Çocuk Sağlığı", nameEn: "Pediatrics", meshTerms: ["Pediatrics", "Child", "Infant"], keywords: ["pediatric", "children", "childhood", "infant"] },
  { slug: "neonatology", name: "Neonatoloji", nameEn: "Neonatology", meshTerms: ["Neonatology", "Infant, Newborn", "Infant, Premature"], keywords: ["neonat", "newborn", "preterm infant"] },
  { slug: "obstetrics", name: "Kadın Doğum (Obstetri)", nameEn: "Obstetrics", meshTerms: ["Obstetrics", "Pregnancy", "Pregnancy Complications", "Cesarean Section"], keywords: ["pregnan", "obstetric", "cesarean", "prenatal"] },
  { slug: "gynecology", name: "Jinekoloji", nameEn: "Gynecology", meshTerms: ["Gynecology", "Genital Diseases, Female", "Uterine Neoplasms"], keywords: ["gynecolog", "endometri", "ovarian"] },
  { slug: "surgery", name: "Genel Cerrahi", nameEn: "Surgery", meshTerms: ["General Surgery", "Surgical Procedures, Operative"], keywords: ["surgical procedure", "surgery", "postoperative"] },
  { slug: "orthopedics", name: "Ortopedi", nameEn: "Orthopedics", meshTerms: ["Orthopedics", "Fractures, Bone", "Arthroplasty, Replacement"], keywords: ["orthopedic", "fracture", "arthroplasty", "joint replacement"] },
  { slug: "emergency-medicine", name: "Acil Tıp", nameEn: "Emergency Medicine", meshTerms: ["Emergency Medicine", "Emergency Service, Hospital"], keywords: ["emergency department", "emergency medicine", "trauma"] },
  { slug: "anesthesiology", name: "Anesteziyoloji", nameEn: "Anesthesiology", meshTerms: ["Anesthesiology", "Anesthesia"], keywords: ["anesthesia", "anesthetic", "perioperative"] },
  { slug: "radiology", name: "Radyoloji", nameEn: "Radiology", meshTerms: ["Radiology", "Diagnostic Imaging", "Tomography, X-Ray Computed", "Magnetic Resonance Imaging"], keywords: ["radiolog", "imaging", "mri", "ct scan"] },
  { slug: "nuclear-medicine", name: "Nükleer Tıp", nameEn: "Nuclear Medicine", meshTerms: ["Nuclear Medicine", "Positron-Emission Tomography", "Radionuclide Imaging"], keywords: ["nuclear medicine", "pet scan", "radionuclide"] },
  { slug: "pathology", name: "Patoloji", nameEn: "Pathology", meshTerms: ["Pathology", "Biomarkers, Tumor"], keywords: ["histopatholog", "biomarker", "pathologic"] },
  { slug: "ophthalmology", name: "Göz Hastalıkları", nameEn: "Ophthalmology", meshTerms: ["Ophthalmology", "Eye Diseases", "Macular Degeneration", "Glaucoma"], keywords: ["ophthalmolog", "retina", "glaucoma", "macular degeneration"] },
  { slug: "otolaryngology", name: "KBB", nameEn: "Otolaryngology", meshTerms: ["Otolaryngology", "Ear Diseases", "Hearing Loss"], keywords: ["otolaryngolog", "hearing loss", "sinusitis"] },
  { slug: "urology", name: "Üroloji", nameEn: "Urology", meshTerms: ["Urology", "Prostatic Neoplasms", "Urologic Diseases"], keywords: ["urolog", "prostate", "bladder"] },
  { slug: "geriatrics", name: "Geriatri", nameEn: "Geriatrics", meshTerms: ["Geriatrics", "Aged", "Frailty"], keywords: ["geriatric", "elderly", "frailty"] },
  { slug: "family-medicine", name: "Aile Hekimliği", nameEn: "Family Medicine / Primary Care", meshTerms: ["Family Practice", "Primary Health Care"], keywords: ["primary care", "family medicine", "family practice"] },
  { slug: "preventive-medicine", name: "Koruyucu Hekimlik", nameEn: "Preventive Medicine", meshTerms: ["Preventive Medicine", "Primary Prevention", "Mass Screening"], keywords: ["preventive medicine", "screening program", "prophylaxis"] },
  { slug: "public-health", name: "Halk Sağlığı", nameEn: "Public Health", meshTerms: ["Public Health", "Health Policy"], keywords: ["public health", "health policy"] },
  { slug: "epidemiology", name: "Epidemiyoloji", nameEn: "Epidemiology", meshTerms: ["Epidemiology", "Incidence", "Prevalence"], keywords: ["epidemiolog", "incidence", "prevalence", "population-based"] },
  { slug: "genetics", name: "Genetik", nameEn: "Genetics / Genomics", meshTerms: ["Genetics", "Genomics", "Genetic Predisposition to Disease", "Mutation"], keywords: ["genetic", "genomic", "mutation", "gene variant"] },
  { slug: "transplantation", name: "Transplantasyon", nameEn: "Transplantation", meshTerms: ["Transplantation", "Organ Transplantation", "Graft Rejection"], keywords: ["transplant", "graft rejection", "donor organ"] },
  { slug: "clinical-pharmacology", name: "Klinik Farmakoloji", nameEn: "Clinical Pharmacology", meshTerms: ["Pharmacology, Clinical", "Drug-Related Side Effects and Adverse Reactions"], keywords: ["pharmacokinetic", "pharmacodynamic", "adverse drug"] },
  { slug: "medical-ai", name: "Tıpta Yapay Zeka / Dijital Sağlık", nameEn: "Medical AI / Digital Health", meshTerms: ["Artificial Intelligence", "Machine Learning", "Telemedicine", "Deep Learning"], keywords: ["artificial intelligence", "machine learning", "deep learning", "digital health", "telemedicine"] },
  { slug: "translational-medicine", name: "Translasyonel Tıp", nameEn: "Translational Medicine", meshTerms: ["Translational Medical Research", "Translational Research, Biomedical"], keywords: ["translational research", "translational medicine"] },
];

export const SPECIALTY_BY_SLUG = new Map(SPECIALTIES.map((s) => [s.slug, s]));
