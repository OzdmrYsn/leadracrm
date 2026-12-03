// Plan sınırları: lead sayısı (koltuk başına), mesajlaşma kanalı sayısı ve otomasyonlar. Sınır yalnız kullanıcının
// kendi eylemiyle eklenen kayıtlarda uygulanır (elle lead, içe aktarma, kanal bağlama). Kanaldan, formdan ya da
// tablodan gelen lead hiçbir zaman geri çevrilmez: müşterinin mesajı kaybolmamalı.
import { TRIAL_SEATS } from "@/lib/billing";
import { PLAN_LIMITS, type PlanKey } from "@/lib/plans";
import type { Id } from "@/lib/types";
import type { Tx } from "../db";
import { DataError } from "../errors";

export type PlanUse = { plan: PlanKey; seats: number };

export async function planUse(sql: Tx, wsId: Id): Promise<PlanUse> {
  const [row] = await sql<Array<{ plan: PlanKey; seats: number }>>`select plan, seats from subscriptions where workspace_id = ${wsId}`;
  return { plan: row?.plan ?? "trial", seats: row?.seats ?? TRIAL_SEATS };
}

/** Planın lead sınırı (çalışma alanının tamamı için); null sınırsız. */
export function leadLimit(use: PlanUse): number | null {
  const perSeat = PLAN_LIMITS[use.plan]?.leadsPerSeat ?? null;
  return perSeat === null ? null : perSeat * Math.max(1, use.seats);
}

export async function leadCount(sql: Tx, wsId: Id): Promise<number> {
  const [{ count }] = await sql<Array<{ count: number }>>`select count(*)::int as count from leads where workspace_id = ${wsId} and deleted_at is null`;
  return count;
}

/** Bağlı mesajlaşma kanalları (örnek verinin kanalları ve bağlantısı kesilenler sayılmaz). except: yeniden bağlanan kanal. */
export async function channelCount(sql: Tx, wsId: Id, except: Id | null = null): Promise<number> {
  const [{ count }] = await sql<Array<{ count: number }>>`
    select count(*)::int as count from channels
    where workspace_id = ${wsId} and not is_demo and status <> 'disconnected' and (${except}::uuid is null or id <> ${except}::uuid)`;
  return count;
}

/** Elle ya da içe aktarmayla adding kadar lead eklenecek: plan sınırı aşılıyorsa 402. */
export async function requireLeadRoom(sql: Tx, wsId: Id, adding: number): Promise<void> {
  const limit = leadLimit(await planUse(sql, wsId));
  if (limit === null) return;
  if ((await leadCount(sql, wsId)) + adding > limit) throw new DataError(402, "plan_leads", `the plan allows ${limit} leads`);
}

/** Yeni bir mesajlaşma kanalı bağlanacak: plan sınırı doluysa 402. */
export async function requireChannelRoom(sql: Tx, wsId: Id, except: Id | null = null): Promise<void> {
  const limit = PLAN_LIMITS[(await planUse(sql, wsId)).plan]?.channels ?? null;
  if (limit === null) return;
  if ((await channelCount(sql, wsId, except)) >= limit) throw new DataError(402, "plan_channels", `the plan allows ${limit} channels`);
}

/**
 * Plan ya da koltuk değişmeden önce: şu anki kullanım yeni sınırlara sığmıyorsa 409. Otomasyonlar engel değildir;
 * otomasyonsuz plana geçilince tetikleyiciler yerinde kalır ama çalışmaz.
 */
export async function requireFits(sql: Tx, wsId: Id, next: PlanUse): Promise<void> {
  const limit = leadLimit(next);
  if (limit !== null && (await leadCount(sql, wsId)) > limit) throw new DataError(409, "plan_leads_over", `more than ${limit} leads`);
  const channels = PLAN_LIMITS[next.plan]?.channels ?? null;
  if (channels !== null && (await channelCount(sql, wsId)) > channels) throw new DataError(409, "plan_channels_over", `more than ${channels} channels`);
}
