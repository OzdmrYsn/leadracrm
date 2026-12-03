"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Eye, EyeOff, MailCheck, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/feedback";
import { StageFrieze } from "@/components/ui/crm";
import { Field, Input } from "@/components/ui/field";
import { useI18n } from "@/i18n";
import { api } from "@/lib/api";
import { errorText } from "@/lib/errors";
import { readDraft, saveDraft, type SetupDraft } from "@/lib/setup-draft";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Errors = Partial<Record<"name" | "email" | "password" | "workspace" | "form", string>>;

/** Şifre alanı: göster/gizle düğmesiyle. */
export function PasswordInput({ id, value, onChange, invalid, autoComplete, describedBy }: { id: string; value: string; onChange: (value: string) => void; invalid: boolean; autoComplete: string; describedBy?: string }) {
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <Input
        id={id}
        type={shown ? "text" : "password"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        aria-invalid={invalid ? true : undefined}
        aria-describedby={describedBy}
        maxLength={200}
        required
        className="h-10 pr-11"
      />
      <button
        type="button"
        onClick={() => setShown((current) => !current)}
        aria-label={shown ? t.auth.hidePassword : t.auth.showPassword}
        aria-pressed={shown}
        className="absolute top-1 right-1 flex size-8 items-center justify-center rounded-sm text-muted transition-colors hover:bg-surface-strong hover:text-fg"
      >
        {shown ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}
      </button>
    </div>
  );
}

export function FormError({ message }: { message?: string }) {
  return message ? (
    <Notice tone="danger" icon={<TriangleAlert aria-hidden />}>
      {message}
    </Notice>
  ) : null;
}

/** Sunucu yönlendirme adresini döndürür; oturum çerezi tam sayfa geçişle devreye girer. */
function useSubmit(path: string) {
  const { t } = useI18n();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  async function send(body: unknown, onDone?: () => void) {
    setPending(true);
    try {
      const result = await api.post<{ redirect: string }>(path, body);
      onDone?.();
      window.location.assign(result.redirect);
    } catch (problem) {
      setErrors({ form: errorText(problem, t) });
      setPending(false);
    }
  }
  return { pending, errors, setErrors, send };
}

export function SignupForm() {
  const { t } = useI18n();
  const a = t.auth;
  const { pending, errors, setErrors, send } = useSubmit("/api/auth/signup");
  // Tanıtım sayfasındaki kayıt kutusu adresi ?email= ile getirir; kutu o adresle dolu açılır.
  const prefilled = useSearchParams().get("email") ?? "";
  const [name, setName] = useState("");
  const [email, setEmail] = useState(prefilled.slice(0, 254));
  const [password, setPassword] = useState("");
  const [workspace, setWorkspace] = useState("");
  // Tanıtım sayfasında aşamalarını yazan ziyaretçinin panosu o aşamalarla kurulur.
  const [draft, setDraft] = useState<SetupDraft | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sekmenin deposu yalnız tarayıcıda okunabilir
    setDraft(readDraft());
  }, []);

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Errors = {};
    if (name.trim() === "") next.name = a.invalid.name;
    if (email.trim() === "") next.email = a.invalid.email;
    else if (!EMAIL.test(email.trim())) next.email = a.invalid.emailFormat;
    if (password.length < 8) next.password = a.invalid.password;
    if (workspace.trim() === "") next.workspace = a.invalid.workspace;
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    // Hesap açılınca taslak silinir: aynı sekmede açılacak ikinci hesap varsayılanla başlar.
    void send({ name, email, password, workspaceName: workspace, ...(draft ? { stages: draft } : {}) }, () => saveDraft(null));
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <FormError message={errors.form} />
      <Field id="signup-name" label={a.name} error={errors.name} required>
        <Input id="signup-name" className="h-10" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" maxLength={120} aria-invalid={errors.name ? true : undefined} aria-describedby={errors.name ? "signup-name-note" : undefined} required autoFocus />
      </Field>
      <Field id="signup-email" label={a.email} error={errors.email} required>
        <Input id="signup-email" className="h-10" type="email" inputMode="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" maxLength={254} aria-invalid={errors.email ? true : undefined} aria-describedby={errors.email ? "signup-email-note" : undefined} required />
      </Field>
      <Field id="signup-password" label={a.password} hint={a.passwordHint} error={errors.password} required>
        <PasswordInput id="signup-password" value={password} onChange={setPassword} invalid={Boolean(errors.password)} autoComplete="new-password" describedBy="signup-password-note" />
      </Field>
      <Field id="signup-workspace" label={a.workspace} hint={a.workspaceHint} error={errors.workspace} required>
        <Input id="signup-workspace" className="h-10" value={workspace} onChange={(event) => setWorkspace(event.target.value)} autoComplete="organization" maxLength={120} aria-invalid={errors.workspace ? true : undefined} aria-describedby="signup-workspace-note" required />
      </Field>
      {draft ? (
        <section aria-labelledby="signup-stages" className="flex flex-col gap-2 rounded-md border bg-surface p-3">
          <h2 id="signup-stages" className="text-sm font-semibold text-fg">
            {a.draftTitle}
          </h2>
          <StageFrieze
            size="sm"
            fit
            label={a.draftTitle}
            tiles={[...draft.open, draft.won].map((stage, index) => ({
              id: `${index}`,
              name: stage,
              color: index === draft.open.length ? 4 : ([1, 2, 3, 5, 7] as const)[index % 5],
            }))}
          />
          <p className="text-xs text-muted">{a.draftBody}</p>
          <button
            type="button"
            onClick={() => {
              saveDraft(null);
              setDraft(null);
            }}
            className="w-fit rounded-sm text-sm font-medium text-fg underline decoration-border-strong underline-offset-4 hover:decoration-fg"
          >
            {a.draftReset}
          </button>
        </section>
      ) : null}
      <Button type="submit" variant="primary" size="lg" loading={pending} className="mt-2 w-full">
        {a.signupSubmit}
      </Button>
    </form>
  );
}

