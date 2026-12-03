import { readAttachment } from "@/server/data";
import { handle } from "@/server/http";

// Sohbet ekinin kendisi. Yalnız görülebilen bir mesajın eki indirilir. Görseller sayfada gösterilir; diğer dosyalar
// indirilir. Tarayıcı türü tahmin etmez (nosniff) ve dosya bir belge olarak çalıştırılamaz (sandbox).
export async function GET(_request: Request, ctx: RouteContext<"/api/w/[ws]/files/[fileId]">) {
  return handle(async () => {
    const { ws, fileId } = await ctx.params;
    const file = await readAttachment(ws, fileId);
    const inline = file.mime.startsWith("image/");
    const encoded = encodeURIComponent(file.name);
    return new Response(new Uint8Array(file.bytes), {
      headers: {
        "Content-Type": file.mime,
        "Content-Length": String(file.bytes.byteLength),
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encoded}`,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self'",
        "Cache-Control": "private, max-age=3600",
      },
    });
  });
}
