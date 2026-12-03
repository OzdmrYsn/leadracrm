import { deleteTemplate, updateTemplate } from "@/server/data";
import { handle, readBody } from "@/server/http";
import { templatePatchSchema } from "@/server/schemas";

export async function PATCH(request: Request, ctx: RouteContext<"/api/w/[ws]/templates/[templateId]">) {
  return handle(async () => {
    const { ws, templateId } = await ctx.params;
    return Response.json(await updateTemplate(ws, templateId, await readBody(request, templatePatchSchema)));
  });
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/w/[ws]/templates/[templateId]">) {
  return handle(async () => {
    const { ws, templateId } = await ctx.params;
    await deleteTemplate(ws, templateId);
    return new Response(null, { status: 204 });
  });
}
