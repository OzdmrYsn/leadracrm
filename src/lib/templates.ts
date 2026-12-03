// Sohbet şablonlarının yer tutucuları. Eklenirken yazma kutusunda doldurulur; boş kalan yer tutucu iz bırakmaz.
export const TEMPLATE_PLACEHOLDERS = ["ad", "kişi", "temsilci", "işletme"] as const;

export type TemplateValues = { contact?: string | null; agent?: string | null; workspace?: string | null };

export function fillTemplate(body: string, values: TemplateValues): string {
  const contact = values.contact?.trim() ?? "";
  const map: Record<string, string> = {
    ad: contact.split(/\s+/)[0] ?? "",
    kişi: contact,
    temsilci: values.agent?.trim() ?? "",
    işletme: values.workspace?.trim() ?? "",
  };
  return (
    body
      .replace(/\{(ad|kişi|temsilci|işletme)\}/gu, (_, key: string) => map[key] ?? "")
      // "Merhaba {ad}," ad yokken "Merhaba ," olmasın.
      .replace(/[ \t]+([,.!?;:])/g, "$1")
      .replace(/[ \t]{2,}/g, " ")
      .trim()
  );
}
