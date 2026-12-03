import { fill } from "@/i18n";
import type { Messages } from "@/i18n/tr";
import type { Conversation } from "@/lib/types";
import { replyWindowClosed } from "@/lib/whatsapp-window";

/** Yazma kutusunun 24 saat uyarısı: pencere kapalıysa kanala göre metin, değilse undefined. */
export function windowNotice(conversation: Pick<Conversation, "channel" | "lastInboundAt"> | null | undefined, now: number, t: Messages): string | undefined {
  if (!conversation || !replyWindowClosed(conversation, now)) return undefined;
  return conversation.channel.kind === "whatsapp" ? t.channels.whatsapp.window : fill(t.channels.window, { channel: t.chat.channel[conversation.channel.kind] });
}
