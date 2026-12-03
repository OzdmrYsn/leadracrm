"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Check, Plus, SearchX, TriangleAlert, Users, X } from "lucide-react";
import { ScreenHeader } from "@/components/app/shell";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { EmptyState, Notice, Skeleton } from "@/components/ui/feedback";
import { SearchInput } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { bodyCell, nameLink, rowClass, SortTh, subtleLink, tableClass, theadClass, useSort, type SortState } from "@/components/ui/sort-th";
import { fill, useI18n } from "@/i18n";
import { useContacts, useDebounced, useSession } from "@/lib/hooks";
import { canAdd, canExport } from "@/lib/rights";
import { ExportButton } from "@/features/leads/export-button";
import type { ContactSummary } from "@/lib/types";
import { NewContactDialog } from "./new-contact-dialog";

type SortKey = "name" | "company" | "leads";

const ANYONE = "any";
const UNASSIGNED = "none";

function sortRows(rows: ContactSummary[], sort: SortState<SortKey>, locale: string): ContactSummary[] {
  const sign = sort.direction === "asc" ? 1 : -1;
  return rows.slice().sort((a, b) => {
    if (sort.key === "leads") return sign * (a.leadCount - b.leadCount) || a.name.localeCompare(b.name, locale);
    if (sort.key === "company") return sign * (a.company ?? "").localeCompare(b.company ?? "", locale) || a.name.localeCompare(b.name, locale);
    return sign * a.name.localeCompare(b.name, locale);
  });
}

