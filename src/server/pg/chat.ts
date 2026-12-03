// Konuşmalar, mesajlar, notlar ve kanaldan gelen mesajın işlenmesi.
import { randomUUID } from "node:crypto";
import { ATTACHMENT_CHANNELS, type Conversation, type Id, type Message, type Note } from "@/lib/types";
import { asService, type Tx } from "../db";
import { DataError, isUuid, notFound } from "../errors";
import { fireAutomations } from "./automations";
import { getObject, putObject, removeObject, storageKey } from "../storage";
import { deliverMessage } from "./channels";
import { checkUser, handoff, inWorkspace, type Ctx } from "./ctx";
import { conversations, messages } from "./shared";
import { ensureSource } from "./sources";

async function findConversation(ctx: Ctx, conversationId: Id): Promise<Conversation> {
  if (!isUuid(conversationId)) throw notFound("conversation");
  const [conversation] = await conversations(ctx, ctx.sql`and c.id = ${conversationId}`);
  if (!conversation) throw notFound("conversation");
  return conversation;
}

export function listConversations(ws: string, filter: { status?: "open" | "all"; query?: string } = {}): Promise<Conversation[]> {
  return inWorkspace(ws, (ctx) => {
    const { sql } = ctx;
    const status = filter.status === "all" ? sql`` : sql`and c.status = 'open'`;
    const query = filter.query?.trim()
      ? sql`and position(app.fold(${filter.query}) in app.fold(concat_ws(' ', ct.name, c.last_message_preview))) > 0`
      : sql``;
    return conversations(ctx, sql`${status} ${query}`);
  });
}

export function listMessages(ws: string, conversationId: Id): Promise<Message[]> {
  return inWorkspace(ws, async (ctx) => {
    const conversation = await findConversation(ctx, conversationId);
    return messages(ctx, ctx.sql`and m.conversation_id = ${conversation.id}`);
  });
}

export function markConversationRead(ws: string, conversationId: Id): Promise<void> {
  return inWorkspace(ws, async (ctx) => {
    const conversation = await findConversation(ctx, conversationId);
    await ctx.sql`update conversations set unread_count = 0 where id = ${conversation.id}`;
  });
}

/** Konuşmayı bir ekip üyesine atar; null atamayı kaldırır. Konuşmanın grubu veritabanında atanana göre güncellenir. */
export function assignConversation(ws: string, conversationId: Id, userId: Id | null): Promise<Conversation> {
  return inWorkspace(ws, async (ctx) => {
    const conversation = await findConversation(ctx, conversationId);
    const assignee = await checkUser(ctx, userId);
    await handoff(ctx, assignee, () => ctx.sql`update conversations set assigned_user_id = ${assignee} where id = ${conversation.id}`);
    // Atama, kısıtlı kapsamlı kullanıcının konuşmayı artık görememesine yol açabilir; sonucu yine de döndür.
    return ctx.system(async () => (await conversations(ctx, ctx.sql`and c.id = ${conversation.id}`))[0]);
  });
}

/** Konuşmayı kapatır ya da yeniden açar. Kapalı konuşma varsayılan gelen kutusu görünümünden çıkar; müşteri yeniden yazarsa açılır. */
export function setConversationStatus(ws: string, conversationId: Id, status: "open" | "closed"): Promise<Conversation> {
  return inWorkspace(ws, async (ctx) => {
    const conversation = await findConversation(ctx, conversationId);
    await ctx.sql`
      update conversations set status = ${status}, closed_at = ${status === "closed" ? ctx.sql`now()` : null}, unread_count = ${status === "closed" ? 0 : ctx.sql`unread_count`}
      where id = ${conversation.id}`;
    return findConversation(ctx, conversation.id);
  });
}

/**
 * Mesajı kuyruğa alır ve kanala gönderir. Aynı client_token ikinci kez gelirse (çift tıklama, ağ yeniden denemesi)
 * ilk mesaj döner; ikinci mesaj yazılmaz ve yeniden gönderilmez. Tekilliği veritabanı zorlar.
 * Kanala giden ağ çağrısı veritabanı işleminin dışındadır; dönen mesaj son durumunu (gönderildi ya da hata) taşır.
 */
