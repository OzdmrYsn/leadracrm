// Site sohbet penceresi: çalışma alanının web sitesine yerleştirilen düğme. Dış hizmet yoktur; ziyaretçinin yazdığı
// mesaj herkese açık uçlardan gelir, yanıtı pencere aralıklarla sorarak alır. Koruma: pencerenin açık kimliği
// (tahmin edilemez) ve ziyaretçinin kendi tarayıcısında üretilen rastgele kimlik; ziyaretçi yalnız kendi konuşmasını görür.
import { randomBytes } from "node:crypto";
import { fill } from "@/i18n/fill";
import { tr } from "@/i18n/tr";
import type { Channel, Id, WidgetConfig, WidgetMessage } from "@/lib/types";
import { asService, type Tx } from "../db";
import { DataError, isUuid, notFound } from "../errors";
import { toChannel, type ChannelRow } from "./channels";
import { ingestMessage } from "./chat";
import { inWorkspace, requireAdmin, type Ctx } from "./ctx";
import { requireChannelRoom } from "./limits";

/** Ziyaretçi kimliği tarayıcıda üretilir (en az 128 bit); biçimi burada sınırlanır. */
export const VISITOR_ID = /^[A-Za-z0-9_-]{22,64}$/;
/** Pencerenin açık kimliği: 16 rastgele bayt, base64url. */
const WIDGET_ID = /^[A-Za-z0-9_-]{22}$/;

/** Bir çalışma alanının açabileceği pencere sayısı (her site için bir tane yeter). */
const MAX_WIDGETS = 20;
/** Ziyaretçiye dönen en son mesaj sayısı. */
const MAX_MESSAGES = 200;

async function checkPipeline(ctx: Ctx, pipelineId: Id | undefined): Promise<void> {
  if (pipelineId === undefined) return;
  if (!isUuid(pipelineId)) throw notFound("pipeline");
  const [pipeline] = await ctx.sql`select 1 from pipelines where id = ${pipelineId} and workspace_id = ${ctx.ws.id} and archived_at is null`;
  if (!pipeline) throw notFound("pipeline");
}

/* ---------- yönetici: pencereyi açma ve ayarlama ---------- */

/** Yeni bir sohbet penceresi açar. Yerleştirme kodundaki açık kimlik burada üretilir. */
export function enableLiveChat(ws: string, input: { title: string; greeting: string; pipelineId?: Id }): Promise<Channel> {
  return inWorkspace(ws, async (ctx) => {
    requireAdmin(ctx);
    await checkPipeline(ctx, input.pipelineId);
    const [{ count }] = await ctx.sql<Array<{ count: number }>>`
      select count(*)::int as count from channels where workspace_id = ${ctx.ws.id} and kind = 'livechat' and status <> 'disconnected'`;
    if (count >= MAX_WIDGETS) throw new DataError(422, "widget_limit");
    await ctx.system(() => requireChannelRoom(ctx.sql, ctx.ws.id));
    const publicId = randomBytes(16).toString("base64url");
    const [row] = await ctx.sql<ChannelRow[]>`
      insert into channels (workspace_id, kind, name, external_account_id, status, pipeline_id, settings, connected_at, created_by)
      values (${ctx.ws.id}, 'livechat', ${input.title.trim()}, ${publicId}, 'connected', ${input.pipelineId ?? null},
              ${ctx.sql.json({ greeting: input.greeting.trim(), enabled: true })}, now(), ${ctx.user.id})
      returning id, kind, name, status, pipeline_id, last_error, last_event_at, connected_at, external_account_id, settings`;
    return toChannel(row);
  });
}

/**
 * Pencerenin başlığını, karşılama metnini ya da açık olup olmadığını değiştirir. Kapalı pencere sitede görünmez
 * ama yerleştirme kodu geçerliliğini korur: yeniden açınca aynı kod çalışır.
 */
export function updateLiveChat(ws: string, channelId: Id, input: { title?: string; greeting?: string; enabled?: boolean }): Promise<Channel> {
  return inWorkspace(ws, async (ctx) => {
    requireAdmin(ctx);
    if (!isUuid(channelId)) throw notFound("channel");
    const [current] = await ctx.sql<Array<{ name: string; settings: { greeting?: string; enabled?: boolean } | null }>>`
      select name, settings from channels
      where id = ${channelId} and workspace_id = ${ctx.ws.id} and kind = 'livechat' and not is_demo and status <> 'disconnected' for update`;
    if (!current) throw notFound("channel");
    const settings = {
      ...current.settings,
      greeting: input.greeting !== undefined ? input.greeting.trim() : (current.settings?.greeting ?? ""),
      enabled: input.enabled ?? current.settings?.enabled !== false,
    };
    const [row] = await ctx.sql<ChannelRow[]>`
      update channels set name = ${input.title !== undefined ? input.title.trim() : current.name}, settings = ${ctx.sql.json(settings)}
      where id = ${channelId}
      returning id, kind, name, status, pipeline_id, last_error, last_event_at, connected_at, external_account_id, settings`;
    return toChannel(row);
  });
}

/* ---------- ziyaretçi: herkese açık uçlar (kullanıcısız, sunucu rolü) ---------- */

type WidgetChannel = { id: Id; workspaceId: Id; pipelineId: Id | null; name: string; greeting: string; currency: string };

