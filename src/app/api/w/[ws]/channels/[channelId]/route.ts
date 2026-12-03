import { z } from "zod";
import { disconnectChannel, updateLiveChat } from "@/server/data";
import { handle, readBody } from "@/server/http";
import { appOrigin } from "@/server/origin";

// Yalnız site sohbeti ayarlanabilir: başlık, karşılama metni, açık / kapalı. Diğer kanallarda değişecek ayar yoktur.
const patchSchema = z
  .object({
    title: z.string().trim().min(1).max(60).optional(),
    greeting: z.string().trim().max(300).optional(),
    enabled: z.boolean().optional(),
  })
  .strict();

export async function PATCH(request: Request, ctx: RouteContext<"/api/w/[ws]/channels/[channelId]">) {
  return handle(async () => {
    const { ws, channelId } = await ctx.params;
    return Response.json(await updateLiveChat(ws, channelId, await readBody(request, patchSchema)));
  });
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/w/[ws]/channels/[channelId]">) {
  return handle(async () => {
    const { ws, channelId } = await ctx.params;
    await disconnectChannel(ws, channelId, appOrigin(request));
    return new Response(null, { status: 204 });
  });
}
