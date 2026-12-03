import { z } from "zod";
import { setupPipeline } from "@/server/data";
import { handle, readBody } from "@/server/http";

// Panonun ilk kurulumu: ara aşamalar sırasıyla eklenir, istenirse pano yeniden adlandırılır.
const schema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  stages: z.array(z.string().trim().min(1).max(40)).min(1).max(20),
});

export async function POST(request: Request, ctx: RouteContext<"/api/w/[ws]/pipelines/[pipelineId]/setup">) {
  return handle(async () => {
    const { ws, pipelineId } = await ctx.params;
    return Response.json(await setupPipeline(ws, pipelineId, await readBody(request, schema)));
  });
}
