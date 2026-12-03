import { z } from "zod";
import { updatePipeline } from "@/server/data";
import { handle, readBody } from "@/server/http";

const schema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  incomingEnabled: z.boolean().optional(),
  /** Kartta görünecek bilgiler; anahtarları sunucu denetler (lib/card-fields). */
  cardFields: z.array(z.string().max(60)).max(40).optional(),
});

export async function PATCH(request: Request, ctx: RouteContext<"/api/w/[ws]/pipelines/[pipelineId]">) {
  return handle(async () => {
    const { ws, pipelineId } = await ctx.params;
    return Response.json(await updatePipeline(ws, pipelineId, await readBody(request, schema)));
  });
}
