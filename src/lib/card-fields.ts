// Panodaki kartta görünecek bilgiler. Seçim pipeline başına saklanır (pipelines.card_fields); lead'in adı her zaman
// görünür. Özel alanlar "field:<kimlik>" anahtarıyla seçilir; silinen alanın anahtarı kartta yok sayılır.

export const BUILTIN_CARD_FIELDS = [
  "contact",
  "company",
  "phone",
  "email",
  "price",
  "tags",
  "responsible",
  "source",
  "task",
  "lastMessage",
  "time",
  "created",
] as const;

export type BuiltinCardField = (typeof BUILTIN_CARD_FIELDS)[number];
export type CardFieldKey = BuiltinCardField | `field:${string}`;

/** Yeni pipeline'ın kartı: önceki sabit kartın gösterdikleri. Telefon ve e-posta varsayılan olarak kapalıdır. */
export const DEFAULT_CARD_FIELDS: CardFieldKey[] = ["contact", "company", "lastMessage", "tags", "price", "time", "responsible", "task"];

/** Ayar penceresindeki gruplar; sıra kartta da aynıdır. */
export const CARD_FIELD_GROUPS: Array<{ key: "person" | "sale" | "activity"; fields: BuiltinCardField[] }> = [
  { key: "person", fields: ["contact", "company", "phone", "email"] },
  { key: "sale", fields: ["price", "tags", "responsible", "source", "task"] },
  { key: "activity", fields: ["lastMessage", "time", "created"] },
];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isCardFieldKey(value: string): value is CardFieldKey {
  if ((BUILTIN_CARD_FIELDS as readonly string[]).includes(value)) return true;
  return value.startsWith("field:") && UUID.test(value.slice(6));
}

export const customFieldKey = (fieldId: string): CardFieldKey => `field:${fieldId}`;
