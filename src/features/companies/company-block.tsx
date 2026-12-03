"use client";

import Link from "next/link";
import { Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { propLabel, propRow } from "@/components/app/record";
import { cn } from "@/components/ui/cn";
import { fill, useI18n } from "@/i18n";
import type { Id } from "@/lib/types";
import { CompanyPicker } from "./company-picker";

/** Bir kaydın bağlı şirketi: karta bağlantı, değiştirme ve ayırma. Ayırmak şirketi silmez. */
export function CompanyBlock({
  ws,
  locale,
  company,
  disabled,
  onChange,
}: {
  ws: string;
  locale: string;
  company: { id: Id; name: string } | null;
  disabled?: boolean;
  onChange: (companyId: Id | null) => Promise<unknown>;
}) {
  const { t } = useI18n();
  return (
    <div className={cn(propRow, "items-start")}>
      <h2 className={propLabel}>{t.company.label}</h2>
      {company ? (
        <div className="flex min-w-0 flex-col items-start gap-1.5 py-1.5">
          <Link href={`/w/${ws}/companies/${company.id}`} className="max-w-full rounded-sm text-sm font-semibold break-words text-fg underline decoration-border-strong underline-offset-4 hover:decoration-fg">
            {company.name}
          </Link>
          <div className="-ml-2 flex flex-wrap gap-0.5">
            <CompanyPicker
              ws={ws}
              locale={locale}
              onPick={(companyId) => onChange(companyId)}
              trigger={
                <Button variant="ghost" tone="muted" size="sm" className="h-7" disabled={disabled}>
                  {t.company.change}
                </Button>
              }
            />
            <Button
              variant="ghost" tone="muted"
              size="sm"
              className="h-7"
              disabled={disabled}
              aria-label={fill(t.company.unlinkLabel, { name: company.name })}
              onClick={() => void onChange(null).catch(() => undefined)}
            >
              {t.company.unlink}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-start gap-1 py-0.5">
          <p className="sr-only">{t.company.none}</p>
          <CompanyPicker
            ws={ws}
            locale={locale}
            onPick={(companyId) => onChange(companyId)}
            trigger={
              <Button variant="ghost" tone="muted" size="sm" className="-ml-2" icon={<Building2 aria-hidden />}>
                {t.company.link}
              </Button>
            }
          />
        </div>
      )}
    </div>
  );
}
