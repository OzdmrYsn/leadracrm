"use client";

import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { Check, TriangleAlert } from "lucide-react";
import { settingsCard } from "@/components/app/settings-frame";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/field";
import { PasswordInput } from "@/features/auth/forms";
import { fill, useI18n } from "@/i18n";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errors";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Kartın bir bölümü: başlık, durum iletisi ve içerik. */
function Part({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 p-4 sm:p-5">
      <h3 id={id} className="text-sm font-semibold text-fg">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Status({ ok, problem }: { ok: string | null; problem: string | null }) {
  if (problem) {
    return (
      <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
        {problem}
      </Notice>
    );
  }
  return ok ? (
    <Notice tone="success" icon={<Check aria-hidden />}>
      {ok}
    </Notice>
  ) : null;
}

function PasswordPart({ onChanged }: { onChanged: () => void }) {
  const { t } = useI18n();
  const p = t.profile;
  const id = useId();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const currentError = submitted && current === "" ? p.currentRequired : undefined;
  const nextError = submitted && next.length < 8 ? p.newTooShort : undefined;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    setOk(null);
    setProblem(null);
    if (current === "" || next.length < 8) return;
    setBusy(true);
    try {
      await api.post("/api/auth/password", { current, next });
      setOk(p.passwordChanged);
      onChanged();
      setCurrent("");
      setNext("");
      setSubmitted(false);
    } catch (error) {
      setProblem(errorText(error, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Part id={`${id}-title`} title={p.passwordTitle}>
      <Status ok={ok} problem={problem} />
      <form onSubmit={submit} noValidate className="flex max-w-md flex-col gap-4">
        <Field id={`${id}-current`} label={p.currentPassword} error={currentError} required>
          <PasswordInput id={`${id}-current`} value={current} onChange={setCurrent} invalid={Boolean(currentError)} autoComplete="current-password" describedBy={currentError ? `${id}-current-note` : undefined} />
        </Field>
        <Field id={`${id}-next`} label={p.newPassword} hint={p.newPasswordHint} error={nextError} required>
          <PasswordInput id={`${id}-next`} value={next} onChange={setNext} invalid={Boolean(nextError)} autoComplete="new-password" describedBy={`${id}-next-note`} />
        </Field>
        <Button type="submit" loading={busy} className="w-fit">
          {p.passwordSubmit}
        </Button>
      </form>
    </Part>
  );
}

function EmailPart() {
  const { t } = useI18n();
  const p = t.profile;
  const id = useId();
  const [value, setValue] = useState("");
  const [password, setPassword] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const emailError = submitted && !EMAIL.test(value.trim()) ? p.newEmailInvalid : undefined;
  const passwordError = submitted && password === "" ? p.currentRequired : undefined;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    setOk(null);
    setProblem(null);
    if (!EMAIL.test(value.trim()) || password === "") return;
    setBusy(true);
    try {
      const result = await api.post<{ sentTo: string }>("/api/auth/email", { email: value.trim(), password });
      setOk(fill(p.emailSent, { email: result.sentTo }));
      setValue("");
      setPassword("");
      setSubmitted(false);
    } catch (error) {
      setProblem(errorText(error, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Part id={`${id}-title`} title={p.emailTitle}>
      <Status ok={ok} problem={problem} />
      <form onSubmit={submit} noValidate className="flex max-w-md flex-col gap-4">
        <Field id={`${id}-email`} label={p.newEmail} error={emailError} required>
          <Input
            id={`${id}-email`}
            type="email"
            inputMode="email"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            maxLength={254}
            autoComplete="email"
            className="h-10"
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? `${id}-email-note` : undefined}
          />
        </Field>
        <Field id={`${id}-password`} label={p.currentPassword} hint={p.emailPasswordHint} error={passwordError} required>
          <PasswordInput id={`${id}-password`} value={password} onChange={setPassword} invalid={Boolean(passwordError)} autoComplete="current-password" describedBy={`${id}-password-note`} />
        </Field>
        <Button type="submit" loading={busy} className="w-fit">
          {p.emailSubmit}
        </Button>
      </form>
    </Part>
  );
}

function SessionsPart({ version }: { version: number }) {
  const { t } = useI18n();
  const p = t.profile;
  const id = useId();
  const [others, setOthers] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    api
      .get<{ others: number }>("/api/auth/sessions")
      .then((result) => live && setOthers(result.others))
      .catch(() => live && setOthers(0));
    return () => {
      live = false;
    };
    // Şifre değişince diğer oturumlar kapanır: sayı yeniden okunur.
  }, [version]);

  async function endOthers() {
    setBusy(true);
    setOk(null);
    setProblem(null);
    try {
      await api.delete("/api/auth/sessions");
      setOthers(0);
      setOk(p.sessionsEnded);
    } catch (error) {
      setProblem(errorText(error, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Part id={`${id}-title`} title={p.sessionsTitle}>
      <Status ok={ok} problem={problem} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-fg">{others === null ? t.common.loading : others > 0 ? fill(p.sessionsOthers, { count: others }) : p.sessionsNone}</p>
        <Button loading={busy} disabled={!others} onClick={() => void endOthers()}>
          {p.sessionsEnd}
        </Button>
      </div>
    </Part>
  );
}

/** Ayarlar › Profil › Giriş ve güvenlik: şifre, giriş e-postası ve diğer cihazlardaki oturumlar. */
export function SecurityCard() {
  const [version, setVersion] = useState(0);
  return (
    <div className={`${settingsCard} divide-y`}>
      <PasswordPart onChanged={() => setVersion((current) => current + 1)} />
      <EmailPart />
      <SessionsPart version={version} />
    </div>
  );
}
