import type { ComponentProps, ReactNode } from "react";
import { Search } from "lucide-react";
import { cn, fallback } from "./cn";

/** Metin girişi, çok satırlı alan ve seçici aynı kabuğu paylaşır: ince çerçeve, odakta vurgu renginde çerçeve ve yumuşak hale. */
const controlBase =
  "w-full rounded-md border text-sm text-fg transition-[border-color,box-shadow,background-color] placeholder:text-muted focus-visible:border-accent focus-visible:bg-bg focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-accent/20 disabled:cursor-not-allowed disabled:text-muted aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/20";

export const controlClass = `${controlBase} border-border-input bg-bg px-3 shadow-xs hover:border-muted disabled:border-border disabled:bg-surface disabled:shadow-none`;

/** Kayıt panelindeki özellik satırları için: çerçevesiz ve zeminsiz; üstüne gelince hafif gri, odakta normal kutu. */
export const ghostControlClass = `${controlBase} border-transparent bg-transparent px-2 hover:bg-surface-strong`;

const control = controlClass;

export function Input({ className, variant = "default", ...props }: ComponentProps<"input"> & { variant?: "default" | "ghost" }) {
  const ghost = variant === "ghost";
  return <input className={cn(ghost ? ghostControlClass : control, fallback(ghost ? "h-8" : "h-9", className, /(^|\s)h-/), className)} {...props} />;
}

/**
 * Arama kutusu: önde büyüteç, dolgulu ve çerçevesiz zemin; odakta beyaza döner. className dış sarmalayıcıya
 * (genişlik için) gider; etiket her zamanki gibi id ile bağlanır.
 */
export function SearchInput({ className, inputClassName, ...props }: ComponentProps<"input"> & { inputClassName?: string }) {
  return (
    <span className={cn("relative flex items-center", className)}>
      <Search aria-hidden className="pointer-events-none absolute left-3 size-4 text-muted" />
      <input
        type="search"
        className={cn(
          control,
          "h-8 rounded-pill border-transparent bg-surface-strong pl-9 shadow-none hover:border-border-strong hover:bg-bg focus-visible:bg-bg",
          inputClassName,
        )}
        {...props}
      />
    </span>
  );
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(control, "min-h-24 py-2 leading-relaxed", className)} {...props} />;
}

type FieldProps = {
  /** Denetimin id değeri. Etiket, ipucu ve hata buna bağlanır. */
  id: string;
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
};

/** Etiket + denetim + ipucu ya da hata. Denetime aria-describedby olarak `${id}-note` verin. */
export function Field({ id, label, hint, error, required, children }: FieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-fg">
        {label}
        {required ? (
          <span aria-hidden className="text-danger">
            {" "}
            *
          </span>
        ) : null}
      </label>
      {children}
      {error ? (
        <p id={`${id}-note`} role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-note`} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
