import { createTemplate, listTemplates } from "@/server/data";
import { handle, readBody } from "@/server/http";
import { templateSchema } from "@/server/schemas";

export async function GET(_request: Request, ctx: RouteContext<"/api/w/[ws]/templates">) {
  return handle(async () => {
    const { ws } = await ctx.params;
    return Response.json(await listTemplates(ws));
  });
}

export async function POST(request: Request, ctx: RouteContext<"/api/w/[ws]/templates">) {
  return handle(async () => {
    const { ws } = await ctx.params;
    return Response.json(await createTemplate(ws, await readBody(request, templateSchema)), { status: 201 });
  });
}