export function ContactsScreen({ ws }: { ws: string }) {
  const { t } = useI18n();
  const session = useSession(ws);
  // Oturum yüklenene kadar düğme yerinde durur; yüklendikten sonra ekleme yetkisi yoksa gizlenir.
  const mayAdd = !session.data || canAdd(session.data, "contacts");
  const [query, setQuery] = useState("");
  const [responsible, setResponsible] = useState(ANYONE);
  const [adding, setAdding] = useState(false);
  const addRef = useRef<HTMLButtonElement>(null);
  const { sort, toggle, directionOf } = useSort<SortKey>({ key: "name", direction: "asc" });
  const settled = useDebounced(query.trim());
  const contacts = useContacts(ws, settled);
  const [exportResult, setExportResult] = useState<{ text: string; warning: boolean } | null>(null);

  const locale = session.data?.workspace.locale ?? "tr-TR";
  const visible = (contacts.data ?? []).filter((contact) =>
    responsible === ANYONE ? true : responsible === UNASSIGNED ? contact.responsible === null : contact.responsible?.id === responsible,
  );
  const rows = sortRows(visible, sort, locale);
  const narrowed = settled !== "" || responsible !== ANYONE;
  const sortTitle = (column: string) => fill(t.leads.sortBy, { column });

  return (
    <>
      <ScreenHeader
        title={t.contacts.title}
        after={
          <p role="status" className="shrink-0 rounded-sm bg-surface-strong px-1.5 py-0.5 text-xs font-medium text-muted tabular-nums empty:hidden">
            {contacts.data ? fill(t.contacts.count, { count: rows.length }) : ""}
          </p>
        }
      >
        {canExport(session.data, "contacts") ? (
          <ExportButton path={`/api/w/${ws}/contacts/export${settled ? `?q=${encodeURIComponent(settled)}` : ""}`} onResult={setExportResult} />
        ) : null}
        {mayAdd ? (
          <Button ref={addRef} variant="primary" size="sm" icon={<Plus aria-hidden />} onClick={() => setAdding(true)}>
            {t.contacts.add}
          </Button>
        ) : null}
      </ScreenHeader>

      <div role="search" aria-label={t.contacts.searchLabel} className="flex shrink-0 flex-wrap items-center gap-2 border-b bg-bg px-4 py-2 md:px-5">
        <label htmlFor="contacts-search" className="sr-only">
          {t.contacts.searchLabel}
        </label>
        <SearchInput
          id="contacts-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t.contacts.searchPlaceholder}
          className="w-full sm:w-72"
        />
        <Select
          variant="ghost"
          aria-label={t.common.responsibleFilter}
          value={responsible}
          onValueChange={setResponsible}
          className="w-full max-w-fit font-medium"
          options={[
            { value: ANYONE, label: t.common.allResponsible },
            ...(session.data?.users ?? []).map((user) => ({ value: user.id, label: user.name })),
            { value: UNASSIGNED, label: t.common.unassigned },
          ]}
        />
        {narrowed ? (
          <Button
            variant="ghost"
            size="sm"
            icon={<X aria-hidden />}
            onClick={() => {
              setQuery("");
              setResponsible(ANYONE);
            }}
          >
            {t.filter.clear}
          </Button>
        ) : null}
      </div>

      {exportResult ? (
        <div className="shrink-0 px-4 py-3 md:px-5">
          <Notice tone={exportResult.warning ? "warning" : "success"} icon={exportResult.warning ? <TriangleAlert aria-hidden /> : <Check aria-hidden />}>
            {exportResult.text}
          </Notice>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col overflow-auto bg-canvas">
        {contacts.isPending ? (
          <div aria-busy className="flex flex-col">
            <div className="h-9 border-b bg-surface" />
            {[0, 1, 2, 3, 4].map((index) => (
              <div key={index} className="flex h-11 items-center gap-3 border-b px-4 md:px-5">
                <Skeleton className="size-6" />
                <Skeleton className="h-4 w-1/5" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="ml-auto h-4 w-10" />
              </div>
            ))}
          </div>
        ) : contacts.isError ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <EmptyState
              icon={<TriangleAlert />}
              title={t.common.loadFailed}
              action={
                <Button variant="secondary" onClick={() => void contacts.refetch()}>
                  {t.common.retry}
                </Button>
              }
            />
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-1 items-center justify-center p-6">
            {narrowed ? (
              <EmptyState
                icon={<SearchX />}
                title={t.contacts.noResultsTitle}
                body={settled ? fill(t.contacts.noResultsBody, { query: settled }) : t.filter.filteredEmptyBody}
              />
            ) : (
              <EmptyState
                icon={<Users />}
                title={t.contacts.emptyTitle}
                body={t.contacts.emptyBody}
                action={
                  mayAdd ? (
                    <Button variant="primary" size="sm" icon={<Plus aria-hidden />} onClick={() => setAdding(true)}>
                      {t.contacts.add}
                    </Button>
                  ) : undefined
                }
              />
            )}
          </div>
        ) : (
          <table className={cn(tableClass, "min-w-3xl bg-bg")}>
            <thead className={theadClass}>
              <tr>
                {/* Ad başlığı avatar sütununu da kapsar. */}
                <SortTh label={t.contacts.colName} direction={directionOf("name")} onSort={() => toggle("name")} title={sortTitle(t.contacts.colName)} colSpan={2} />
                <SortTh
                  label={t.contacts.colCompany}
                  direction={directionOf("company")}
                  onSort={() => toggle("company")}
                  title={sortTitle(t.contacts.colCompany)}
                />
                <SortTh label={t.contacts.colPhone} className="w-44" />
                <SortTh label={t.contacts.colEmail} />
                <SortTh label={t.contacts.colResponsible} className="w-44" />
                <SortTh
                  label={t.contacts.colLeads}
                  direction={directionOf("leads")}
                  onSort={() => toggle("leads")}
                  title={sortTitle(t.contacts.colLeads)}
                  align="right"
                  className="w-24"
                />
              </tr>
            </thead>
            <tbody>
              {rows.map((contact) => (
                <tr key={contact.id} className={rowClass()}>
                  {/* Avatar süstür; satır başlığı (ad) yalnız adı içerir. */}
                  <td aria-hidden className="h-11 w-0 border-b py-1.5 pr-0 pl-4 md:pl-5">
                    <Avatar name={contact.name} size="sm" locale={locale} decorative />
                  </td>
                  <th scope="row" className={cn(bodyCell, "max-w-xs font-normal")}>
                    <Link href={`/w/${ws}/contacts/${contact.id}`} className={nameLink}>
                      {contact.name}
                    </Link>
                  </th>
                  <td className={cn(bodyCell, "max-w-56")}>
                    {contact.companyId && contact.company ? (
                      <Link href={`/w/${ws}/companies/${contact.companyId}`} className={cn(subtleLink, "block")}>
                        {contact.company}
                      </Link>
                    ) : (
                      <span className="text-muted">{t.common.none}</span>
                    )}
                  </td>
                  <td className={cn(bodyCell, "whitespace-nowrap text-fg tabular-nums")}>{contact.phone ?? <span className="text-muted">{t.common.none}</span>}</td>
                  <td className={cn(bodyCell, "max-w-60 truncate text-fg")}>{contact.email ?? <span className="text-muted">{t.common.none}</span>}</td>
                  <td className={cn(bodyCell, "max-w-48")}>
                    {contact.responsible ? (
                      <span className="flex min-w-0 items-center gap-2 text-fg">
                        <Avatar name={contact.responsible.name} size="sm" locale={locale} decorative />
                        <span className="truncate">{contact.responsible.name}</span>
                      </span>
                    ) : (
                      <span className="text-muted">{t.common.unassigned}</span>
                    )}
                  </td>
                  <td className={cn(bodyCell, "text-right tabular-nums", contact.leadCount > 0 ? "font-medium text-fg" : "text-muted")}>{contact.leadCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <NewContactDialog ws={ws} locale={locale} open={adding} onOpenChange={setAdding} returnFocusTo={addRef} />
    </>
  );
}
