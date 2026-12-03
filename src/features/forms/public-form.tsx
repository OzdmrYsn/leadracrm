"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { Notice } from "@/components/ui/feedback";
import { controlClass, Field, Input, Textarea } from "@/components/ui/field";
import { fill, useI18n } from "@/i18n";
import { api, ApiError } from "@/lib/api";
import type { PublicWebForm } from "@/lib/types";

type Values = Record<string, string | boolean>;

const problemText = (code: string, t: ReturnType<typeof useI18n>["t"]) =>
  code === "required" ? t.webForm.required : code === "email" ? t.webForm.invalidEmail : code === "phone" ? t.webForm.invalidPhone : t.webForm.invalidOption;

/** Barındırılan web formu. Çerçeve içinde (embedded) sayfa süsü olmadan, yalnız formun kendisi çizilir. */
export function PublicFormView({ publicId, form, renderedAt, embedded }: { publicId: string; form: PublicWebForm; renderedAt: number; embedded: boolean }) {
  const { t } = useI18n();
  const idPrefix = useId();
  const [values, setValues] = useState<Values>({});
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  // Aynı gönderim ağ hatasıyla yeniden denenirse ikinci lead açılmasın: kimlik ilk denemede üretilir, başarıda yenilenir.
  const submission = useRef<string | null>(null);
  const honeypot = useRef<HTMLInputElement>(null);

  const set = (key: string, value: string | boolean) => {
    setValues((current) => ({ ...current, [key]: value }));
    if (problems[key])
      setProblems((current) => {
        const next = { ...current };
        delete next[key];
        return next;
      });
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    // Tarayıcıdaki denetim: zorunlu alanlar. Biçim denetimi sunucuda da yapılır.
    const missing: Record<string, string> = {};
    for (const field of form.fields) {
      const value = values[field.key];
      if (field.required && (value === undefined || value === "" || value === false)) missing[field.key] = "required";
    }
    if (Object.keys(missing).length > 0) {
      setProblems(missing);
      setError(t.webForm.fixErrors);
      document.getElementById(`${idPrefix}-${form.fields.find((field) => missing[field.key])?.key}`)?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    submission.current ??= crypto.randomUUID();
    try {
      await api.post(`/api/forms/${encodeURIComponent(publicId)}`, {
        values,
        submissionId: submission.current,
        website: honeypot.current?.value ?? "",
        startedAt: renderedAt,
      });
      submission.current = null;
      setSent(true);
    } catch (caught) {
      if (caught instanceof ApiError && caught.fields) {
        setProblems(caught.fields);
        setError(t.webForm.fixErrors);
      } else if (caught instanceof ApiError && caught.status === 410) setError(t.webForm.closedTitle);
      else if (caught instanceof ApiError && caught.status === 429) setError(t.webForm.rateLimited);
      else setError(t.webForm.failed);
    } finally {
      setBusy(false);
    }
  }

  const body = !form.isActive ? (
    <div className="flex flex-col items-center gap-2 py-6 text-center">
      <p className="text-base font-semibold text-fg">{t.webForm.closedTitle}</p>
      <p className="max-w-sm text-sm text-muted">{t.webForm.closedBody}</p>
    </div>
  ) : sent ? (
    <div role="status" className="flex flex-col items-center gap-3 py-6 text-center">
      <span aria-hidden className="flex size-11 items-center justify-center rounded-pill bg-success-soft text-success">
        <CircleCheck className="size-5" />
      </span>
      <p className="text-lg text-fg">{t.webForm.sentTitle}</p>
      <p className="max-w-sm text-sm text-pretty text-muted">{form.successMessage || t.webForm.defaultSuccess}</p>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          setValues({});
          setSent(false);
        }}
      >
        {t.webForm.sendAnother}
      </Button>
    </div>
  ) : (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      {form.fields.map((field) => {
        const id = `${idPrefix}-${field.key}`;
        const problem = problems[field.key];
        const label = field.required ? field.label : `${field.label} (${t.webForm.optional})`;
        const common = {
          id,
          name: field.key,
          required: field.required,
          "aria-invalid": problem ? true : undefined,
          "aria-describedby": problem ? `${id}-note` : undefined,
        } as const;
        if (field.type === "checkbox") {
          return (
            <div key={field.key} className="flex flex-col gap-1">
              <label htmlFor={id} className="flex cursor-pointer items-center gap-2.5 text-sm text-fg">
                <input
                  {...common}
                  type="checkbox"
                  checked={values[field.key] === true}
                  onChange={(event) => set(field.key, event.target.checked)}
                  className="size-[18px] shrink-0 accent-accent"
                />
                {label}
              </label>
              {problem ? (
                <p id={`${id}-note`} role="alert" className="text-xs text-danger">
                  {problemText(problem, t)}
                </p>
              ) : null}
            </div>
          );
        }
        return (
          <Field key={field.key} id={id} label={label} error={problem ? problemText(problem, t) : undefined}>
            {field.type === "textarea" ? (
              <Textarea {...common} value={String(values[field.key] ?? "")} onChange={(event) => set(field.key, event.target.value)} maxLength={2000} />
            ) : field.type === "select" ? (
              <select {...common} value={String(values[field.key] ?? "")} onChange={(event) => set(field.key, event.target.value)} className={cn(controlClass, "h-10")}>
                <option value="">{t.webForm.choose}</option>
                {(field.options ?? []).map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : (
              <Input
                {...common}
                type={field.type}
                inputMode={field.type === "tel" ? "tel" : field.type === "number" ? "decimal" : undefined}
                autoComplete={field.key === "contact" ? "name" : field.key === "phone" ? "tel" : field.key === "email" ? "email" : field.key === "company" ? "organization" : "off"}
                value={String(values[field.key] ?? "")}
                onChange={(event) => set(field.key, event.target.value)}
                maxLength={field.type === "number" ? 30 : 500}
                className="h-10"
              />
            )}
          </Field>
        );
      })}
      {/* Tuzak alan: ekranda ve ekran okuyucuda yoktur; yalnız botlar doldurur. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={`${idPrefix}-website`}>{t.webForm.honeypot}</label>
        <input ref={honeypot} id={`${idPrefix}-website`} name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      {error ? (
        <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
          {error}
        </Notice>
      ) : null}
      <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">
        {form.submitLabel || t.webForm.defaultSubmit}
      </Button>
    </form>
  );

  const card = (
    <div className={cn("flex w-full flex-col gap-5", embedded ? "p-1" : "rounded-xl bg-bg p-6 shadow-panel sm:p-8")}>
      <header className="flex flex-col gap-1.5">
        <h1 className="text-xl text-balance text-fg">{form.title}</h1>
        {form.intro ? <p className="text-sm text-pretty whitespace-pre-line text-muted">{form.intro}</p> : null}
      </header>
      {body}
    </div>
  );

  if (embedded) return <main className="relative mx-auto w-full max-w-xl bg-bg">{card}</main>;
  return (
    <main className="relative flex min-h-dvh flex-col items-center bg-canvas px-4 py-10 sm:py-16">
      <div className="flex w-full max-w-xl flex-col gap-4">
        {card}
        <p className="flex items-center justify-center gap-1.5 text-xs text-muted">
          <LogoMark className="size-4 text-accent" />
          {fill(t.webForm.madeWith, { workspace: form.workspaceName })}
        </p>
      </div>
    </main>
  );
}
