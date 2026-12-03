import { z } from "zod";
import { changeSubscription } from "@/server/data";
import { handle, readBody } from "@/server/http";
import { appOrigin } from "@/server/origin";

const schema = z.object({ plan: z.enum(["base", "advanced", "pro"]) });

export async function POST(request: Request, ctx: RouteContext<"/api/w/[ws]/billing/plan">) {
  return handle(async () => {
    const { ws } = await ctx.params;
    const { plan } = await readBody(request, schema);
    await changeSubscription(ws, { plan }, appOrigin(request));
    return new Response(null, { status: 204 });
  });
}