export async function sendMessage(ws: string, conversationId: Id, input: { clientToken: string; body: string }, origin: string): Promise<Message> {
  const queued = await inWorkspace(ws, async (ctx) => {
    const { sql, user } = ctx;
    const conversation = await findConversation(ctx, conversationId);
    const inserted = await sql<Array<{ id: Id }>>`
      insert into messages (workspace_id, conversation_id, direction, sender_kind, sender_user_id, body, client_token, status)
      values (${ctx.ws.id}, ${conversation.id}, 'out', 'user', ${user.id}, ${input.body}, ${input.clientToken}, 'queued')
      on conflict (workspace_id, client_token) where client_token is not null do nothing
      returning id`;
    if (inserted.length > 0) await sql`update conversations set assigned_user_id = ${user.id} where id = ${conversation.id} and assigned_user_id is null`;
    return inserted[0]?.id ?? null;
  });
  if (queued) await deliverMessage(queued, origin);
  return inWorkspace(ws, async (ctx) => {
    const [message] = await messages(ctx, ctx.sql`and m.client_token = ${input.clientToken}`);
    return message;
  });
}

/** Ekin en büyük boyutu: kanalların çoğunun sınırının altında kalır (WhatsApp belgede 100 MB, görselde 5 MB). */
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

/** Gönderilebilen dosya türleri. Görseller "picture", diğerleri "file" olarak gider. */
const ATTACHMENT_TYPES: Record<string, "picture" | "file"> = {
  "image/jpeg": "picture",
  "image/png": "picture",
  "image/webp": "picture",
  "application/pdf": "file",
  "application/msword": "file",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "file",
  "application/vnd.ms-excel": "file",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "file",
  "text/plain": "file",
  "text/csv": "file",
};

export const attachmentKind = (mime: string) => ATTACHMENT_TYPES[mime.toLowerCase()] ?? null;

/**
 * Konuşmaya ek gönderir (görsel ya da dosya, isteğe bağlı açıklamayla). Dosya önce depoya yazılır, sonra mesaj kuyruğa
 * alınır ve kanala gönderilir. Aynı client_token ikinci kez gelirse ilk mesaj döner. Ek gönderemeyen kanalda 422.
 */
export async function sendAttachment(
  ws: string,
  conversationId: Id,
  input: { clientToken: string; caption: string; file: { name: string; mime: string; bytes: Uint8Array } },
  origin: string,
): Promise<Message> {
  const kind = attachmentKind(input.file.mime);
  if (!kind) throw new DataError(422, "file_type", "this file type cannot be sent");
  if (input.file.bytes.byteLength === 0) throw new DataError(422, "validation", "the file is empty");
  if (input.file.bytes.byteLength > MAX_ATTACHMENT_BYTES) throw new DataError(413, "file_too_large", "the file is larger than 5 MB");
  const name = input.file.name.replace(/[\u0000-\u001f\\/]/g, "_").trim().slice(0, 200) || "dosya";

  const prepared = await inWorkspace(ws, async (ctx) => {
    const conversation = await findConversation(ctx, conversationId);
    const [channel] = await ctx.sql<Array<{ isDemo: boolean }>>`select is_demo from channels where id = ${conversation.channel.id}`;
    if (!channel?.isDemo && !ATTACHMENT_CHANNELS.includes(conversation.channel.kind)) {
      throw new DataError(422, "attachments_unsupported", "this channel cannot send files yet");
    }
    const [existing] = await ctx.sql`select 1 from messages where workspace_id = ${ctx.ws.id} and client_token = ${input.clientToken}`;
    return { conversationId: conversation.id, workspaceId: ctx.ws.id, duplicate: Boolean(existing) };
  });

  let queued: Id | null = null;
  if (!prepared.duplicate) {
    const fileId = randomUUID();
    const key = storageKey(prepared.workspaceId, fileId);
    await putObject(key, input.file.bytes);
    try {
      queued = await inWorkspace(ws, async (ctx) => {
        const { sql, user } = ctx;
        await sql`
          insert into files (id, workspace_id, bucket, path, name, mime, size_bytes, uploaded_by)
          values (${fileId}, ${ctx.ws.id}, 'attachments', ${key}, ${name}, ${input.file.mime.toLowerCase()}, ${input.file.bytes.byteLength}, ${user.id})`;
        const inserted = await sql<Array<{ id: Id }>>`
          insert into messages (workspace_id, conversation_id, direction, sender_kind, sender_user_id, type, body, file_id, client_token, status)
          values (${ctx.ws.id}, ${prepared.conversationId}, 'out', 'user', ${user.id}, ${kind}, ${input.caption.trim() || null}, ${fileId}, ${input.clientToken}, 'queued')
          on conflict (workspace_id, client_token) where client_token is not null do nothing
          returning id`;
        if (inserted.length === 0) throw new DataError(409, "duplicate");
        await sql`update conversations set assigned_user_id = ${user.id} where id = ${prepared.conversationId} and assigned_user_id is null`;
        return inserted[0].id;
      });
    } catch (error) {
      // Yazılamayan mesajın dosyası depoda kalmasın. Aynı anda gelen ikinci istek ilk mesajı döndürür.
      await removeObject(key).catch(() => undefined);
      if (!(error instanceof DataError && error.code === "duplicate")) throw error;
    }
  }
  if (queued) await deliverMessage(queued, origin);
  return inWorkspace(ws, async (ctx) => {
    const [message] = await messages(ctx, ctx.sql`and m.client_token = ${input.clientToken}`);
    return message;
  });
}

