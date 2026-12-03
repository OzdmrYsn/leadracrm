"use client";

import { Fragment, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { Check, Ellipsis, FileText, TriangleAlert, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Notice } from "@/components/ui/feedback";
import { Dialog } from "@/components/ui/overlay";
import { ChannelIcon } from "@/features/chat/channel-icon";
import { BRAND_MARKS } from "@/features/sources/brand-marks";
import { fill, useI18n } from "@/i18n";
import { errorText } from "@/lib/errors";
import { useFinishOnboarding } from "@/lib/hooks";
import {
  CHANNEL_CHOICES,
  EMPTY_ANSWERS,
  isEmptyAnswers,
  readyTriggerStages,
  REASONS,
  ROLES,
  SECTORS,
  TEAM_SIZES,
  type ChannelChoice,
  type OnboardingAnswers,
  type StartChoice,
} from "@/lib/onboarding";
import { PLAN_LIMITS } from "@/lib/plans";
import type { Session, StageKind } from "@/lib/types";

const STEPS = ["teamSize", "reasons", "sector", "channels", "start"] as const;

/**
 * İlk giriş soruları (yalnız yönetici, bir kez): ekip büyüklüğü, neden, sektör ve rol, kanallar; sonunda hazır ayarlarla
 * ya da kendi kurulumuyla başlama seçimi. Her soru boş geçilebilir; pencereyi kapatmak soruları geçmek demektir.
 */
export function OnboardingDialog({ ws, session }: { ws: string; session: Session }) {
  const { t } = useI18n();
  const o = t.onboarding;
  const router = useRouter();
  const finish = useFinishOnboarding(ws);
  const [open, setOpen] = useState(true);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<OnboardingAnswers>(EMPTY_ANSWERS);
  const [error, setError] = useState<string | null>(null);
  // Odak sorunun başlığındadır: açılışta ve adım değişince ekran okuyucu önce soruyu okur.
  const heading = useRef<HTMLElement | null>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step]);

  const set = <K extends "teamSize" | "sector" | "role">(key: K, value: OnboardingAnswers[K]) => setAnswers((current) => ({ ...current, [key]: value }));
  const toggle = <K extends "reasons" | "channels">(key: K, value: OnboardingAnswers[K][number]) =>
    setAnswers((current) => {
      const list: string[] = current[key];
      return { ...current, [key]: list.includes(value) ? list.filter((item) => item !== value) : [...list, value] };
    });

  function go(next: number) {
    moved.current = true;
    setError(null);
    setStep(next);
  }

  function submit(start: StartChoice | null) {
    if (finish.isPending) return;
    setError(null);
    finish.mutateAsync({ answers: isEmptyAnswers(answers) ? null : answers, start }).then(
      () => {
        setOpen(false);
        if (start !== null) router.push(`/w/${ws}/pipelines`);
      },
      (problem: unknown) => setError(errorText(problem, t)),
    );
  }
  const pending = finish.isPending ? finish.variables?.start : undefined;
  const current = STEPS[step];

  return (
    <Dialog
      title={o.title}
      description={o.description}
      closeLabel={o.close}
      open={open}
      onOpenChange={(next) => {
        if (!next) submit(null);
      }}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        heading.current?.focus();
      }}
      wide
      footer={
        <>
          <Button variant="ghost" className="mr-auto" loading={pending === null} onClick={() => submit(null)}>
            {o.skip}
          </Button>
          {step > 0 ? (
            <Button variant="secondary" onClick={() => go(step - 1)}>
              {o.back}
            </Button>
          ) : null}
          {step < STEPS.length - 1 ? (
            <Button variant="primary" onClick={() => go(step + 1)}>
              {o.next}
            </Button>
          ) : null}
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {/* Adımlar bir sıradır: kaçıncı adımda olunduğu yazıyla ve parçalı çubukla gösterilir. */}
        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium text-muted tabular-nums">{fill(o.stepOf, { n: step + 1, total: STEPS.length })}</p>
          <div aria-hidden className="flex gap-1">
            {STEPS.map((key, index) => (
              <span key={key} className={cn("h-1.5 flex-1 rounded-pill transition-colors", index <= step ? "bg-accent-bright" : "bg-surface-strong")} />
            ))}
          </div>
        </div>
        {error ? (
          <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
            {error}
          </Notice>
        ) : null}

        {current === "teamSize" ? (
          <Question legend={o.teamSize.legend} focusRef={heading}>
            <div className="grid gap-2 sm:grid-cols-3">
              {TEAM_SIZES.map((size) => (
                <Choice key={size} type="radio" name="onboarding-team" checked={answers.teamSize === size} onChange={() => set("teamSize", size)}>
                  {o.teamSize.options[size]}
                </Choice>
              ))}
            </div>
          </Question>
        ) : current === "reasons" ? (
          <Question legend={o.reasons.legend} hint={o.multiHint} focusRef={heading}>
            <div className="grid gap-2 sm:grid-cols-2">
              {REASONS.map((reason) => (
                <Choice key={reason} type="checkbox" name="onboarding-reasons" checked={answers.reasons.includes(reason)} onChange={() => toggle("reasons", reason)}>
                  {o.reasons.options[reason]}
                </Choice>
              ))}
            </div>
          </Question>
        ) : current === "sector" ? (
          <div className="flex flex-col gap-6">
            <Question legend={o.sector.legend} focusRef={heading}>
              <div className="grid gap-2 sm:grid-cols-3">
                {SECTORS.map((sector) => (
                  <Choice key={sector} type="radio" name="onboarding-sector" checked={answers.sector === sector} onChange={() => set("sector", sector)}>
                    {o.sector.options[sector]}
                  </Choice>
                ))}
              </div>
            </Question>
            <Question legend={o.role.legend}>
              <div className="grid gap-2 sm:grid-cols-3">
                {ROLES.map((role) => (
                  <Choice key={role} type="radio" name="onboarding-role" checked={answers.role === role} onChange={() => set("role", role)}>
                    {o.role.options[role]}
                  </Choice>
                ))}
              </div>
            </Question>
          </div>
        ) : current === "channels" ? (
          <Question legend={o.channels.legend} hint={`${o.multiHint} ${o.channels.hint}`} focusRef={heading}>
            <div className="grid gap-2 sm:grid-cols-3">
              {CHANNEL_CHOICES.map((choice) => (
                <Choice
                  key={choice}
                  type="checkbox"
                  name="onboarding-channels"
                  checked={answers.channels.includes(choice)}
                  onChange={() => toggle("channels", choice)}
                  icon={<ChoiceIcon choice={choice} />}
                >
                  {o.channels.options[choice]}
                </Choice>
              ))}
            </div>
          </Question>
        ) : (
          <StartStep session={session} answers={answers} pending={pending} focusRef={heading} onStart={submit} />
        )}
      </div>
    </Dialog>
  );
}

