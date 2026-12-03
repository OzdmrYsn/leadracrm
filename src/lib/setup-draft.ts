/**
 * Tanıtım sayfasındaki kurulumda yazılan aşama adları: kayıt sayfası bunları okur ve yeni çalışma alanının panosunu bu
 * aşamalarla kurar. Yalnız bu sekmenin deposunda durur (sessionStorage); sunucuya ancak kayıtla gider.
 */
export type SetupDraft = { open: string[]; won: string };

const KEY = "leadra:kurulum";
export const STAGE_NAME_MAX = 40;
export const OPEN_STAGES_MAX = 8;

/** Adları kırpar, boşları ve tekrarları atar; geçerli bir taslak kalmazsa null. */
export function cleanDraft(input: { open: unknown; won: unknown } | null | undefined): SetupDraft | null {
  if (!input || !Array.isArray(input.open) || typeof input.won !== "string") return null;
  const seen = new Set<string>();
  const open: string[] = [];
  for (const item of input.open) {
    if (typeof item !== "string") continue;
    const name = item.trim().slice(0, STAGE_NAME_MAX);
    const key = name.toLocaleLowerCase("tr-TR");
    if (!name || seen.has(key)) continue;
    seen.add(key);
    open.push(name);
  }
  const won = input.won.trim().slice(0, STAGE_NAME_MAX);
  if (open.length === 0 || open.length > OPEN_STAGES_MAX || !won) return null;
  return { open, won };
}

export function saveDraft(draft: SetupDraft | null): void {
  try {
    if (draft) sessionStorage.setItem(KEY, JSON.stringify(draft));
    else sessionStorage.removeItem(KEY);
  } catch {
    // Depo kapalıysa (gizli pencere, engellenmiş site verisi) kayıt varsayılan aşamalarla açılır.
  }
}

export function readDraft(): SetupDraft | null {
  try {
    const text = sessionStorage.getItem(KEY);
    return text ? cleanDraft(JSON.parse(text) as { open: unknown; won: unknown }) : null;
  } catch {
    return null;
  }
}