/**
 * Ekin kendisi. Yalnız görebildiği bir mesajın eki indirilir (mesajın görünürlüğü konuşmanın görünürlüğünü izler);
 * başka çalışma alanının ya da görülemeyen konuşmanın dosyası 404.
 */
export function readAttachment(ws: string, fileId: Id): Promise<{ name: string; mime: string; bytes: Buffer }> {
  return inWorkspace(ws, async (ctx) => {
    if (!isUuid(fileId)) throw notFound("file");
    const [file] = await ctx.sql<Array<{ path: string; name: string; mime: string | null }>>`
      select f.path, f.name, f.mime from files f
      where f.id = ${fileId} and f.workspace_id = ${ctx.ws.id}
        and exists (select 1 from messages m where m.file_id = f.id and m.workspace_id = f.workspace_id)`;
    if (!file) throw notFound("file");
    return { name: file.name, mime: file.mime ?? "application/octet-stream", bytes: await getObject(file.path) };
  });
}

/** Gönderilemeyen mesajı yeniden dener. Yalnız "hata" durumundaki giden mesajlar için. */
export async function retryMessage(ws: string, conversationId: Id, messageId: Id, origin: string): Promise<Message> {
  await inWorkspace(ws, async (ctx) => {
    const conversation = await findConversation(ctx, conversationId);
    if (!isUuid(messageId)) throw notFound("message");
    const updated = await ctx.system(() => ctx.sql`
      update messages set status = 'queued', error_code = null
      where id = ${messageId} and conversation_id = ${conversation.id} and direction = 'out' and status = 'failed'
      returning id`);
    if (updated.length === 0) throw new DataError(409, "message_not_failed");
  });
  await deliverMessage(messageId, origin);
  return inWorkspace(ws, async (ctx) => {
    const [message] = await messages(ctx, ctx.sql`and m.id = ${messageId}`);
    return message;
  });
}

export function addNote(ws: string, leadId: Id, body: string): Promise<Note> {
  return inWorkspace(ws, async (ctx) => {
    const { sql, user } = ctx;
    if (!isUuid(leadId)) throw notFound("lead");
    const [lead] = await sql<Array<{ id: Id }>>`select id from leads where id = ${leadId} and workspace_id = ${ctx.ws.id} and deleted_at is null`;
    if (!lead) throw notFound("lead");
    const [note] = await sql<Array<{ id: Id; createdAt: string }>>`
      insert into notes (workspace_id, lead_id, body, created_by) values (${ctx.ws.id}, ${lead.id}, ${body}, ${user.id})
      returning id, created_at`;
    await sql`update leads set updated_at = now() where id = ${lead.id}`;
    return { id: note.id, leadId: lead.id, body, authorName: user.name, createdAt: note.createdAt };
  });
}

