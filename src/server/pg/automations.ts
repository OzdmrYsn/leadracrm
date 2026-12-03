// Aşamaya bağlı tetikleyiciler: tanımları ve çalıştırılmaları.
//
// Bir olay (lead bir aşamada oluşturuldu ya da bir aşamaya taşındı) o aşamadaki etkin tetikleyicileri sırayla
// çalıştırır. Gecikmesiz tetikleyici olayla aynı işlemin içinde çalışır; gecikmeli olan automation_runs tablosuna
// "queued" olarak yazılır ve süresi dolunca zamanlanmış iş (runQueued) tarafından çalıştırılır. Koşullar
// çalışma anında denetlenir: gecikme boyunca lead değiştiyse güncel hâline bakılır. Gecikmeli tetikleyici, lead
// o sırada artık aşamada değilse atlanır. Bir tetikleyicinin hatası olayı (ör. lead'in taşınmasını) geri almaz.
import { randomUUID } from "node:crypto";
import { PLAN_LIMITS } from "@/lib/plans";
import type { Automation, AutomationCondition, AutomationInput, CustomValue, Id } from "@/lib/types";
import type { Tx } from "../db";
import { DataError, isUuid, notFound } from "../errors";
import { inWorkspace, requireAdmin, type Ctx } from "./ctx";
import { planUse } from "./limits";
import { findStage, loadPipeline } from "./shared";

/** Tetikleyiciler birbirini zincirleme çalıştırabilir (A taşır, B geri taşır). Bu derinlikten sonra zincir kesilir. */
const MAX_DEPTH = 5;
/** "Aşamadaki lead'lere de uygula" ile hemen çalıştırılacak en çok lead; kalanlar sıradaki işte çalışır. */
const APPLY_NOW_LIMIT = 500;

type Row = Automation & { rrCursor: number };
type Outcome = "done" | "skipped";

const COLUMNS = (sql: Tx) => sql`id, pipeline_id, stage_id, on_event, kind, settings, conditions, delay_seconds, is_active, sort, rr_cursor`;

/** Planı otomasyona izin vermeyen çalışma alanında (Temel) tetikleyiciler çalışmaz; tanımları durur. */
export async function automationsAllowed(sql: Tx, wsId: Id): Promise<boolean> {
  return PLAN_LIMITS[(await planUse(sql, wsId)).plan]?.automations ?? true;
}

/* ---------- koşullar ---------- */

type LeadFacts = {
  id: Id;
  pipelineId: Id;
  stageId: Id;
  responsibleUserId: Id | null;
  priceMinor: number;
  custom: Record<string, CustomValue>;
  tagIds: Id[];
  sourceKind: string | null;
  sourceChannelId: Id | null;
  sourceIntakeId: Id | null;
};

async function leadFacts(sql: Tx, wsId: Id, leadId: Id): Promise<LeadFacts | null> {
  const [lead] = await sql<Array<LeadFacts & { priceMinor: number | string }>>`
    select l.id, l.pipeline_id, l.stage_id, l.responsible_user_id, l.price_minor, l.custom,
      src.kind as source_kind, src.channel_id as source_channel_id, src.intake_id as source_intake_id,
      coalesce((select array_agg(tg.tag_id) from taggings tg where tg.lead_id = l.id), '{}') as tag_ids
    from leads l left join sources src on src.id = l.source_id
    where l.id = ${leadId} and l.workspace_id = ${wsId} and l.deleted_at is null
    for update of l`;
  return lead ? { ...lead, priceMinor: Number(lead.priceMinor), custom: lead.custom ?? {} } : null;
}

/** Lead'in kaynağı, koşuldaki biçimde: "channel:<id>", "intake:<id>", "import", "manual". */
function sourceKey(lead: LeadFacts): string | null {
  if (lead.sourceChannelId) return `channel:${lead.sourceChannelId}`;
  if (lead.sourceIntakeId) return `intake:${lead.sourceIntakeId}`;
  if (lead.sourceKind === "import" || lead.sourceKind === "manual") return lead.sourceKind;
  return null;
}

const filled = (value: CustomValue | undefined) =>
  value !== undefined && value !== null && value !== "" && value !== false && !(Array.isArray(value) && value.length === 0);

const fold = (text: string) => text.trim().toLocaleLowerCase("tr");

