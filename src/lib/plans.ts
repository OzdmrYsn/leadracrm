// Planlar: fiyatlar ve sınırlar. İstemci ve sunucu aynı tabloyu kullanır.
//
// Fiyatlar kullanıcı başına aylık, dolar cinsinden ve sente çevrilmiş tutulur. Yıllık ödemede 12 ay yerine 10 ayın
// ücreti alınır (%17 indirim). Deneme Pro'nun bütün özellikleriyle açılır. Kurumsal planın fiyatı yazılmaz.

export type PaidPlan = "base" | "advanced" | "pro";
/** subscriptions.plan: deneme, üç ücretli plan ve görüşmeyle açılan kurumsal plan. */
export type PlanKey = "trial" | PaidPlan | "enterprise";

export type PlanLimits = {
  /** Kullanıcı (koltuk) başına en çok lead; null sınırsız. Çöp kutusundakiler sayılmaz. */
  leadsPerSeat: number | null;
  /** En çok mesajlaşma kanalı (Telegram, WhatsApp, site sohbeti ...); null sınırsız. Formlar ve tablolar sayılmaz. */
  channels: number | null;
  /** Aşama tetikleyicileri (otomasyonlar) çalışır mı. */
  automations: boolean;
};

export const PAID_PLANS: PaidPlan[] = ["base", "advanced", "pro"];

export const PLAN_CURRENCY = "USD";

/** Kullanıcı başına aylık fiyat, sent. */
export const PLAN_PRICES: Record<PaidPlan, number> = { base: 1000, advanced: 1500, pro: 2250 };

/** Yıllık ödemede ücretlendirilen ay sayısı (12 ay kullanım). */
export const YEAR_MONTHS = 10;

export const PLAN_LIMITS: Record<PlanKey, PlanLimits> = {
  trial: { leadsPerSeat: 10_000, channels: null, automations: true },
  base: { leadsPerSeat: 2_500, channels: 3, automations: false },
  advanced: { leadsPerSeat: 5_000, channels: 10, automations: true },
  pro: { leadsPerSeat: 10_000, channels: null, automations: true },
  enterprise: { leadsPerSeat: null, channels: null, automations: true },
};

export const isPaidPlan = (value: unknown): value is PaidPlan => typeof value === "string" && (PAID_PLANS as string[]).includes(value);

/** Yıllık ödemede aylık karşılık, sent (yuvarlanmış). */
export const yearlyMonthly = (plan: PaidPlan): number => Math.round((PLAN_PRICES[plan] * YEAR_MONTHS) / 12);
