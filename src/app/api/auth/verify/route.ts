import { z } from "zod";
import { clientAddress } from "@/server/auth";
import { DataError } from "@/server/errors";
import { handle, readBody } from "@/server/http";
import { emailChangedMail, sendMail } from "@/server/mail";
import { confirmEmailChange, verifyEmail } from "@/server/pg/accounts";
import { allowRequest } from "@/server/rate-limit";

const schema = z.object({ token: z.string().min(20).max(200) });

// E-posta doğrulama bağlantısı: kayıttan sonra adres doğrulama ya da profilden e-posta değiştirme. Belirteç tek
// kullanımlıktır ve 24 saat geçerlidir. Adres değişince eski adrese bilgi iletisi gider.
export async function POST(request: Request) {
  return handle(async () => {
    if (!allowRequest(`verify:${clientAddress(request)}`, 20, 60_000)) throw new DataError(429, "rate_limited", "too many requests");
    const input = await readBody(request, schema);
    if (await verifyEmail(input.token)) return Response.json({ verified: true, changed: false });
    const change = await confirmEmailChange(input.token);
    if (!change) throw new DataError(410, "link_invalid", "verification link is invalid or expired");
    // Bilgi iletisi gönderilemese de adres değişmiştir.
    await sendMail(emailChangedMail(change.oldEmail, change.name, change.email)).catch(() => undefined);
    return Response.json({ verified: true, changed: true, email: change.email });
  });
}
