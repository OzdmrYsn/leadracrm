import { z } from "zod";
import { currentSessionHash, currentUserId } from "@/server/auth";
import { DataError } from "@/server/errors";
import { handle, readBody } from "@/server/http";
import { changePassword } from "@/server/pg/accounts";
import { allowRequest } from "@/server/rate-limit";

const schema = z.object({ current: z.string().min(1).max(200), next: z.string().min(8).max(200) });

// Profilden şifre değiştirme. Eski şifre gerekir; değişince bu tarayıcı dışındaki oturumlar kapanır.
export async function POST(request: Request) {
  return handle(async () => {
    const userId = await currentUserId();
    if (!userId) throw new DataError(401, "unauthenticated");
    if (!allowRequest(`password:${userId}`, 10, 10 * 60_000)) throw new DataError(429, "rate_limited", "too many requests");
    const input = await readBody(request, schema);
    await changePassword(userId, input.current, input.next, await currentSessionHash());
    return Response.json({ changed: true });
  });
}