export function conditionHolds(condition: AutomationCondition, lead: LeadFacts): boolean {
  switch (condition.kind) {
    case "tags":
      return condition.tagIds.some((id) => lead.tagIds.includes(id));
    case "no_tags":
      return lead.tagIds.length === 0;
    case "responsible":
      return condition.userIds.includes(lead.responsibleUserId ?? "none");
    case "price":
      return (condition.minMinor === null || lead.priceMinor >= condition.minMinor) && (condition.maxMinor === null || lead.priceMinor <= condition.maxMinor);
    case "source": {
      const key = sourceKey(lead);
      return key !== null && condition.sources.includes(key);
    }
    case "field": {
      const value = lead.custom[condition.fieldId];
      if (condition.op === "filled") return filled(value);
      if (condition.op === "empty") return !filled(value);
      const wanted = condition.value ?? "";
      if (Array.isArray(value)) return value.includes(wanted);
      if (typeof value === "boolean") return String(value) === wanted;
      if (typeof value === "number") return wanted.trim() !== "" && value === Number(wanted.replace(",", "."));
      return typeof value === "string" && fold(value) === fold(wanted);
    }
  }
}

/* ---------- çalıştırma ---------- */

/**
 * Olayı karşılayan tetikleyicileri çalıştırır ya da gecikmeliyse sıraya yazar. Çağıran sunucu rolünde olmalıdır:
 * tetikleyici, olayı başlatan kullanıcının göremediği kayıtlara da (ör. başkasına atanan lead) yazabilmelidir.
 */
export async function fireAutomations(
  sql: Tx,
  wsId: Id,
  event: { type: "lead_created" | "stage_entered"; leadId: Id; stageId: Id; depth?: number },
): Promise<void> {
  const depth = event.depth ?? 0;
  if (!(await automationsAllowed(sql, wsId))) return;
  const automations = await sql<Row[]>`
    select ${COLUMNS(sql)}
    from automations
    where workspace_id = ${wsId} and stage_id = ${event.stageId} and on_event in (${event.type}, 'entered_or_created') and is_active
    order by sort, created_at, id`;
  const key = `${event.type}:${randomUUID()}`;
  for (const automation of automations) {
    if (automation.delaySeconds > 0) {
      await sql`
        insert into automation_runs (workspace_id, automation_id, lead_id, dedupe_key, depth, status, run_at)
        values (${wsId}, ${automation.id}, ${event.leadId}, ${key}, ${depth}, 'queued', now() + make_interval(secs => ${automation.delaySeconds}))
        on conflict (automation_id, lead_id, dedupe_key) do nothing`;
      continue;
    }
    const [run] = await sql<Array<{ id: Id }>>`
      insert into automation_runs (workspace_id, automation_id, lead_id, dedupe_key, depth, status, started_at)
      values (${wsId}, ${automation.id}, ${event.leadId}, ${key}, ${depth}, 'running', now())
      on conflict (automation_id, lead_id, dedupe_key) do nothing
      returning id`;
    if (run) await finishRun(sql, wsId, automation, event.leadId, depth, run.id, false);
  }
}

/** Koşulları denetler, eylemi kendi kayıt noktasında çalıştırır ve sonucu kaydeder. */
async function finishRun(sql: Tx, wsId: Id, automation: Row, leadId: Id, depth: number, runId: Id, mustBeInStage: boolean): Promise<"done" | "skipped" | "failed"> {
  let status: "done" | "skipped" | "failed" = "failed";
  let error: string | null = null;
  try {
    // Kayıt noktası: tetikleyicinin veritabanı hatası yalnız kendi yazdıklarını geri alır.
    status = (await sql.savepoint(async (inner) => {
      const tx = inner as unknown as Tx;
      const lead = await leadFacts(tx, wsId, leadId);
      if (!lead) return "skipped";
      if (mustBeInStage && lead.stageId !== automation.stageId) return "skipped";
      if (!automation.conditions.every((condition) => conditionHolds(condition, lead))) return "skipped";
      return execute(tx, wsId, automation, lead, depth);
    })) as Outcome;
  } catch (problem) {
    error = problem instanceof Error ? problem.message.slice(0, 500) : "unknown error";
  }
  await sql`update automation_runs set status = ${status}, error = ${error}, finished_at = now() where id = ${runId}`;
  return status;
}