/** Son adım: hazır ayarların neyi kuracağı önceden gösterilir; kullanıcı onunla ya da kendi kurulumuyla başlar. */
function StartStep({
  session,
  answers,
  pending,
  focusRef,
  onStart,
}: {
  session: Session;
  answers: OnboardingAnswers;
  pending: StartChoice | null | undefined;
  focusRef: RefObject<HTMLElement | null>;
  onStart: (start: StartChoice) => void;
}) {
  const { t } = useI18n();
  const s = t.onboarding.start;
  const ids = useId();
  const pipeline = session.pipelines.find((item) => item.isMain) ?? session.pipelines[0];
  const stages = (pipeline?.stages ?? []).slice().sort((a, b) => a.sort - b.sort);
  const named = (kind: StageKind) => stages.find((stage) => stage.kind === kind)?.name;
  // Panoda zaten aşama varsa (tanıtım sayfasında yazılmışsa) aşamalara dokunulmaz; yalnız tetikleyiciler kurulur.
  const existing = stages.filter((stage) => stage.kind === "open").map((stage) => stage.name);
  const keep = existing.length > 0;
  const open = keep ? existing : [...t.onboarding.presets[answers.sector ?? "other"]];
  const columns = [
    ...(named("incoming") ? [{ name: named("incoming")!, added: false }] : []),
    ...open.map((name) => ({ name, added: !keep })),
    ...(["won", "lost"] as const).flatMap((kind) => (named(kind) ? [{ name: named(kind)!, added: false }] : [])),
  ];
  const canAutomate = PLAN_LIMITS[session.subscription.plan]?.automations ?? true;
  const { first, offer } = canAutomate ? readyTriggerStages(open) : { first: null, offer: null };
  const recipes = t.automations.recipes;
  const triggers = [
    first ? fill(s.firstTrigger, { stage: first, task: recipes.first_reply.task }) : null,
    offer ? fill(s.offerTrigger, { stage: offer, task: recipes.offer_follow_up.task }) : null,
  ].filter((line): line is string => line !== null);
  const body = keep
    ? s.readyBodyKeep
    : answers.sector && answers.sector !== "other"
      ? fill(s.readyBody, { sector: t.onboarding.sector.options[answers.sector] })
      : s.readyBodyGeneric;

  return (
    <section aria-labelledby={`${ids}-legend`} className="flex flex-col gap-3">
      <h3 id={`${ids}-legend`} ref={focusRef as RefObject<HTMLHeadingElement | null>} tabIndex={-1} className="text-base font-semibold text-fg outline-none">
        {s.legend}
      </h3>
      <div className="grid gap-3 md:grid-cols-2">
        <article aria-labelledby={`${ids}-ready`} className="flex flex-col gap-4 rounded-xl border border-border-strong p-5">
          <div className="flex flex-col gap-1.5">
            <h4 id={`${ids}-ready`} className="text-base font-semibold text-fg">
              {s.readyTitle}
            </h4>
            <p className="text-sm text-pretty text-muted">{body}</p>
          </div>
          <div className="flex flex-col gap-2">
            <p id={`${ids}-stages`} className="text-xs font-medium text-muted">
              {s.stagesLabel}
            </p>
            <ol aria-labelledby={`${ids}-stages`} className="flex flex-wrap gap-1.5">
              {columns.map((column) => (
                <li
                  key={column.name}
                  className={cn("rounded-pill px-2.5 py-1 text-xs font-medium", column.added ? "bg-accent-soft text-fg" : "bg-surface text-muted")}
                >
                  {column.name}
                </li>
              ))}
            </ol>
          </div>
          {triggers.length > 0 ? (
            <div className="flex flex-col gap-2">
              <p id={`${ids}-triggers`} className="text-xs font-medium text-muted">
                {s.triggersLabel}
              </p>
              <ul aria-labelledby={`${ids}-triggers`} className="flex flex-col gap-1.5 text-sm text-fg">
                {triggers.map((line) => (
                  <li key={line} className="flex items-start gap-2 text-pretty">
                    <Zap aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <Button variant="primary" className="mt-auto self-start" loading={pending === "ready"} disabled={pending === "self"} onClick={() => onStart("ready")}>
            {s.ready}
          </Button>
        </article>
        <article aria-labelledby={`${ids}-self`} className="flex flex-col gap-4 rounded-xl border border-border-strong p-5">
          <div className="flex flex-col gap-1.5">
            <h4 id={`${ids}-self`} className="text-base font-semibold text-fg">
              {s.selfTitle}
            </h4>
            <p className="text-sm text-pretty text-muted">{s.selfBody}</p>
          </div>
          <div className="flex flex-col gap-2">
            <p id={`${ids}-self-stages`} className="text-xs font-medium text-muted">
              {s.stagesLabel}
            </p>
            <ol aria-labelledby={`${ids}-self-stages`} className="flex flex-wrap gap-1.5">
              {keep ? (
                columns.map((column) => (
                  <li key={column.name} className="rounded-pill bg-surface px-2.5 py-1 text-xs font-medium text-muted">
                    {column.name}
                  </li>
                ))
              ) : (
                <>
                  {columns
                    .filter((column) => !column.added)
                    .map((column, index, fixed) => (
                      <Fragment key={column.name}>
                        {/* Kullanıcının yazacağı aşamalar gelen taleplerle kazanıldı arasına girer. */}
                        {index === 1 || (index === 0 && fixed.length === 1) ? (
                          <li className="rounded-pill border border-dashed border-border-strong px-2.5 py-1 text-xs font-medium text-fg">{s.selfStages}</li>
                        ) : null}
                        <li className="rounded-pill bg-surface px-2.5 py-1 text-xs font-medium text-muted">{column.name}</li>
                      </Fragment>
                    ))}
                </>
              )}
            </ol>
          </div>
          <Button variant="secondary" className="mt-auto self-start" loading={pending === "self"} disabled={pending === "ready"} onClick={() => onStart("self")}>
            {s.self}
          </Button>
        </article>
      </div>
    </section>
  );
}

function Question({ legend, hint, focusRef, children }: { legend: string; hint?: string; focusRef?: RefObject<HTMLElement | null>; children: ReactNode }) {
  const hintId = useId();
  return (
    <fieldset aria-describedby={hint ? hintId : undefined} className="flex min-w-0 flex-col gap-3">
      <legend ref={focusRef as RefObject<HTMLLegendElement | null> | undefined} tabIndex={focusRef ? -1 : undefined} className="mb-1 text-base font-semibold text-fg outline-none">
        {legend}
      </legend>
      {hint ? (
        <p id={hintId} className="-mt-2 text-sm text-pretty text-muted">
          {hint}
        </p>
      ) : null}
      {children}
    </fieldset>
  );
}

/** Seçilebilir karo: dokunma hedefi karonun tamamıdır; radyo ya da onay kutusu görünmez ama gerçek bir girdidir. */
function Choice({
  type,
  name,
  checked,
  onChange,
  icon,
  children,
}: {
  type: "radio" | "checkbox";
  name: string;
  checked: boolean;
  onChange: () => void;
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <label
      className={cn(
        "relative flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm text-fg transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus",
        checked ? "border-accent bg-accent-soft/40" : "border-border-strong bg-bg hover:bg-surface",
      )}
    >
      <input type={type} name={name} checked={checked} onChange={onChange} className="absolute inset-0 size-full cursor-pointer opacity-0" />
      <span
        aria-hidden
        className={cn(
          "flex size-4 shrink-0 items-center justify-center border",
          type === "radio" ? "rounded-pill bg-bg" : "rounded-sm",
          checked ? "border-accent" : "border-border-input bg-bg",
          type === "checkbox" && checked && "bg-accent",
        )}
      >
        {checked ? type === "radio" ? <span className="size-2 rounded-pill bg-accent" /> : <Check className="size-3 text-on-accent" strokeWidth={3} /> : null}
      </span>
      {icon}
      <span className="min-w-0 flex-1 text-pretty">{children}</span>
    </label>
  );
}

function ChoiceIcon({ choice }: { choice: ChannelChoice }) {
  if (choice === "web_form") return <FileText aria-hidden className="size-4 shrink-0 text-accent" />;
  if (choice === "other") return <Ellipsis aria-hidden className="size-4 shrink-0 text-muted" />;
  if (choice === "google_sheets") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden className="size-4 shrink-0" fill={BRAND_MARKS.google_sheets.hex}>
        <path d={BRAND_MARKS.google_sheets.path} />
      </svg>
    );
  }
  return <ChannelIcon kind={choice === "messenger" ? "facebook" : choice} className="size-4" />;
}