/** Kanal türüne göre yeni talebin adı. */
const REQUEST_NAME: Record<string, string> = {
  telegram: "Telegram talebi",
  whatsapp: "WhatsApp talebi",
  instagram: "Instagram talebi",
  facebook: "Messenger talebi",
  viber: "Viber talebi",
  tiktok: "TikTok talebi",
  livechat: "Site sohbeti talebi",
  sms: "SMS talebi",
};

/**
 * Geliştirme ucunun kullandığı kısa yol: çalışma alanının adresi ve (verilmezse) ilk Telegram kanalıyla mesaj alır.
 * Gerçek kanallarda mesaj receiveChannelWebhook üzerinden gelir.
 */
export function ingestInboundMessage(
  ws: string,
  input: { channelId?: Id; externalChatId: string; contactName: string; text: string },
): Promise<{ conversationId: Id; leadId: Id; created: boolean }> {
  return asService(async (sql) => {
    const [workspace] = await sql<Array<{ id: Id; currency: string }>>`select id, currency from workspaces where slug = ${ws}`;
    if (!workspace) throw notFound("workspace");
    const [channel] = await sql<Array<{ id: Id; kind: string; pipelineId: Id | null }>>`
      select id, kind, pipeline_id from channels
      where workspace_id = ${workspace.id} and ${input.channelId && isUuid(input.channelId) ? sql`id = ${input.channelId}` : sql`kind = 'telegram'`}
      order by created_at limit 1`;
    if (!channel) throw notFound("channel");
    return ingestMessage(sql, workspace, channel, input);
  });
}

/**
 * Kanaldan gelen mesajı işler; kullanıcısı yoktur, sunucu rolüyle çalışır.
 * Aynı sohbetten gelen mesaj mevcut konuşmaya eklenir; konuşmanın açık bir lead'i yoksa yeni bir talep açılır.
 * Kanalın verdiği mesaj kimliği aynıysa mesaj ikinci kez yazılmaz.
 */
