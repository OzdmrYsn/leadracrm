"use client";

import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Tag } from "@/components/ui/tag";
import { formatMoney } from "@/lib/format";
import type { LeadSummary, Session } from "@/lib/types";

/**
 * Bir kişiye ya da şirkete bağlı lead'ler: beyaz bir kutuda satırlar. Solda aşamanın renk şeridi, sonra ad ve aşama,
 * sağda tutar ve sorumlu. Satırın tamamı lead'in kartını açar.
 */
export function LeadLinks({ ws, leads, session, emptyText }: { ws: string; leads: LeadSummary[]; session: Session; emptyText: string }) {
  if (leads.length === 0) {
    return <p className="rounded-xl border border-dashed border-border-strong px-4 py-5 text-center text-sm text-muted">{emptyText}</p>;
  }
  const stages = new Map(session.pipelines.flatMap((pipeline) => pipeline.stages).map((stage) => [stage.id, stage]));
  const locale = session.workspace.locale;
  return (
    <ul className="flex flex-col divide-y overflow-clip rounded-2xl bg-bg shadow-card">
      {leads.map((lead) => {
        const stage = stages.get(lead.stageId);
        return (
          <li key={lead.id} className="relative flex min-h-14 items-center gap-3 py-2.5 pr-3 pl-4 transition-colors hover:bg-surface">
            <span
              aria-hidden
              className="absolute inset-y-2.5 left-0 w-[3px] rounded-r-pill"
              style={{ background: stage ? `var(--stage-strong-${stage.color})` : "var(--border-strong)" }}
            />
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
              {/* after: bağlantının tıklama alanını satırın tamamına yayar. */}
              <Link
                href={`/w/${ws}/leads/${lead.id}`}
                className="max-w-full truncate rounded-sm text-sm font-medium text-fg decoration-border-input underline-offset-4 after:absolute after:inset-0 hover:underline"
              >
                {lead.name}
              </Link>
              {stage ? <Tag color={stage.color}>{stage.name}</Tag> : null}
            </div>
            {lead.priceMinor > 0 ? (
              <span className="shrink-0 text-sm font-semibold text-fg tabular-nums">{formatMoney(lead.priceMinor, lead.currency, locale)}</span>
            ) : null}
            {lead.responsible ? <Avatar name={lead.responsible.name} size="sm" locale={locale} /> : null}
          </li>
        );
      })}
    </ul>
  );
}