/** Açık kimliğe karşılık gelen, bağlı ve açık pencere. Yoksa, kaldırılmışsa ya da kapatılmışsa 404. */
async function widgetChannel(sql: Tx, publicId: string): Promise<WidgetChannel> {
  if (!WIDGET_ID.test(publicId)) throw notFound("widget");
  const [row] = await sql<WidgetChannel[]>`
    select ch.id, ch.workspace_id, ch.pipeline_id, ch.name, coalesce(ch.settings ->> 'greeting', '') as greeting, w.currency
    from channels ch join workspaces w on w.id = ch.workspace_id
    where ch.kind = 'livechat' and ch.external_account_id = ${publicId} and not ch.is_demo and ch.status = 'connected'
      and coalesce((ch.settings ->> 'enabled')::boolean, true)`;
  if (!row) throw notFound("widget");
  return row;
}

/** Pencerenin başlığı ve karşılama metni. */
export function widgetConfig(publicId: string): Promise<WidgetConfig> {
  return asService(async (sql) => {
    const channel = await widgetChannel(sql, publicId);
    return { title: channel.name, greeting: channel.greeting };
  });
}

function requireVisitor(visitorId: string): void {
  if (!VISITOR_ID.test(visitorId)) throw new DataError(422, "validation", "invalid visitor id");
}

/**
 * Ziyaretçinin konuşmasındaki son mesajlar, eskiden yeniye. Gönderilemeyen yanıtlar ve ekip içi notlar görünmez;
 * ekip üyesinin yalnız ilk adı gösterilir.
 */
async function conversationMessages(sql: Tx, channelId: Id, visitorId: string): Promise<WidgetMessage[]> {
  const rows = await sql<WidgetMessage[]>`
    select id, direction, body, author, created_at from (
      select m.id, m.direction, coalesce(m.body, '') as body, m.created_at,
        case when m.direction = 'out' then nullif(split_part(btrim(coalesce(p.full_name, '')), ' ', 1), '') end as author
      from messages m
      join conversations c on c.id = m.conversation_id
      left join profiles p on p.id = m.sender_user_id
      where c.channel_id = ${channelId} and c.external_chat_id = ${visitorId}
        and (m.direction = 'in' or m.status in ('sent', 'delivered', 'read'))
      order by m.created_at desc, m.id desc limit ${MAX_MESSAGES}) recent
    order by created_at, id`;
  return rows.map((row) => ({ ...row }));
}

/**
 * Pencere mesajlarını aralıklarla sorar. Sormak, yanıtların ziyaretçinin tarayıcısına ulaştığını gösterir ("iletildi");
 * pencere o sırada açıksa (seen) ziyaretçi yanıtı görmüştür ("okundu").
 */
export function widgetMessages(publicId: string, visitorId: string, seen: boolean): Promise<WidgetMessage[]> {
  requireVisitor(visitorId);
  return asService(async (sql) => {
    const channel = await widgetChannel(sql, publicId);
    const mine = sql`conversation_id in (select id from conversations where channel_id = ${channel.id} and external_chat_id = ${visitorId})`;
    if (seen) {
      await sql`
        update messages set status = 'read', delivered_at = coalesce(delivered_at, now()), read_at = coalesce(read_at, now())
        where direction = 'out' and status in ('sent', 'delivered') and ${mine}`;
    } else {
      await sql`update messages set status = 'delivered', delivered_at = coalesce(delivered_at, now()) where direction = 'out' and status = 'sent' and ${mine}`;
    }
    return conversationMessages(sql, channel.id, visitorId);
  });
}

/** Ad serbest metindir ve kişi adı olarak saklanır: denetim karakterleri atılır, boşluklar sadeleşir. */
const cleanName = (name: string) => name.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);

/**
 * Ziyaretçinin mesajı: konuşmayı (ilk mesajda kişiyi ve talebi de) açar, gelen kutusuna düşer.
 * messageId pencerenin ürettiği kimliktir: aynı mesaj ağ yeniden denemesiyle ikinci kez gelirse yeniden yazılmaz.
 * allowNewConversation yeni ziyaretçiler için hız sınırıdır; yalnız konuşma ilk kez açılırken sorulur.
 */
export function widgetSend(
  publicId: string,
  input: { visitorId: string; name: string; text: string; messageId?: string },
  allowNewConversation: () => boolean,
): Promise<WidgetMessage[]> {
  requireVisitor(input.visitorId);
  return asService(async (sql) => {
    const channel = await widgetChannel(sql, publicId);
    const [conversation] = await sql<Array<{ id: Id }>>`
      select id from conversations where channel_id = ${channel.id} and external_chat_id = ${input.visitorId}`;
    if (!conversation && !allowNewConversation()) throw new DataError(429, "rate_limited", "too many new conversations");
    if (conversation && input.messageId) {
      const [seen] = await sql`
        select 1 from messages where conversation_id = ${conversation.id} and direction = 'in' and external_message_id = ${input.messageId}`;
      if (seen) return conversationMessages(sql, channel.id, input.visitorId);
    }
    const name = cleanName(input.name) || fill(tr.widget.visitorName, { code: input.visitorId.replace(/[^A-Za-z0-9]/g, "").slice(0, 4).toUpperCase() });
    await ingestMessage(
      sql,
      { id: channel.workspaceId, currency: channel.currency },
      { id: channel.id, kind: "livechat", pipelineId: channel.pipelineId },
      { externalChatId: input.visitorId, contactName: name, text: input.text, externalMessageId: input.messageId ?? null },
    );
    await sql`update channels set last_event_at = now() where id = ${channel.id}`;
    return conversationMessages(sql, channel.id, input.visitorId);
  });
}
