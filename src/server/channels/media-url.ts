// Gelen ekin adresi bildirimin içinde gelen kanallar (Messenger, Instagram, Viber) için güvenli indirme. Bildirim imzalı
// olsa da adres yalnız sağlayıcının kendi alan adlarından ve HTTPS ile kabul edilir; geliştirmede yerel taklit de olur.
import { callService, ChannelError } from "./types";

/** Adres izin verilen bir sağlayıcı alan adındaysa (ya da geliştirmede uygulamanın kendi adresindeyse) true. */
export function allowedMediaUrl(raw: string, hosts: readonly string[], devOrigin: string | null): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (devOrigin && url.origin === devOrigin) return true;
  if (url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  return hosts.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

/** Adresteki dosyayı indirir (en çok 10 MB; büyüğünü okumadan bırakır). */
export async function downloadMedia(url: string): Promise<{ bytes: Uint8Array; mime: string }> {
  const response = await callService(url, { method: "GET", redirect: "error" });
  if (!response.ok) throw new ChannelError(response.status >= 500 ? "unreachable" : "rejected");
  const declared = Number(response.headers.get("content-length") ?? 0);
  if (declared > 10 * 1024 * 1024) throw new ChannelError("rejected", "file is too large");
  return { bytes: new Uint8Array(await response.arrayBuffer()), mime: response.headers.get("content-type")?.split(";")[0]?.trim() || "application/octet-stream" };
}
