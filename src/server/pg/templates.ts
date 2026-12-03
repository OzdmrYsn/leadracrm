// Sohbet şablonları: yöneticinin hazırladığı, temsilcilerin yazma kutusundan tek tıkla eklediği hazır yanıtlar.
// Yer tutucular ({ad}, {kişi}, {temsilci}, {işletme}) eklenirken tarayıcıda doldurulur; sunucu metni olduğu gibi saklar.
import type { ChatTemplate, Id } from "@/lib/types";
import { isUuid, notFound } from "../errors";
import type { Tx } from "../db";
import { inWorkspace, requireAdmin } from "./ctx";

const columns = (sql: Tx) => sql`id, name, body, updated_at`;

export function listTemplates(ws: string): Promise<ChatTemplate[]> {
  return inWorkspace(ws, async (ctx) => {
    const rows = await ctx.sql<ChatTemplate[]>`
      select ${columns(ctx.sql)} from chat_templates
      where workspace_id = ${ctx.ws.id} and kind = 'general'
      order by lower(name), created_at`;
    return rows.map((row) => ({ ...row }));
  });
}

export function createTemplate(ws: string, input: { name: string; body: string }): Promise<ChatTemplate> {
  return inWorkspace(ws, async (ctx) => {
    requireAdmin(ctx);
    const [row] = await ctx.sql<ChatTemplate[]>`
      insert into chat_templates (workspace_id, kind, name, body, created_by)
      values (${ctx.ws.id}, 'general', ${input.name.trim()}, ${input.body.trim()}, ${ctx.user.id})
      returning ${columns(ctx.sql)}`;
    return { ...row };
  });
}

export function updateTemplate(ws: string, templateId: Id, input: { name?: string; body?: string }): Promise<ChatTemplate> {
  return inWorkspace(ws, async (ctx) => {
    requireAdmin(ctx);
    if (!isUuid(templateId)) throw notFound("template");
    const [row] = await ctx.sql<ChatTemplate[]>`
      update chat_templates set
        name = coalesce(${input.name?.trim() ?? null}, name),
        body = coalesce(${input.body?.trim() ?? null}, body),
        updated_at = now()
      where id = ${templateId} and workspace_id = ${ctx.ws.id} and kind = 'general'
      returning ${columns(ctx.sql)}`;
    if (!row) throw notFound("template");
    return { ...row };
  });
}

export function deleteTemplate(ws: string, templateId: Id): Promise<void> {
  return inWorkspace(ws, async (ctx) => {
    requireAdmin(ctx);
    if (!isUuid(templateId)) throw notFound("template");
    const deleted = await ctx.sql`delete from chat_templates where id = ${templateId} and workspace_id = ${ctx.ws.id} and kind = 'general' returning id`;
    if (deleted.length === 0) throw notFound("template");
  });
}
