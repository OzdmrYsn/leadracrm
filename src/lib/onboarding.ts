// İlk giriş soruları: seçenekler, yanıtların biçimi ve hazır ayarların ne kuracağı (istemci ve sunucu ortak).
import { fold } from "./text";

/** Yalnız ben · 2–5 · 6–15 · 16–50 · 50'den fazla. */
export const TEAM_SIZES = ["solo", "small", "medium", "large", "xlarge"] as const;
export const REASONS = ["collect", "track", "reply", "team", "automate", "report"] as const;
export const SECTORS = ["retail", "real_estate", "education", "health", "tourism", "agency", "manufacturing", "automotive", "other"] as const;
export const ROLES = ["owner", "manager", "sales", "marketing", "other"] as const;
export const CHANNEL_CHOICES = ["whatsapp", "instagram", "messenger", "telegram", "viber", "livechat", "web_form", "google_sheets", "other"] as const;

export type TeamSize = (typeof TEAM_SIZES)[number];
export type Reason = (typeof REASONS)[number];
export type Sector = (typeof SECTORS)[number];
export type Role = (typeof ROLES)[number];
export type ChannelChoice = (typeof CHANNEL_CHOICES)[number];

/** Her soru boş geçilebilir. */
export type OnboardingAnswers = { teamSize: TeamSize | null; reasons: Reason[]; sector: Sector | null; role: Role | null; channels: ChannelChoice[] };

export const EMPTY_ANSWERS: OnboardingAnswers = { teamSize: null, reasons: [], sector: null, role: null, channels: [] };

export const isEmptyAnswers = (answers: OnboardingAnswers) =>
  answers.teamSize === null && answers.sector === null && answers.role === null && answers.reasons.length === 0 && answers.channels.length === 0;

/** ready: sektörün aşamaları ve iki görev tetikleyicisi kurulur · self: pano boş açılır, yönetici kendisi yazar. */
export type StartChoice = "ready" | "self";

/** pending: sorular henüz yanıtlanmadı ya da geçilmedi (yalnız yöneticiye sorulur). */
export type Onboarding = { pending: boolean; answers: OnboardingAnswers | null };

/** Hazır ayarların kurduğu aşama ve tetikleyici sayısı. */
export type OnboardingResult = { stages: number; automations: number };

/**
 * Hazır tetikleyicilerin kurulacağı aşamalar, açık aşamaların adlarından: ilk dönüş görevi ilk aşamaya, teklif takibi
 * adında "teklif" geçen aşamaya (yoksa ilkinden başka bir son aşamaya). Otomasyonlardaki tariflerle aynı kural.
 */
export function readyTriggerStages(openNames: string[]): { first: string | null; offer: string | null } {
  const first = openNames[0] ?? null;
  const offer = openNames.find((name) => fold(name).includes(fold("teklif"))) ?? (openNames.length > 1 ? openNames[openNames.length - 1] : null);
  return { first, offer: offer !== null && offer !== first ? offer : null };
}