export function LoginForm() {
  const { t } = useI18n();
  const a = t.auth;
  const { pending, errors, setErrors, send } = useSubmit("/api/auth/login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Şifre sıfırlandıktan sonra buraya ?reset=1 ile gelinir.
  const [resetDone, setResetDone] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- adres yalnız tarayıcıda okunabilir
    if (new URLSearchParams(window.location.search).get("reset") === "1") setResetDone(true);
  }, []);

  function submit(event: FormEvent) {
    event.preventDefault();
    const next: Errors = {};
    if (email.trim() === "") next.email = a.invalid.email;
    else if (!EMAIL.test(email.trim())) next.email = a.invalid.emailFormat;
    if (password === "") next.password = a.invalid.passwordEmpty;
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    void send({ email, password });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {resetDone ? (
        <Notice tone="success" icon={<Check aria-hidden />}>
          {a.resetDone}
        </Notice>
      ) : null}
      <FormError message={errors.form} />
      <Field id="login-email" label={a.email} error={errors.email} required>
        <Input id="login-email" className="h-10" type="email" inputMode="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" maxLength={254} aria-invalid={errors.email ? true : undefined} aria-describedby={errors.email ? "login-email-note" : undefined} required autoFocus />
      </Field>
      {/* "Şifremi unuttum" şifre etiketinin hizasında, sağda durur; etiketin parçası değildir. */}
      <div className="relative">
        <Field id="login-password" label={a.password} error={errors.password} required>
          <PasswordInput id="login-password" value={password} onChange={setPassword} invalid={Boolean(errors.password)} autoComplete="current-password" describedBy={errors.password ? "login-password-note" : undefined} />
        </Field>
        <Link href="/forgot" className="absolute top-0 right-0 rounded-sm text-sm font-medium text-muted underline-offset-4 transition-colors hover:text-fg hover:underline">
          {a.forgotLink}
        </Link>
      </div>
      <Button type="submit" variant="primary" size="lg" loading={pending} className="mt-2 w-full">
        {a.loginSubmit}
      </Button>
    </form>
  );
}

export function ForgotForm() {
  const { t } = useI18n();
  const a = t.auth;
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [result, setResult] = useState<"sent" | "unavailable" | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (email.trim() === "" || !EMAIL.test(email.trim())) {
      setErrors({ email: email.trim() === "" ? a.invalid.email : a.invalid.emailFormat });
      return;
    }
    setErrors({});
    setPending(true);
    try {
      const response = await api.post<{ sent: boolean }>("/api/auth/forgot", { email });
      setResult(response.sent ? "sent" : "unavailable");
    } catch (problem) {
      setErrors({ form: errorText(problem, t) });
    } finally {
      setPending(false);
    }
  }

  if (result) {
    return (
      <Notice tone={result === "sent" ? "success" : "warning"} icon={result === "sent" ? <MailCheck aria-hidden /> : <TriangleAlert aria-hidden />}>
        {result === "sent" ? a.forgotSent : a.forgotUnavailable}
      </Notice>
    );
  }

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="flex flex-col gap-4">
      <FormError message={errors.form} />
      <Field id="forgot-email" label={a.email} error={errors.email} required>
        <Input id="forgot-email" className="h-10" type="email" inputMode="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" maxLength={254} aria-invalid={errors.email ? true : undefined} aria-describedby={errors.email ? "forgot-email-note" : undefined} required autoFocus />
      </Field>
      <Button type="submit" variant="primary" size="lg" loading={pending} className="mt-2 w-full">
        {a.forgotSubmit}
      </Button>
    </form>
  );
}
