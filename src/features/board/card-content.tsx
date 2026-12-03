import { CalendarPlus, Mail, Phone, Waypoints } from "lucide-react";
import type { LeadCardDetail, LeadCardProps } from "@/components/ui/crm";
import { fill } from "@/i18n";
import type { Messages } from "@/i18n/tr";
import { customFieldKey, type CardFieldKey } from "@/lib/card-fields";
import { formatAgo, formatDate, formatMoney } from "@/lib/format";
import type { CustomField, CustomValue, LeadSummary, Workspace } from "@/lib/types";

export type CardContext = {
  /** Kartta görünecek bilgiler (pipeline ayarı). */
  fields: readonly CardFieldKey[];
  /** Lead ve kişi alanlarının tanımları; seçilen özel alanların adı ve biçimi buradan gelir. */
  customFields: CustomField[];
  now: number;
  workspace: Pick<Workspace, "locale" | "timezone" | "dateFormat">;
  t: Messages;
};

/** Özel alan değerini kartta okunacak metne çevirir; boş değer (ve işaretsiz kutu) gösterilmez. */
export function customText(field: CustomField, value: CustomValue | undefined, ctx: Pick<CardContext, "workspace" | "t">): string | null {
  if (value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) return null;
  const { locale, dateFormat } = ctx.workspace;
  switch (field.type) {
    case "checkbox":
      return value === true ? ctx.t.cardFields.yes : null;
    case "numeric":
      return typeof value === "number" ? new Intl.NumberFormat(locale).format(value) : String(value);
    case "select":
      return field.options.find((option) => option.id === value)?.label ?? null;
    case "multiselect":
      return Array.isArray(value) ? value.map((id) => field.options.find((option) => option.id === id)?.label).filter(Boolean).join(", ") || null : null;
    case "date":
      // Tarih alanı takvim günüdür (yyyy-aa-gg); saat dilimi kaydırmasın diye UTC'de biçimlenir.
      return typeof value === "string" ? formatDate(`${value}T00:00:00Z`, locale, "UTC", dateFormat) : null;
    default:
      return String(value);
  }
}

/** Lead özetinden, pipeline'ın kart ayarına göre kartın gösterecekleri. Seçilmeyen bilgi karta hiç gitmez. */
export function cardContent(lead: LeadSummary, ctx: CardContext): LeadCardProps {
  const { t, now, workspace } = ctx;
  const on = new Set<string>(ctx.fields);
  const locale = workspace.locale;
  const details: LeadCardDetail[] = [];
  if (on.has("phone") && lead.phone) details.push({ key: "phone", icon: <Phone />, label: t.cardFields.items.phone, value: lead.phone });
  if (on.has("email") && lead.email) details.push({ key: "email", icon: <Mail />, label: t.cardFields.items.email, value: lead.email });
  const source = lead.sourceKind === "manual" ? t.cardFields.manualSource : lead.sourceName;
  if (on.has("source") && source) details.push({ key: "source", icon: <Waypoints />, label: t.cardFields.items.source, value: source });
  if (on.has("created"))
    details.push({
      key: "created",
      icon: <CalendarPlus />,
      label: t.cardFields.items.created,
      value: fill(t.cardFields.created, { date: formatDate(lead.createdAt, locale, workspace.timezone, workspace.dateFormat) }),
    });
  // Özel alanlar ayardaki sırayla; silinmiş alanın anahtarı atlanır.
  for (const key of ctx.fields) {
    if (!key.startsWith("field:")) continue;
    const field = ctx.customFields.find((item) => customFieldKey(item.id) === key);
    if (!field) continue;
    const value = field.entityType === "contact" ? lead.contactCustom[field.id] : lead.custom[field.id];
    const text = customText(field, value, ctx);
    if (text) details.push({ key, label: field.name, value: text, showLabel: true });
  }

  return {
    name: lead.name,
    contact: on.has("contact") ? (lead.contactName ?? undefined) : undefined,
    company: on.has("company") ? (lead.companyName ?? undefined) : undefined,
    avatarName: lead.contactName ?? undefined,
    price: on.has("price") && lead.priceMinor > 0 ? formatMoney(lead.priceMinor, lead.currency, locale) : undefined,
    lastMessage: on.has("lastMessage") ? (lead.lastMessagePreview ?? undefined) : undefined,
    // Okunmamış mesaj sayısı son mesajla birlikte gösterilir.
    unread: on.has("lastMessage") ? lead.unread : 0,
    unreadLabel: fill(t.board.unread, { count: lead.unread }),
    time: on.has("time") ? formatAgo(lead.lastMessageAt ?? lead.updatedAt, now, t.time) : undefined,
    tags: on.has("tags") ? lead.tags.map((tag) => ({ label: tag.name, color: tag.color })) : undefined,
    owner: on.has("responsible") ? lead.responsible?.name : undefined,
    details,
    locale,
  };
}
