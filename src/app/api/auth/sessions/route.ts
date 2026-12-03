import { currentSessionHash, currentUserId } from "@/server/auth";
import { DataError } from "@/server/errors";
import { handle } from "@/server/http";
import { endOtherSessions, otherSessionCount } from "@/server/pg/accounts";

// Bu hesabın başka tarayıcılarda açık oturumları: sayısı (GET) ve hepsini kapatma (DELETE). Bu tarayıcı açık kalır.
async function user(): Promise<string> {
  const userId = await currentUserId();
  if (!userId) throw new DataError(401, "unauthenticated");
  return userId;
}

export async function GET() {
  return handle(async () => Response.json({ others: await otherSessionCount(await user(), await currentSessionHash()) }));
}

export async function DELETE() {
  return handle(async () => Response.json({ ended: await endOtherSessions(await user(), await currentSessionHash()) }));
}
