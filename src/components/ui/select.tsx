"use client";

import type { ComponentProps } from "react";
import { Select as S } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { cn, fallback } from "./cn";
import { controlClass, ghostControlClass } from "./field";

export type SelectOption = {
  value: string;
  label: string;
  /** Aşama rengi gibi bir token değişkeni, örn. "--stage-1". */
  swatch?: string;
  disabled?: boolean;
};

type SelectProps = ComponentProps<typeof S.Root> & {
  options: SelectOption[];
  /** ghost: kayıt panelindeki özellik satırları için; çerçeve yalnız üstüne gelince ve açıkken görünür. */
  variant?: "default" | "ghost";
  placeholder?: string;
  id?: string;
  className?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
};

export function Select({
  options,
  variant = "default",
  placeholder,
  id,
  className,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: SelectProps) {
  // Seçili seçeneğin rengi (ör. aşama) kapalı kutuda da görünür.
  const swatch = options.find((option) => option.value === props.value)?.swatch;
  return (
    <S.Root {...props}>
      <S.Trigger
        id={id}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        className={cn(
          variant === "ghost" ? ghostControlClass : controlClass,
          fallback(variant === "ghost" ? "h-8" : "h-9", className, /(^|\s)h-/),
          "inline-flex items-center justify-between gap-2 text-left data-placeholder:text-muted data-[state=open]:border-accent data-[state=open]:ring-3 data-[state=open]:ring-accent/20",
          className,
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          {swatch ? <span aria-hidden className="size-2.5 shrink-0 rounded-pill" style={{ background: `var(${swatch.replace("--stage-", "--stage-strong-")})` }} /> : null}
          <span className="truncate">
            <S.Value placeholder={placeholder} />
          </span>
        </span>
        <S.Icon>
          <ChevronDown aria-hidden className="size-4 text-muted" />
        </S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Content
          position="popper"
          sideOffset={4}
          className="z-50 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) overflow-hidden rounded-lg bg-bg shadow-pop"
        >
          <S.Viewport className="p-1">
            {options.map((option) => (
              <S.Item
                key={option.value}
                value={option.value}
                disabled={option.disabled}
                className="relative flex h-8 cursor-default items-center gap-2 rounded-sm pr-8 pl-2 text-sm text-fg outline-none select-none data-disabled:text-muted data-highlighted:bg-surface-strong data-[state=checked]:font-medium"
              >
                {option.swatch ? (
                  <span aria-hidden className="size-2.5 shrink-0 rounded-pill" style={{ background: `var(${option.swatch.replace("--stage-", "--stage-strong-")})` }} />
                ) : null}
                <S.ItemText>{option.label}</S.ItemText>
                <S.ItemIndicator className="absolute right-2">
                  <Check aria-hidden className="size-4 text-accent" />
                </S.ItemIndicator>
              </S.Item>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}
