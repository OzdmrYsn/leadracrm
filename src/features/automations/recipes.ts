import type { Messages } from "@/i18n/tr";
import { fold } from "@/lib/text";
import type { Automation, AutomationInput, Pipeline, Session, Stage } from "@/lib/types";

export type RecipeKey = "first_reply" | "round_robin" | "offer_follow_up" | "won_thanks";

/** Hazır tarif: hangi aşamaya hangi tetikleyicinin kurulacağı. Pencere bu değerlerle dolu açılır; kullanıcı değiştirebilir. */
export type Recipe = { key: RecipeKey; stage: Stage; preset: AutomationInput };

/**
 * Pipeline'ın aşamalarına göre hazır tarifler. Aşama adları kullanıcınındır; "teklif" adında bir aşama yoksa takip tarifi
 * son açık aşamaya kurulur. Kurulamayan tarif (ör. görev türü yok) listeye girmez.
 */
export function recipesFor(pipeline: Pipeline, session: Session, t: Messages): Recipe[] {
  const r = t.automations.recipes;
  const stages = pipeline.stages.slice().sort((a, b) => a.sort - b.sort);
  const open = stages.filter((stage) => stage.kind === "open");
  const incoming = stages.find((stage) => stage.kind === "incoming");
  const won = stages.find((stage) => stage.kind === "won");
  const followUp = session.taskTypes.find((type) => fold(type.name) === fold("Takip")) ?? session.taskTypes[0];
  const offer = open.find((stage) => fold(stage.name).includes(fold("teklif"))) ?? (open.length > 1 ? open[open.length - 1] : undefined);
  const task = (stage: Stage, key: RecipeKey, text: string, dueInMinutes: number): Recipe | null =>
    followUp
      ? { key, stage, preset: { stageId: stage.id, onEvent: "stage_entered", kind: "add_task", settings: { typeId: followUp.id, text, dueInMinutes, responsible: "lead" } } }
      : null;

  const list: Array<Recipe | null> = [
    open[0] ? task(open[0], "first_reply", r.first_reply.task, 60) : null,
    incoming && session.users.length > 0
      ? {
          key: "round_robin",
          stage: incoming,
          preset: { stageId: incoming.id, onEvent: "lead_created", kind: "change_responsible", settings: { mode: "round_robin", userIds: session.users.map((user) => user.id) } },
        }
      : null,
    offer && offer.id !== open[0]?.id ? task(offer, "offer_follow_up", r.offer_follow_up.task, 1440) : null,
    won ? task(won, "won_thanks", r.won_thanks.task, 1440) : null,
  ];
  return list.filter((item): item is Recipe => item !== null);
}

/** Tarif bu pipeline'da zaten kurulu mu: aynı aşama, olay ve eylem (görevde aynı metin, dağıtımda aynı kip). */
export function isInstalled(recipe: Recipe, automations: Automation[]): boolean {
  const preset = recipe.preset;
  return automations.some((item) => {
    if (item.stageId !== preset.stageId || item.onEvent !== preset.onEvent || item.kind !== preset.kind) return false;
    if (item.kind === "add_task" && preset.kind === "add_task") return fold(item.settings.text) === fold(preset.settings.text);
    if (item.kind === "change_responsible" && preset.kind === "change_responsible") return item.settings.mode === preset.settings.mode;
    return true;
  });
}
