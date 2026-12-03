"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, Check, Plus, SearchX, TriangleAlert } from "lucide-react";
import { ScreenHeader } from "@/components/app/shell";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { EmptyState, Notice, Skeleton } from "@/components/ui/feedback";
import { Field, Input, SearchInput } from "@/components/ui/field";
import { Dialog } from "@/components/ui/overlay";
import { bodyCell, nameLink, rowClass, SortTh, tableClass, theadClass, useSort, type SortState } from "@/components/ui/sort-th";
import { fill, useI18n } from "@/i18n";
import { errorText } from "@/lib/errors";
import { useCompanies, useCreateCompany, useDebounced, useSession } from "@/lib/hooks";
import { canAdd, canExport } from "@/lib/rights";
import { ExportButton } from "@/features/leads/export-button";
import type { CompanySummary } from "@/lib/types";

type SortKey = "name" | "contacts" | "leads";

function sortRows(rows: CompanySummary[], sort: SortState<SortKey>, locale: string): CompanySummary[] {
  const sign = sort.direction === "asc" ? 1 : -1;
  return rows.slice().sort((a, b) => {
    if (sort.key === "contacts") return sign * (a.contactCount - b.contactCount) || a.name.localeCompare(b.name, locale);
    if (sort.key === "leads") return sign * (a.leadCount - b.leadCount) || a.name.localeCompare(b.name, locale);
    return sign * a.name.localeCompare(b.name, locale);
  });
}

/** Yeni şirket: yalnız ad. Eklenince şirket kartı açılır; geri kalan bilgiler orada girilir. */
function NewCompanyForm({ ws, onDone }: { ws: string; onDone: () => void }) {
  const { t } = useI18n();
  const router = useRouter();
  const create = useCreateCompany(ws);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (name.trim() === "") {
      setError(t.companies.nameRequired);
      return;
    }
    setError(null);
    create.mutate(
      { name },
      {
        onSuccess: (company) => {
          onDone();
          router.push(`/w/${ws}/companies/${company.id}`);
        },
        onError: (problem) => setError(errorText(problem, t)),
      },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Field id="company-name" label={t.companies.name} error={error ?? undefined} required>
        <Input
          id="company-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={255}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          required
          autoFocus
        />
      </Field>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="ghost" onClick={onDone}>
          {t.common.cancel}
        </Button>
        <Button type="submit" variant="primary" loading={create.isPending}>
          {t.companies.submit}
        </Button>
      </div>
    </form>
  );
}