/**
 * Zamanı gelmiş sıradaki çalıştırmaları işler (zamanlanmış iş, "aşamadaki lead'lere de uygula"). Aynı anda iki
 * iş çalışsa da her çalıştırma bir kez alınır. Sunucu rolünde çağrılmalıdır.
 */
export async function runQueued(sql: Tx, options: { now?: Date; automationId?: Id; limit?: number } = {}): Promise<{ done: number; skipped: number; failed: number }> {
  const now = options.now ?? new Date();
  const runs = await sql<Array<{ id: Id; workspaceId: Id; automationId: Id; leadId: Id; depth: number }>>`
    select id, workspace_id, automation_id, lead_id, depth from automation_runs
    where status = 'queued' and run_at <= ${now} ${options.automationId ? sql`and automation_id = ${options.automationId}` : sql``}
    order by run_at, id
    limit ${options.limit ?? 200}
    for update skip locked`;
  const counts = { done: 0, skipped: 0, failed: 0 };
  const allowed = new Map<Id, boolean>();
  for (const run of runs) {
    if (!allowed.has(run.workspaceId)) allowed.set(run.workspaceId, await automationsAllowed(sql, run.workspaceId));
    const [automation] = await sql<Row[]>`select ${COLUMNS(sql)} from automations where id = ${run.automationId} and is_active`;
    if (!automation || !allowed.get(run.workspaceId)) {
      await sql`update automation_runs set status = 'skipped', finished_at = now() where id = ${run.id}`;
      counts.skipped += 1;
      continue;
    }
    await sql`update automation_runs set status = 'running', started_at = now() where id = ${run.id}`;
    counts[await finishRun(sql, run.workspaceId, automation, run.leadId, run.depth, run.id, true)] += 1;
  }
  return counts;
}

async function logByAutomation(sql: Tx, wsId: Id, leadId: Id, type: string, from: string | null, to: string | null): Promise<void> {
  await sql`
    insert into events (workspace_id, type, lead_id, actor_kind, value_before, value_after)
    values (${wsId}, ${type}, ${leadId}, 'automation', ${from === null ? null : sql.json({ text: from })}, ${to === null ? null : sql.json({ text: to })})`;
}

