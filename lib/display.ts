// Central place for user-facing Turkish labels / display metadata so the
// UI components stay simple and consistent.

export const ARTICLE_TYPE_LABELS: Record<string, string> = {
  RCT: "RKÇ",
  RCT_PHASE_1: "Faz I RKÇ",
  RCT_PHASE_2: "Faz II RKÇ",
  RCT_PHASE_3: "Faz III RKÇ",
  SYSTEMATIC_REVIEW: "Sistematik Derleme",
  META_ANALYSIS: "Meta-Analiz",
  GUIDELINE: "Klinik Kılavuz",
  CONSENSUS_STATEMENT: "Konsensüs Bildirgesi",
  PROSPECTIVE_COHORT: "Prospektif Kohort",
  RETROSPECTIVE_COHORT: "Retrospektif Kohort",
  CASE_CONTROL: "Vaka-Kontrol",
  CROSS_SECTIONAL: "Kesitsel Çalışma",
  DIAGNOSTIC_STUDY: "Tanısal Çalışma",
  PROGNOSTIC_STUDY: "Prognostik Çalışma",
  COMPARATIVE_EFFECTIVENESS: "Karşılaştırmalı Etkinlik",
  PUBLIC_HEALTH: "Halk Sağlığı",
  TRANSLATIONAL: "Translasyonel Araştırma",
  BASIC_SCIENCE: "Temel Bilim",
  REVIEW: "Derleme",
  EDITORIAL: "Editöryal",
  COMMENT: "Yorum/Mektup",
  CASE_REPORT: "Vaka Sunumu",
  CORRECTION: "Düzeltme",
  OTHER: "Diğer",
};

export const IMPORTANCE_LABEL_META: Record<
  string,
  { text: string; badgeClass: string; description: string }
> = {
  MUST_READ: {
    text: "MUTLAKA OKU",
    badgeClass: "bg-red-600 text-white dark:bg-red-500",
    description: "Pratiği değiştirebilecek veya alışılmadık derecede önemli kanıt.",
  },
  IMPORTANT: {
    text: "ÖNEMLİ",
    badgeClass: "bg-amber-600 text-white dark:bg-amber-500",
    description: "Klinik/bilimsel açıdan güçlü, bilinmeye değer kanıt.",
  },
  WORTH_KNOWING: {
    text: "BİLİNMEYE DEĞER",
    badgeClass: "bg-sky-600 text-white dark:bg-sky-500",
    description: "İlgili ama pratiği hemen değiştirmesi beklenmeyen faydalı kanıt.",
  },
  LOW_PRIORITY: {
    text: "DÜŞÜK ÖNCELİK",
    badgeClass: "bg-neutral-400 text-white dark:bg-neutral-600",
    description: "Varsayılan haftalık akışta gösterilmez.",
  },
};

export const PRACTICE_IMPACT_LABELS: Record<string, { text: string; className: string }> = {
  YES: { text: "EVET", className: "text-emerald-700 dark:text-emerald-400" },
  POSSIBLY: { text: "MUHTEMELEN", className: "text-amber-700 dark:text-amber-400" },
  NOT_YET: { text: "HENÜZ DEĞİL", className: "text-neutral-600 dark:text-neutral-400" },
  UNCLEAR: { text: "BELİRSİZ", className: "text-neutral-500 dark:text-neutral-500" },
};

export const SOURCE_TYPE_LABELS: Record<string, string> = {
  ABSTRACT: "Özet kaynağı: Abstract",
  OPEN_ACCESS_FULL_TEXT: "Özet kaynağı: Açık erişim tam metin",
  METADATA_ONLY: "Özet kaynağı: Yalnızca üst veri (abstract mevcut değil)",
  OTHER_VERIFIED_SOURCE: "Özet kaynağı: Doğrulanmış diğer kaynak",
};

export const STATUS_LABELS: Record<string, { text: string; className: string } | undefined> = {
  RETRACTED: { text: "GERİ ÇEKİLDİ (RETRACTED)", className: "bg-red-700 text-white" },
  EXPRESSION_OF_CONCERN: { text: "ENDİŞE BİLDİRİMİ", className: "bg-amber-700 text-white" },
  CORRECTION_PUBLISHED: { text: "DÜZELTME YAYIMLANDI", className: "bg-amber-600 text-white" },
  CORRECTED: { text: "DÜZELTİLDİ", className: "bg-amber-600 text-white" },
};

export function formatDateTr(d: Date): string {
  return new Date(d).toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric" });
}

// --- EBM appraisal display metadata ---------------------------------------

export const OUTCOME_TYPE_LABELS: Record<string, { text: string; className: string; description: string } | undefined> = {
  HARD_CLINICAL: {
    text: "Sert Klinik Sonlanım",
    className: "text-emerald-700 dark:text-emerald-400 border-emerald-600/30",
    description: "Birincil sonlanım noktası hasta için doğrudan önemli (ölüm, hastane yatışı vb.).",
  },
  SURROGATE: {
    text: "Surrogate Sonlanım",
    className: "text-amber-700 dark:text-amber-400 border-amber-600/30",
    description: "Birincil sonlanım noktası bir surrogate/biyobelirteç ölçümü — dikkatli yorumlayın.",
  },
  // UNCLEAR intentionally has no badge — nothing meaningful to show.
};

export const FUNDING_CLASSIFICATION_LABELS: Record<string, { text: string; className: string } | undefined> = {
  INDUSTRY: { text: "Endüstri Finansmanlı", className: "text-amber-700 dark:text-amber-400" },
  PUBLIC_NONPROFIT: { text: "Kamu / Kâr Amacı Gütmeyen Finansman", className: "text-emerald-700 dark:text-emerald-400" },
  MIXED: { text: "Karma Finansman (Endüstri + Kamu)", className: "text-amber-700 dark:text-amber-400" },
  // UNKNOWN intentionally has no badge.
};

export const EARLY_STOPPING_REASON_LABELS: Record<string, string> = {
  EFFICACY: "fayda nedeniyle erken durduruldu — etki büyüklüğü abartılmış olabilir",
  FUTILITY: "etkisizlik nedeniyle erken durduruldu",
  SAFETY: "güvenlik endişesi nedeniyle erken durduruldu",
  UNSPECIFIED: "erken durduruldu (neden belirtilmemiş)",
};
