import { setupProgress } from "@/server/data";
import { handle } from "@/server/http";

// İlk kurulum listesinin adımları (yalnız yönetici).
export async function GET(_request: Request, ctx: RouteContext<"/api/w/[ws]/setup">) {
  return handle(async () => {
    const { ws } = await ctx.params;
    return Response.json(await setupProgress(ws));
  });
}
