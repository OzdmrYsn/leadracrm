// İlk kurulum listesi: yeni çalışma alanında yöneticiye kalan adımlar. Her adım gerçek veriden okunur (işaret
// saklanmaz): ana panoya aşama yazıldı mı, kaynak bağlandı mı, ekipte ikinci kişi ya da bekleyen davet var mı, otomasyon kuruldu mu, lead var mı.
import type { SetupProgress } from "@/lib/types";
import { inWorkspace, requireAdmin } from "./ctx";

export function setupProgress(ws: string): Promise<SetupProgress> {
  return inWorkspace(ws, async (ctx) => {
    requireAdmin(ctx);
    const id = ctx.ws.id;
    const [row] = await ctx.sql<Array<SetupProgress>>`
      select
        exists (select 1 from stages s join pipelines p on p.id = s.pipeline_id
          where p.workspace_id = ${id} and p.is_main and s.kind = 'open') as "pipeline",
        exists (select 1 from channels where workspace_id = ${id} and status <> 'disconnected')
          or exists (select 1 from lead_intakes where workspace_id = ${id}) as "source",
        (select count(*) from workspace_members where workspace_id = ${id} and is_active) > 1
          or exists (select 1 from invitations where workspace_id = ${id} and status = 'pending') as "team",
        exists (select 1 from automations where workspace_id = ${id}) as "automation",
        exists (select 1 from leads where workspace_id = ${id} and deleted_at is null) as "lead"`;
    return { pipeline: row.pipeline, source: row.source, team: row.team, automation: row.automation, lead: row.lead };
  });
}
