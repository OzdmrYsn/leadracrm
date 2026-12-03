"use client";

import { useState } from "react";
import Link from "next/link";
import { Building2, Mail, Phone, TriangleAlert } from "lucide-react";
import { InlineField } from "@/components/app/inline-field";
import { BackLink, propLabel, propRow, RecordPending, RecordProblem, RecordSection, ResponsibleSelect } from "@/components/app/record";
import { ScreenHeader } from "@/components/app/shell";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/components/ui/cn";
import { Notice } from "@/components/ui/feedback";
import { CustomFields } from "@/features/fields/custom-fields";
import { LeadLinks } from "@/features/leads/lead-links";
import { TasksSection } from "@/features/tasks/tasks-section";
import { useI18n } from "@/i18n";
import { ApiError } from "@/lib/api";
import { errorText } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { useCompany, useNow, useSession, useUpdateCompany } from "@/lib/hooks";
import type { Id } from "@/lib/types";

export function CompanyScreen({ ws, companyId }: { ws: string; companyId: Id }) {
  const { t } = useI18n();
  const session = useSession(ws);
  const detail = useCompany(ws, companyId);
  const update = useUpdateCompany(ws, companyId);
  const now = useNow();
  const [problem, setProblem] = useState<string | null>(null);

  const listHref = `/w/${ws}/companies`;
  const back = <BackLink href={listHref} label={t.companies.back} />;

  if (detail.isPending || session.isPending) return <RecordPending back={back} />;
  if (detail.isError || session.isError || !detail.data || !session.data) {
    return (
      <RecordProblem
        title={t.companies.title}
        back={back}
        missing={detail.error instanceof ApiError && detail.error.status === 404}
        listHref={listHref}
        listLabel={t.companies.back}
        onRetry={() => void detail.refetch()}
      />
    );
  }

  const { company, contacts, leads } = detail.data;
  const { workspace, users, user } = session.data;

  function save(input: Parameters<typeof update.mutateAsync>[0]) {
    setProblem(null);
    return update.mutateAsync(input).catch((error: unknown) => {
      setProblem(errorText(error, t));
      throw error;
    });
  }

  return (
    <>
      <ScreenHeader
        title={company.name}
        before={
          <>
            {back}
            <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-md bg-surface-strong text-muted">
              <Building2 className="size-4" />
            </span>
          </>
        }
      />

      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[auto_1fr] overflow-y-auto lg:grid-cols-[var(--layout-record-panel)_minmax(0,1fr)] lg:grid-rows-1 lg:overflow-hidden">
        <section aria-label={t.companies.details} className="flex flex-col gap-1 border-b bg-bg p-3 lg:overflow-y-auto lg:border-r lg:border-b-0">
          {problem ? (
            <Notice tone="warning" icon={<TriangleAlert aria-hidden />}>
              {problem}
            </Notice>
          ) : null}

          <InlineField
            label={t.companies.name}
            value={company.name}
            display={company.name}
            validate={(next) => (next.trim() === "" ? t.companies.nameRequired : null)}
            onSave={(next) => save({ name: next })}
          />
          <ResponsibleSelect
            id="company-responsible"
            value={company.responsibleUserId}
            users={users}
            disabled={update.isPending}
            onChange={(next) => void save({ responsibleUserId: next }).catch(() => undefined)}
          />
          <CustomFields
            ws={ws}
            entityType="company"
            values={company.custom}
            locale={workspace.locale}
            canManage={user.isAdmin}
            onSave={(patch) => save({ custom: patch })}
          />
          <div className={cn(propRow, "mt-1 border-t pt-2")}>
            <h2 className={propLabel}>{t.common.created}</h2>
            <p className="py-1.5 text-sm text-muted">
              <time dateTime={company.createdAt}>{formatDateTime(company.createdAt, workspace.locale, workspace.timezone, workspace.dateFormat)}</time>
            </p>
          </div>
        </section>

        <section aria-label={t.companies.related} className="flex min-h-80 min-w-0 flex-col gap-8 bg-surface px-4 py-5 md:px-6 lg:min-h-0 lg:overflow-y-auto">
          <TasksSection ws={ws} session={session.data} target={{ kind: "company", id: company.id, name: company.name }} now={now} />
          <RecordSection title={t.companies.contacts}>
            {contacts.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border-strong px-4 py-5 text-center text-sm text-muted">{t.companies.noContacts}</p>
            ) : (
              // Kişiler: avatar, ad ve altında soluk iletişim bilgileri. Satırın tamamı kişinin kartını açar.
              <ul className="flex flex-col divide-y overflow-clip rounded-2xl bg-bg shadow-card">
                {contacts.map((contact) => (
                  <li key={contact.id} className="relative flex min-h-14 items-center gap-3 px-4 py-2.5 transition-colors hover:bg-surface">
                    <Avatar name={contact.name} locale={workspace.locale} decorative />
                    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <Link
                        href={`/w/${ws}/contacts/${contact.id}`}
                        className="max-w-full self-start truncate rounded-sm text-sm font-medium text-fg decoration-border-input underline-offset-4 after:absolute after:inset-0 hover:underline"
                      >
                        {contact.name}
                      </Link>
                      {contact.phone || contact.email ? (
                        <p className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
                          {contact.phone ? (
                            <span className="inline-flex min-w-0 items-center gap-1 tabular-nums">
                              <Phone aria-hidden className="size-3 shrink-0" />
                              <span className="truncate">{contact.phone}</span>
                            </span>
                          ) : null}
                          {contact.email ? (
                            <span className="inline-flex min-w-0 items-center gap-1">
                              <Mail aria-hidden className="size-3 shrink-0" />
                              <span className="truncate">{contact.email}</span>
                            </span>
                          ) : null}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </RecordSection>
          <RecordSection title={t.companies.leads}>
            <LeadLinks ws={ws} leads={leads} session={session.data} emptyText={t.companies.noLeads} />
          </RecordSection>
        </section>
      </div>
    </>
  );
}