/** "done": bir şey değişti. "skipped": yapılacak bir şey yoktu. */
async function execute(sql: Tx, wsId: Id, automation: Row, lead: LeadFacts, depth: number): Promise<Outcome> {
  switch (automation.kind) {
    case "change_responsible": {
      const settings = automation.settings;
      const wanted = settings.mode === "user" ? [settings.userId] : settings.userIds;
      const members = await sql<Array<{ id: Id; name: string }>>`
        select p.id, p.full_name as name from workspace_members m join profiles p on p.id = m.user_id
        where m.workspace_id = ${wsId} and m.is_active and m.user_id in ${sql(wanted.filter(isUuid))}`;
      // Listedeki sıra korunur; artık üye olmayan ya da pasif kullanıcılar atlanır.
      const candidates = wanted.map((id) => members.find((member) => member.id === id)).filter((member) => member !== undefined);
      if (candidates.length === 0) return "skipped";
      let target = candidates[0];
      if (settings.mode === "round_robin") {
        // Sırayla dağıtım yalnız sahipsiz lead'lere uygulanır: elle atanmış bir lead'i başkasına vermez.
        if (lead.responsibleUserId !== null) return "skipped";
        // İmleç tek sorguda artırılıp okunur: iki lead aynı anda gelse de aynı kişiye düşmez.
        const [{ rrCursor }] = await sql<Array<{ rrCursor: number }>>`
          update automations set rr_cursor = rr_cursor + 1 where id = ${automation.id} returning rr_cursor`;
        target = candidates[(rrCursor - 1) % candidates.length];
      }
      if (lead.responsibleUserId === target.id) return "skipped";
      await sql`update leads set responsible_user_id = ${target.id}, updated_at = now() where id = ${lead.id}`;
      await sql`update conversations set assigned_user_id = ${target.id} where lead_id = ${lead.id} and assigned_user_id is null`;
      await logByAutomation(sql, wsId, lead.id, "responsible_changed", null, target.name);
      return "done";
    }
    case "add_task": {
      const settings = automation.settings;
      const [type] = await sql<Array<{ id: Id; name: string }>>`select id, name from task_types where id = ${settings.typeId} and workspace_id = ${wsId}`;
      if (!type) return "skipped";
      let responsible = settings.responsible === "lead" ? lead.responsibleUserId : settings.responsible;
      if (responsible !== null) {
        const [member] = await sql`select 1 from workspace_members where workspace_id = ${wsId} and user_id = ${responsible} and is_active`;
        if (!member) responsible = null;
      }
      await sql`
        insert into tasks (workspace_id, lead_id, task_type_id, text, due_at, responsible_user_id)
        values (${wsId}, ${lead.id}, ${type.id}, ${settings.text}, now() + make_interval(mins => ${settings.dueInMinutes}), ${responsible})`;
      await logByAutomation(sql, wsId, lead.id, "task_added", null, settings.text || type.name);
      return "done";
    }
    case "change_stage": {
      const [target] = await sql<Array<{ id: Id; name: string; pipelineId: Id; kind: string }>>`
        select id, name, pipeline_id, kind from stages where id = ${automation.settings.stageId} and workspace_id = ${wsId}`;
      if (!target || target.pipelineId !== lead.pipelineId || target.kind === "incoming" || target.id === lead.stageId) return "skipped";
      const [from] = await sql<Array<{ name: string }>>`select name from stages where id = ${lead.stageId}`;
      await sql`update leads set stage_id = ${target.id}, updated_at = now() where id = ${lead.id}`;
      await logByAutomation(sql, wsId, lead.id, "stage_changed", from?.name ?? null, target.name);
      // Yeni aşamanın tetikleyicileri de çalışır; zincir belirli bir derinlikte kesilir.
      if (depth < MAX_DEPTH) await fireAutomations(sql, wsId, { type: "stage_entered", leadId: lead.id, stageId: target.id, depth: depth + 1 });
      return "done";
    }
    case "edit_tags": {
      const { add, remove } = automation.settings;
      const valid = add.filter(isUuid);
      const tags = valid.length
        ? await sql<Array<{ id: Id }>>`select id from tags where workspace_id = ${wsId} and entity_type = 'lead' and id in ${sql(valid)}`
        : [];
      let changed = 0;
      for (const tag of tags) {
        const inserted = await sql`
          insert into taggings (workspace_id, tag_id, lead_id) values (${wsId}, ${tag.id}, ${lead.id})
          on conflict (tag_id, lead_id) where lead_id is not null do nothing returning id`;
        changed += inserted.length;
      }
      const drop = remove.filter(isUuid);
      if (drop.length > 0) {
        const deleted = await sql`delete from taggings where lead_id = ${lead.id} and tag_id in ${sql(drop)} returning id`;
        changed += deleted.length;
      }
      if (changed === 0) return "skipped";
      await sql`update leads set updated_at = now() where id = ${lead.id}`;
      return "done";
    }
  }
}

/* ---------- tanımlar ---------- */

async function rows(ctx: Ctx, where: ReturnType<Ctx["sql"]>): Promise<Automation[]> {
  const list = await ctx.sql<Row[]>`
    select ${COLUMNS(ctx.sql)}
    from automations where workspace_id = ${ctx.ws.id} ${where}
    order by sort, created_at, id`;
  return list.map((row) => {
    const { rrCursor, ...automation } = row;
    void rrCursor;
    return { ...automation, conditions: automation.conditions ?? [] } as Automation;
  });
}

async function findAutomation(ctx: Ctx, automationId: Id): Promise<Automation> {
  if (!isUuid(automationId)) throw notFound("automation");
  const [automation] = await rows(ctx, ctx.sql`and id = ${automationId}`);
  if (!automation) throw notFound("automation");
  return automation;
}

