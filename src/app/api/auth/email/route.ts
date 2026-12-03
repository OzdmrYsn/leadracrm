import { z } from "zod";
import { currentUserId } from "@/server/auth";
import { DataError } from "@/server/errors";
import { handle, readBody } from "@/server/http";
import { emailChangeMail, sendMail } from "@/server/mail";
import { appOrigin } from "@/server/origin";
import { requestEmailChange } from "@/server/pg/accounts";
import { allowRequest } from "@/server/rate-limit";

const schema = z.object({ email: z.string().trim().toLowerCase().max(254).pipe(z.email()), password: z.string().min(1).max(200) });

// E-posta değiştirme isteği: şifre gerekir. Yeni adrese doğrulama bağlantısı gider; adres bağlantı açılınca değişir.
export async function POST(request: Request) {
  return handle(async () => {
    const userId = await currentUserId();
    if (!userId) throw new DataError(401, "unauthenticated");
    if (!allowRequest(`email-change:${userId}`, 5, 10 * 60_000)) throw new DataError(429, "rate_limited", "too many requests");
    const input = await readBody(request, schema);
    const change = await requestEmailChange(userId, input.password, input.email);
    await sendMail(emailChangeMail(change.email, change.name, `${appOrigin(request)}/verify?token=${change.token}`));
    return Response.json({ sentTo: change.email });
  });
}
