import { z } from "zod";
import { DataError, MAX_ATTACHMENT_BYTES, sendAttachment } from "@/server/data";
import { handle } from "@/server/http";
import { appOrigin } from "@/server/origin";

const fields = z.object({ clientToken: z.uuid(), caption: z.string().max(1024).default("") });

// Sohbete ek gönderme: çok parçalı form (file, caption, clientToken). Boyut, form okunmadan önce de sınırlanır.
export async function POST(request: Request, ctx: RouteContext<"/api/w/[ws]/conversations/[conversationId]/attachments">) {
  return handle(async () => {
    const { ws, conversationId } = await ctx.params;
    const declared = Number(request.headers.get("content-length") ?? 0);
    if (declared > MAX_ATTACHMENT_BYTES + 64 * 1024) throw new DataError(413, "file_too_large", "the file is larger than 5 MB");
    if (!request.headers.get("content-type")?.startsWith("multipart/form-data")) throw new DataError(415, "validation", "expected multipart form data");
    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!form || !(file instanceof File)) throw new DataError(422, "validation", "file is required");
    const parsed = fields.safeParse({ clientToken: form.get("clientToken"), caption: form.get("caption") ?? "" });
    if (!parsed.success) throw new DataError(422, "validation", "invalid fields");
    const message = await sendAttachment(
      ws,
      conversationId,
      { clientToken: parsed.data.clientToken, caption: parsed.data.caption, file: { name: file.name, mime: file.type || "application/octet-stream", bytes: new Uint8Array(await file.arrayBuffer()) } },
      appOrigin(request),
    );
    return Response.json(message, { status: 201 });
  });
}