export async function ingestMessage(
  sql: Tx,
  workspace: { id: Id; currency: string },
  channel: { id: Id; kind: string; pipelineId: Id | null },
  input: { externalChatId: string; contactName: string; text: string; externalMessageId?: string | null; handle?: string },
): Promise<{ conversationId: Id; leadId: Id; created: boolean; messageId: Id | null }> {
  let [conversation] = await sql<Array<{ id: Id; contactId: Id; leadId: Id | null }>>`
    select id, contact_id, lead_id from conversations where channel_id = ${channel.id} and external_chat_id = ${input.externalChatId} for update`;
  if (!conversation) {
    const [contact] = await sql<Array<{ id: Id }>>`insert into contacts (workspace_id, name) values (${workspace.id}, ${input.contactName}) returning id`;
    await sql`
      insert into contact_handles (workspace_id, contact_id, kind, value) values (${workspace.id}, ${contact.id}, ${channel.kind}, ${input.handle ?? input.externalChatId})
      on conflict do nothing`;
    [conversation] = await sql<Array<{ id: Id; contactId: Id; leadId: Id | null }>>`
      insert into conversations (workspace_id, channel_id, contact_id, external_chat_id)
      values (${workspace.id}, ${channel.id}, ${contact.id}, ${input.externalChatId})
      returning id, contact_id, lead_id`;
  }

  let [lead] = conversation.leadId
    ? await sql<Array<{ id: Id }>>`select id from leads where id = ${conversation.leadId} and closed_at is null and deleted_at is null`
    : [];
  if (input.externalMessageId && lead) {
    const [seen] = await sql`
      select 1 from messages where conversation_id = ${conversation.id} and direction = 'in' and external_message_id = ${input.externalMessageId}`;
    if (seen) return { conversationId: conversation.id, leadId: lead.id, created: false, messageId: null };
  }
  const created = !lead;
  if (!lead) {
    const [pipeline] = await sql<Array<{ id: Id; incomingEnabled: boolean }>>`
      select id, incoming_enabled from pipelines
      where workspace_id = ${workspace.id} and (id = ${channel.pipelineId} or is_main) and archived_at is null
      order by (id = ${channel.pipelineId}) desc nulls last limit 1`;
    const [stage] = await sql<Array<{ id: Id; kind: string }>>`
      select id, kind from stages
      where pipeline_id = ${pipeline.id} and kind = ${pipeline.incomingEnabled ? "incoming" : "open"}
      order by sort limit 1`;
    const [contact] = await sql<Array<{ companyId: Id | null }>>`select company_id from contacts where id = ${conversation.contactId}`;
    const sourceId = await ensureSource(sql, workspace.id, { channelId: channel.id });
    [lead] = await sql<Array<{ id: Id }>>`
      insert into leads (workspace_id, name, currency, pipeline_id, stage_id, company_id, source_id, incoming_category)
      values (${workspace.id}, ${REQUEST_NAME[channel.kind] ?? "Yeni talep"}, ${workspace.currency},
              ${pipeline.id}, ${stage.id}, ${contact?.companyId ?? null}, ${sourceId}, ${stage.kind === "incoming" ? "chat" : null})
      returning id`;
    await sql`insert into lead_contacts (workspace_id, lead_id, contact_id, is_main) values (${workspace.id}, ${lead.id}, ${conversation.contactId}, true)`;
    await sql`update conversations set lead_id = ${lead.id} where id = ${conversation.id}`;
    await sql`insert into events (workspace_id, type, lead_id, actor_kind) values (${workspace.id}, 'lead_created', ${lead.id}, 'system')`;
  }

  // Konuşmanın özeti, okunmamış sayısı ve lead'in son mesaj zamanı veritabanı tetikleyicisinde güncellenir.
  const [message] = await sql<Array<{ id: Id }>>`
    insert into messages (workspace_id, conversation_id, direction, sender_kind, body, status, external_message_id)
    values (${workspace.id}, ${conversation.id}, 'in', 'contact', ${input.text}, 'received', ${input.externalMessageId ?? null})
    returning id`;
  // Kapatılmış (ya da reddedilmiş) konuşmaya müşteri yeniden yazarsa konuşma açılır; yoksa gelen kutusunun
  // varsayılan görünümünde hiç görünmezdi.
  await sql`update conversations set status = 'open', closed_at = null where id = ${conversation.id} and status = 'closed'`;
  // Yeni talep, düştüğü aşamanın "lead oluşturuldu" otomasyonlarını çalıştırır (ör. sırayla dağıtım).
  if (created) {
    const [{ stageId }] = await sql<Array<{ stageId: Id }>>`select stage_id from leads where id = ${lead.id}`;
    await fireAutomations(sql, workspace.id, { type: "lead_created", leadId: lead.id, stageId });
  }
  return { conversationId: conversation.id, leadId: lead.id, created, messageId: message.id };
}

/**
 * Gelen mesajın ekini kanaldan indirip depoya alır ve mesaja bağlar: mesaj artık görseli ya da dosyayı taşır, metni
 * yalnız açıklamadır. İndirme başarısızsa ya da dosya 10 MB'tan büyükse mesaj yer tutucu metniyle kalır.
 */
export async function attachInboundMedia(
  workspaceId: Id,
  messageId: Id,
  media: { kind: "picture" | "file"; caption?: string },
  download: () => Promise<{ bytes: Uint8Array; mime: string; name: string }>,
): Promise<boolean> {
  let got: { bytes: Uint8Array; mime: string; name: string };
  try {
    got = await download();
  } catch {
    return false;
  }
  if (got.bytes.byteLength === 0 || got.bytes.byteLength > 10 * 1024 * 1024) return false;
  const fileId = randomUUID();
  const key = storageKey(workspaceId, fileId);
  try {
    await putObject(key, got.bytes);
  } catch {
    return false;
  }
  const name = got.name.replace(/[\u0000-\u001f\\/]/g, "_").trim().slice(0, 200) || "dosya";
  const kind = media.kind === "picture" && got.mime.startsWith("image/") ? "picture" : "file";
  await asService(async (sql) => {
    await sql`
      insert into files (id, workspace_id, bucket, path, name, mime, size_bytes)
      values (${fileId}, ${workspaceId}, 'attachments', ${key}, ${name}, ${got.mime.toLowerCase()}, ${got.bytes.byteLength})`;
    await sql`update messages set type = ${kind}, file_id = ${fileId}, body = ${media.caption?.trim() || null} where id = ${messageId} and workspace_id = ${workspaceId}`;
  });
  return true;
}
