import { timingSafeEqual } from "node:crypto";
import { isProduction } from "@/server/auth";
import { asService } from "@/server/db";
import { DataError } from "@/server/errors";
import { handle } from "@/server/http";
import { runQueued } from "@/server/pg/automations";

// Zamanlanmış iş (dakikada bir çağrılması önerilir): süresi dolan gecikmeli tetikleyicileri çalıştırır.
// Üretimde CRON_SECRET ile korunur: "Authorization: Bearer <CRON_SECRET>".
// Yalnız geliştirmede ?now=<ISO tarih> verilebilir: testler beklemeden ileri bir anı dener.
export async function POST(request: Request) {
  return handle(async () => {
    const secret = process.env.CRON_SECRET;
    if (isProduction() || secret) {
      const given = Buffer.from(request.headers.get("authorization") ?? "");
      const expected = Buffer.from(`Bearer ${secret ?? ""}`);
      if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) throw new DataError(401, "unauthenticated", "missing or wrong job secret");
    }
    const at = isProduction() ? null : new URL(request.url).searchParams.get("now");
    const now = at && !Number.isNaN(Date.parse(at)) ? new Date(at) : undefined;
    return Response.json(await asService((sql) => runQueued(sql, { now, limit: 500 })));
  });
}
