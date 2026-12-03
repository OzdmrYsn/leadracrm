// Lead'in nereden geldiği: bir kanal, bir lead kapısı (form, tablo, API), içe aktarma ya da elle ekleme.
// Kanal ve kapı başına tek kaynak kaydı vardır; ilk lead geldiğinde açılır. Kanal ya da kapı silinse de kayıt
// adıyla kalır, böylece eski lead'lerin kaynağı kaybolmaz. Ekleme yönetici yetkisi ister: çağıran sunucu
// rolünde olmalıdır (kanal bildirimi, lead kapısı, ctx.system).
import type { ChannelKind, Id } from "@/lib/types";
import type { Tx } from "../db";
import { inWorkspace } from "./ctx";

export type SourceOf = { channelId: Id } | { intakeId: Id } | { kind: "import"; name: string };

export async function ensureSource(sql: Tx, wsId: Id, of: SourceOf): Promise<Id | null> {
  if ("channelId" in of) {
    await sql`
      insert into sources (workspace_id, kind, name, channel_id)
      select workspace_id, case when kind = 'livechat' then 'chat_button' else 'channel' end, name, id
      from channels where id = ${of.channelId} and workspace_id = ${wsId}
      on conflict (channel_id) where channel_id is not null do nothing`;
    const [row] = await sql<Array<{ id: Id }>>`select id from sources where channel_id = ${of.channelId} and workspace_id = ${wsId}`;
    return row?.id ?? null;
  }
  if ("intakeId" in of) {
    await sql`
      insert into sources (workspace_id, kind, name, intake_id)
      select workspace_id, case kind when 'form' then 'webform' when 'google_sheets' then 'google_sheets' else 'api' end, name, id
      from lead_intakes where id = ${of.intakeId} and workspace_id = ${wsId}
      on conflict (intake_id) where intake_id is not null do nothing`;
    const [row] = await sql<Array<{ id: Id }>>`select id from sources where intake_id = ${of.intakeId} and workspace_id = ${wsId}`;
    return row?.id ?? null;
  }
  const name = of.name.trim().slice(0, 120) || "CSV";
  await sql`
    insert into sources (workspace_id, kind, name) values (${wsId}, 'import', ${name})
    on conflict (workspace_id, name) where kind = 'import' do nothing`;
  const [row] = await sql<Array<{ id: Id }>>`select id from sources where workspace_id = ${wsId} and kind = 'import' and name = ${name}`;
  return row?.id ?? null;
}

/** Elle eklenen lead'lerin kaynağı: çalışma alanı açılırken oluşturulur, üyeler okuyabilir. */
export function manualSource(sql: Tx, wsId: Id) {
  return sql`(select id from sources where workspace_id = ${wsId} and kind = 'manual' limit 1)`;
}

export type SourceOption = { key: string; name: string; channelKind: ChannelKind | null };

/**
 * Tetikleyici koşulunda seçilebilen kaynaklar: bağlı kanallar, bağlantısı kesilmiş ama lead getirmiş kanallar (eski
 * lead'ler hâlâ onlardan gelmiş sayılır) ve lead kapıları. Dosyadan aktarma ve elle ekleme istemcide eklenir.
 */
export function listSourceOptions(ws: string): Promise<SourceOption[]> {
  return inWorkspace(ws, async (ctx) => {
    return ctx.sql<SourceOption[]>`
      select key, name, channel_kind from (
        select 'channel:' || c.id as key, c.name, c.kind as channel_kind, 0 as grp from channels c
        where c.workspace_id = ${ctx.ws.id} and (c.status <> 'disconnected' or exists (select 1 from sources s where s.channel_id = c.id))
        union all
        select 'intake:' || i.id, i.name, null, 1 from lead_intakes i where i.workspace_id = ${ctx.ws.id}
      ) options
      order by grp, name, key`;
  });
}

