import { clientAddress } from "@/server/auth";
import { DataError, submitForm } from "@/server/data";
import { handle } from "@/server/http";
import { allowRequest } from "@/server/rate-limit";
import { formSubmitSchema } from "@/server/schemas";

// Herkese açık uç: barındırılan web formu (/f/[publicId]) gönderimi buraya yapar. Oturum yoktur.
// Korumalar: gövde boyutu, adres ve form başına hız sınırı, tuzak alan ve "çok hızlı doldurulmuş" denetimi.
const MAX_BODY_BYTES = 32 * 1024;
const MINUTE = 60_000;
/** Bir insanın formu açıp doldurması bundan kısa sürmez. */
const MIN_FILL_MS = 2_000;

export async function POST(request: Request, ctx: RouteContext<"/api/forms/[publicId]">) {
  return handle(async () => {
    const { publicId } = await ctx.params;
    const address = clientAddress(request);
    if (!allowRequest(`form-ip:${publicId}:${address}`, 5, 10 * MINUTE) || !allowRequest(`form-all:${publicId}`, 300, 60 * MINUTE)) {
      return Response.json({ error: { code: "rate_limited", message: "too many requests" } }, { status: 429, headers: { "Retry-After": "600" } });
    }
    const text = await request.text();
    if (Buffer.byteLength(text) > MAX_BODY_BYTES) throw new DataError(413, "too_large", "body is larger than 32 KB");
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      throw new DataError(400, "bad_json", "request body is not valid JSON");
    }
    const input = formSubmitSchema.parse(body);
    // Bot: tuzak alan dolu ya da form insanüstü hızda gönderildi. Başarılı gibi yanıtlanır ki bot ayarını değiştirmesin.
    if ((input.website ?? "") !== "" || Date.now() - input.startedAt < MIN_FILL_MS) {
      return Response.json({ created: false }, { status: 201 });
    }
    return Response.json(await submitForm(publicId, input), { status: 201 });
  });
}
