import type { Conversation } from "./types";

/**
 * Meta kanalları (WhatsApp, Messenger, Instagram) müşterinin son mesajından 24 saat sonra serbest mesaja izin vermez
 * (WhatsApp'ta yalnız onaylı şablon gider).
 */
const WINDOW_MS = 24 * 60 * 60 * 1000;
const WINDOW_KINDS = new Set(["whatsapp", "facebook", "instagram"]);

type Subject = Pick<Conversation, "channel" | "lastInboundAt"> | null | undefined;

/** Konuşma 24 saat kuralı olan bir kanaldaysa ve müşterinin son mesajının üstünden 24 saat geçtiyse true. */
export function replyWindowClosed(conversation: Subject, now: number): boolean {
  if (!conversation || !WINDOW_KINDS.has(conversation.channel.kind)) return false;
  if (!conversation.lastInboundAt) return true;
  return now - new Date(conversation.lastInboundAt).getTime() > WINDOW_MS;
}

/** Yalnız WhatsApp için (WhatsApp'ın uyarısı onaylı şablondan söz eder). */
export function whatsappWindowClosed(conversation: Subject, now: number): boolean {
  return conversation?.channel.kind === "whatsapp" && replyWindowClosed(conversation, now);
}