export function CompaniesScreen({ ws }: { ws: string }) {
  const { t } = useI18n();
  const session = useSession(ws);
  // Oturum yüklenene kadar düğme yerinde durur; yüklendikten sonra ekleme yetkisi yoksa gizlenir.
  const mayAdd = !session.data || canAdd(session.data, "companies");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const addRef = useRef<HTMLButtonElement>(null);
  const { sort, toggle, directionOf } = useSort<SortKey>({ key: "name", direction: "asc" });
  const settled = useDebounced(query.trim());
  const companies = useCompanies(ws, settled);
  const [exportResult, setExportResult] = useState<{ text: string; warning: boolean } | null>(null);

  const locale = session.data?.workspace.locale ?? "tr-TR";
  const rows = sortRows(companies.data ?? [], sort, locale);
  const sortTitle = (column: string) => fill(t.leads.sortBy, { column });

  return (
    <>
      <ScreenHeader
        title={t.companies.title}
        after={
          <p role="status" className="shrink-0 rounded-sm bg-surface-strong px-1.5 py-0.5 text-xs font-medium text-muted tabular-nums empty:hidden">
            {companies.data ? fill(t.companies.count, { count: rows.length }) : ""}
          </p>
        }
      >
        {canExport(session.data, "companies") ? (
          <ExportButton path={`/api/w/${ws}/companies/export${settled ? `?q=${encodeURIComponent(settled)}` : ""}`} onResult={setExportResult} />
        ) : null}
        {mayAdd ? (
          <Button ref={addRef} variant="primary" size="sm" icon={<Plus aria-hidden />} onClick={() => setAdding(true)}>
            {t.companies.add}
          </Button>
        ) : null}
      </ScreenHeader>

      <div role="search" aria-label={t.companies.searchLabel} className="flex shrink-0 flex-wrap items-center gap-2 border-b bg-bg px-4 py-2 md:px-5">
        <label htmlFor="companies-search" className="sr-only">
          {t.companies.searchLabel}
        </label>
        <SearchInput
          id="companies-search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t.companies.searchPlaceholder}
          className="w-full sm:w-72"
        />
      </div>

      {exportResult ? (
        <div className="shrink-0 px-4 py-3 md:px-5">
          <Notice tone={exportResult.warning ? "warning" : "success"} icon={exportResult.warning ? <TriangleAlert aria-hidden /> : <Check aria-hidden />}>
            {exportResult.text}
          </Notice>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col overflow-auto bg-canvas">
        {companies.isPending ? (
          <div aria-busy className="flex flex-col">
            <div className="h-9 border-b bg-surface" />
            {[0, 1, 2, 3].map((index) => (
              <div key={index} className="flex h-11 items-center gap-3 border-b px-4 md:px-5">
                <Skeleton className="size-6" />
                <Skeleton className="h-4 w-1/4" />
                <Skeleton className="ml-auto h-4 w-10" />
                <Skeleton className="h-4 w-10" />
              </div>
            ))}
          </div>
        ) : companies.isError ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <EmptyState
              icon={<TriangleAlert />}
              title={t.common.loadFailed}
              action={
                <Button variant="secondary" onClick={() => void companies.refetch()}>
                  {t.common.retry}
                </Button>
              }
            />
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-1 items-center justify-center p-6">
            {settled ? (
              <EmptyState icon={<SearchX />} title={t.companies.noResultsTitle} body={fill(t.companies.noResultsBody, { query: settled })} />
            ) : (
              <EmptyState
                icon={<Building2 />}
                title={t.companies.emptyTitle}
                body={t.companies.emptyBody}
                action={
                  mayAdd ? (
                    <Button variant="primary" size="sm" icon={<Plus aria-hidden />} onClick={() => setAdding(true)}>
                      {t.companies.add}
                    </Button>
                  ) : undefined
                }
              />
            )}
          </div>
        ) : (
          <table className={cn(tableClass, "min-w-xl bg-bg")}>
            <thead className={theadClass}>
              <tr>
                <SortTh label={t.companies.colName} direction={directionOf("name")} onSort={() => toggle("name")} title={sortTitle(t.companies.colName)} />
                <SortTh
                  label={t.companies.colContacts}
                  direction={directionOf("contacts")}
                  onSort={() => toggle("contacts")}
                  title={sortTitle(t.companies.colContacts)}
                  align="right"
                  className="w-28"
                />
                <SortTh
                  label={t.companies.colLeads}
                  direction={directionOf("leads")}
                  onSort={() => toggle("leads")}
                  title={sortTitle(t.companies.colLeads)}
                  align="right"
                  className="w-28"
                />
                <SortTh label={t.companies.colResponsible} className="w-56" />
              </tr>
            </thead>
            <tbody>
              {rows.map((company) => (
                <tr key={company.id} className={rowClass()}>
                  <th scope="row" className={cn(bodyCell, "max-w-sm font-normal")}>
                    <span className="flex min-w-0 items-center gap-3">
                      {/* Şirketin küçük simge kutusu süstür (metin içermez). */}
                      <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-md bg-surface-strong text-muted">
                        <Building2 className="size-3.5" />
                      </span>
                      <Link href={`/w/${ws}/companies/${company.id}`} className={cn(nameLink, "min-w-0")}>
                        {company.name}
                      </Link>
                    </span>
                  </th>
                  <td className={cn(bodyCell, "text-right tabular-nums", company.contactCount > 0 ? "font-medium text-fg" : "text-muted")}>{company.contactCount}</td>
                  <td className={cn(bodyCell, "text-right tabular-nums", company.leadCount > 0 ? "font-medium text-fg" : "text-muted")}>{company.leadCount}</td>
                  <td className={cn(bodyCell, "max-w-56")}>
                    {company.responsible ? (
                      <span className="flex min-w-0 items-center gap-2 text-fg">
                        <Avatar name={company.responsible.name} size="sm" locale={locale} decorative />
                        <span className="truncate">{company.responsible.name}</span>
                      </span>
                    ) : (
                      <span className="text-muted">{t.common.unassigned}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Dialog title={t.companies.newTitle} closeLabel={t.common.close} open={adding} onOpenChange={setAdding} returnFocusTo={addRef}>
        <NewCompanyForm ws={ws} onDone={() => setAdding(false)} />
      </Dialog>
    </>
  );
}
