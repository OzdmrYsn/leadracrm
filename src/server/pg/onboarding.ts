// İlk giriş soruları: yönetici yanıtlar ya da geçer; isterse hazır ayarlarla başlar.
import { tr } from "@/i18n/tr";
import { readyTriggerStages, type Onboarding, type OnboardingAnswers, type OnboardingResult, type StartChoice } from "@/lib/onboarding";
import type { Id } from "@/lib/types";
import { DataError } from "../errors";
import { automationsAllowed, insertAutomation } from "./automations";
import { inWorkspace, requireAdmin, type Ctx } from "./ctx";
import { appendStages } from "./pipelines";
import { loadPipeline, openStages } from "./shared";

export async function onboardingOf(ctx: Ctx): Promise<Onboarding> {
  const [row] = await ctx.sql<Array<{ onboarding: OnboardingAnswers | null; onboardedAt: string | null }>>`
    select onboarding, onboarded_at from workspaces where id = ${ctx.ws.id}`;
  return { pending: row !== undefined && row.onboardedAt === null, answers: row?.onboarding ?? null };
}

/**
 * Yanıtları kaydeder ve soruları kapatır; bir kez yapılır. start "ready" ise: pano boşsa sektörün aşamaları eklenir,
 * planda otomasyon varsa ilk dönüş ve teklif takibi görevleri kurulur (otomasyonlardaki tariflerle aynı). Panoda zaten
 * aşama varsa aşamalara dokunulmaz. start null: sorular geçildi.
 */
export function finishOnboarding(ws: string, input: { answers: OnboardingAnswers | null; start: StartChoice | null }): Promise<OnboardingResult> {
  return inWorkspace(ws, async (ctx) => {
    requireAdmin(ctx);
    const [row] = await ctx.sql<Array<{ onboardedAt: string | null }>>`
      select onboarded_at from workspaces where id = ${ctx.ws.id} for update`;
    if (row?.onboardedAt !== null) throw new DataError(409, "onboarding_done");
    await ctx.sql`
      update workspaces set onboarding = ${input.answers ? ctx.sql.json(input.answers) : null}, onboarded_at = now() where id = ${ctx.ws.id}`;
    if (input.start !== "ready") return { stages: 0, automations: 0 };

    const pipeline = await loadPipeline(ctx);
    let stages = 0;
    if (openStages(pipeline).length === 0) {
      const names = tr.onboarding.presets[input.answers?.sector ?? "other"];
      await appendStages(ctx, pipeline, names);
      stages = names.length;
    }
    if (!(await automationsAllowed(ctx.sql, ctx.ws.id))) return { stages, automations: 0 };

    const [followUp] = await ctx.sql<Array<{ id: Id }>>`
      select id from task_types where workspace_id = ${ctx.ws.id} order by (lower(name) = 'takip') desc, sort, created_at limit 1`;
    if (!followUp) return { stages, automations: 0 };
    const open = openStages(await loadPipeline(ctx, pipeline.id));
    const byName = new Map(open.map((stage) => [stage.name, stage.id]));
    const { first, offer } = readyTriggerStages(open.map((stage) => stage.name));
    const recipes = tr.automations.recipes;
    const tasks: Array<[string | null, string, number]> = [
      [first, recipes.first_reply.task, 60],
      [offer, recipes.offer_follow_up.task, 1440],
    ];
    let automations = 0;
    for (const [stageName, text, dueInMinutes] of tasks) {
      const stageId = stageName === null ? undefined : byName.get(stageName);
      if (!stageId) continue;
      await insertAutomation(ctx, { stageId, onEvent: "stage_entered", kind: "add_task", settings: { typeId: followUp.id, text, dueInMinutes, responsible: "lead" } });
      automations += 1;
    }
    return { stages, automations };
  });
}