/** Ayarların ve koşulların bu çalışma alanındaki kayıtları gösterdiğini doğrular. Başka kiracının kimliği "bulunamadı" sayılır. */
async function checkSettings(ctx: Ctx, pipelineId: Id, action: AutomationInput): Promise<void> {
  const { sql, ws } = ctx;
  const members = async (ids: Id[]) => {
    if (ids.some((id) => !isUuid(id))) throw notFound("user");
    const found = await sql`select 1 from workspace_members where workspace_id = ${ws.id} and is_active and user_id in ${sql(ids)}`;
    if (found.length !== new Set(ids).size) throw notFound("user");
  };
  const tags = async (ids: Id[]) => {
    const unique = [...new Set(ids)];
    if (unique.some((id) => !isUuid(id))) throw notFound("tag");
    const found = await sql`select 1 from tags where workspace_id = ${ws.id} and entity_type = 'lead' and id in ${sql(unique)}`;
    if (found.length !== unique.length) throw notFound("tag");
  };
  switch (action.kind) {
    case "change_responsible":
      await members(action.settings.mode === "user" ? [action.settings.userId] : action.settings.userIds);
      break;
    case "add_task": {
      if (!isUuid(action.settings.typeId)) throw notFound("task type");
      const [type] = await sql`select 1 from task_types where id = ${action.settings.typeId} and workspace_id = ${ws.id}`;
      if (!type) throw notFound("task type");
      if (action.settings.responsible !== "lead") await members([action.settings.responsible]);
      break;
    }
    case "change_stage": {
      const target = await findStage(ctx, action.settings.stageId);
      if (target.pipelineId !== pipelineId) throw new DataError(422, "invalid_stage", "target stage belongs to another pipeline");
      if (target.kind === "incoming") throw new DataError(422, "invalid_stage", "cannot move into the incoming stage");
      if (target.id === action.stageId) throw new DataError(422, "invalid_stage", "target stage is the trigger's own stage");
      break;
    }
    case "edit_tags": {
      const ids = [...action.settings.add, ...action.settings.remove];
      if (ids.length === 0) throw new DataError(422, "validation", "no tags selected");
      await tags(ids);
      break;
    }
  }

  for (const condition of action.conditions ?? []) {
    switch (condition.kind) {
      case "tags":
        await tags(condition.tagIds);
        break;
      case "responsible": {
        const people = condition.userIds.filter((id) => id !== "none");
        if (people.length > 0) await members(people);
        break;
      }
      case "price":
        if (condition.minMinor === null && condition.maxMinor === null) throw new DataError(422, "validation", "price condition needs a bound");
        if (condition.minMinor !== null && condition.maxMinor !== null && condition.minMinor > condition.maxMinor) {
          throw new DataError(422, "validation", "price minimum is above the maximum");
        }
        break;
      case "source": {
        for (const key of condition.sources) {
          if (key === "manual" || key === "import") continue;
          const [kind, id] = key.split(":");
          if (!isUuid(id ?? "") || (kind !== "channel" && kind !== "intake")) throw notFound("source");
          const [found] = kind === "channel"
            ? await sql`select 1 from channels where id = ${id} and workspace_id = ${ws.id}`
            : await sql`select 1 from lead_intakes where id = ${id} and workspace_id = ${ws.id}`;
          if (!found) throw notFound("source");
        }
        break;
      }
      case "field": {
        if (!isUuid(condition.fieldId)) throw notFound("field");
        const [field] = await sql<Array<{ type: string; options: Array<{ id: Id }> }>>`
          select type, coalesce((select jsonb_agg(jsonb_build_object('id', o.id)) from custom_field_options o where o.field_id = f.id), '[]'::jsonb) as options
          from custom_fields f where f.id = ${condition.fieldId} and f.workspace_id = ${ws.id} and f.entity_type = 'lead'`;
        if (!field) throw notFound("field");
        if (condition.op === "is") {
          const value = condition.value ?? "";
          if (value === "") throw new DataError(422, "validation", "the field condition needs a value");
          if ((field.type === "select" || field.type === "multiselect") && !field.options.some((option) => option.id === value)) throw notFound("option");
          if (field.type === "checkbox" && value !== "true" && value !== "false") throw new DataError(422, "validation", "checkbox value must be true or false");
        }
        break;
      }
      case "no_tags":
        break;
    }
  }
}

/** "Aşamadaki lead'lere de uygula": aşamadaki her lead için bir çalıştırma sıraya yazılır; gecikmesizse hemen çalışır. */
async function applyToExisting(ctx: Ctx, automation: Automation): Promise<void> {
  const key = `existing:${randomUUID()}`;
  await ctx.system(async () => {
    await ctx.sql`
      insert into automation_runs (workspace_id, automation_id, lead_id, dedupe_key, status, run_at)
      select ${ctx.ws.id}, ${automation.id}, l.id, ${key}, 'queued', now() + make_interval(secs => ${automation.delaySeconds})
      from leads l where l.workspace_id = ${ctx.ws.id} and l.stage_id = ${automation.stageId} and l.deleted_at is null
      on conflict (automation_id, lead_id, dedupe_key) do nothing`;
    if (automation.delaySeconds === 0) await runQueued(ctx.sql, { automationId: automation.id, limit: APPLY_NOW_LIMIT });
  });
}

