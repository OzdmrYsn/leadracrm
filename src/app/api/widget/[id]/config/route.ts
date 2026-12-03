import { clientAddress } from "@/server/auth";
import { DataError, widgetConfig } from "@/server/data";
import { handle } from "@/server/http";
import { allowRequest } from "@/server/rate-limit";

// Herkese açık uç: site sohbet penceresi açılırken başlığını ve karşılama metnini buradan alır. Oturum yoktur.
// Pencere kaldırılmış ya da kapatılmışsa 404 döner ve düğme sitede hiç görünmez.
export async function GET(request: Request, ctx: RouteContext<"/api/widget/[id]/config">) {
  return handle(async () => {
    const { id } = await ctx.params;
    if (!allowRequest(`widget-config:${clientAddress(request)}`, 120, 60_000)) throw new DataError(429, "rate_limited", "too many requests");
    return Response.json(await widgetConfig(id), { headers: { "Cache-Control": "no-store" } });
  });
}