export function listAutomations(ws: string, pipelineId?: Id): Promise<Automation[]> {
  return inWorkspace(ws, async (ctx) => {
    const pipeline = await loadPipeline(ctx, pipelineId);
    return rows(ctx, ctx.sql`and pipeline_id = ${pipeline.id}`);
  });
}

async function requireAutomationPlan(ctx: Ctx): Promise<void> {
  if (!(await automationsAllowed(ctx.sql, ctx.ws.id))) throw new DataError(402, "plan_automations", "automations are not included in this plan");
}

export function createAutomation(ws: string, input: AutomationInput): Promise<Automation> {
  return inWorkspace(ws, async (ctx) => {
    requireAdmin(ctx);
    await requireAutomationPlan(ctx);
    return insertAutomation(ctx, input);
  });
}

/** Tetikleyiciyi denetleyip kaydeder. Yönetici ve plan denetimi çağırandadır. */
export async function insertAutomation(ctx: Ctx, input: AutomationInput): Promise<Automation> {
  const stage = await findStage(ctx, input.stageId);
  if (stage.kind === "incoming" && input.onEvent !== "lead_created") throw new DataError(422, "validation", "leads cannot be moved into the incoming stage");
  await checkSettings(ctx, stage.pipelineId, input);
  const [{ sort }] = await ctx.sql<Array<{ sort: number }>>`
    select coalesce(max(sort), 0) + 10 as sort from automations where stage_id = ${stage.id}`;
  const [created] = await ctx.sql<Array<{ id: Id }>>`
    insert into automations (workspace_id, pipeline_id, stage_id, kind, on_event, settings, conditions, delay_seconds, sort, is_active, created_by)
    values (${ctx.ws.id}, ${stage.pipelineId}, ${stage.id}, ${input.kind}, ${input.onEvent}, ${ctx.sql.json(input.settings)},
            ${ctx.sql.json(input.conditions ?? [])}, ${input.delaySeconds ?? 0}, ${sort}, ${input.isActive ?? true}, ${ctx.user.id})
    returning id`;
  const automation = await findAutomation(ctx, created.id);
  if (input.applyToExisting && automation.isActive) await applyToExisting(ctx, automation);
  return automation;
}

/** Ayarlar değişirse tür de birlikte gönderilir; yalnız aç/kapat için isActive yeterlidir. */
export function updateAutomation(ws: string, automationId: Id, input: Partial<AutomationInput>): Promise<Automation> {
  return inWorkspace(ws, async (ctx) => {
    requireAdmin(ctx);
    const current = await findAutomation(ctx, automationId);
    const next = { ...current, ...input } as Automation & AutomationInput;
    // Kapatmak her planda serbesttir; açmak ve değiştirmek otomasyonlu plan ister.
    if (!(input.isActive === false && Object.keys(input).length === 1)) await requireAutomationPlan(ctx);
    if (input.stageId !== undefined && input.stageId !== current.stageId) {
      const stage = await findStage(ctx, input.stageId);
      if (stage.pipelineId !== current.pipelineId) throw new DataError(422, "invalid_stage", "stage belongs to another pipeline");
    }
    if (input.kind !== undefined || input.settings !== undefined || input.stageId !== undefined || input.conditions !== undefined) {
      await checkSettings(ctx, current.pipelineId, next);
    }
    await ctx.sql`
      update automations set stage_id = ${next.stageId}, kind = ${next.kind}, on_event = ${next.onEvent},
        settings = ${ctx.sql.json(next.settings)}, conditions = ${ctx.sql.json(next.conditions ?? [])},
        delay_seconds = ${next.delaySeconds ?? 0}, is_active = ${next.isActive}, updated_at = now()
      where id = ${current.id}`;
    const automation = await findAutomation(ctx, current.id);
    if (input.applyToExisting && automation.isActive) await applyToExisting(ctx, automation);
    return automation;
  });
}

export function deleteAutomation(ws: string, automationId: Id): Promise<void> {
  return inWorkspace(ws, async (ctx) => {
    requireAdmin(ctx);
    const automation = await findAutomation(ctx, automationId);
    await ctx.sql`delete from automations where id = ${automation.id}`;
  });
}

