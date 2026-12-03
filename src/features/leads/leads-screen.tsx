"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Download, Ellipsis, Funnel, Kanban, List, ListChecks, Plus, Tags, Trash2, TriangleAlert, Undo2, Upload } from "lucide-react";
import { ScreenHeader } from "@/components/app/shell";
import { Avatar } from "@/components/ui/avatar";
import { Button, segmentClass, segmentRail } from "@/components/ui/button";
import { cn } from "@/components/ui/cn";
import { EmptyState, Notice, Skeleton } from "@/components/ui/feedback";
import { Menu, type MenuItem } from "@/components/ui/overlay";
import { bodyCell, headCell, nameLink, rowClass, SortTh, tableClass, theadClass, useSort, type SortState } from "@/components/ui/sort-th";
import { Tag } from "@/components/ui/tag";
import { Checkbox } from "@/components/ui/toggle";
import { NewLeadDialog } from "@/features/board/new-lead-dialog";
import { FilterBar } from "@/features/filter/filter-bar";
import { TagsDialog } from "@/features/tags/tags-dialog";
import { emptyFilter, isFiltered, toLeadFilter, type LeadFilterState } from "@/features/filter/filter-state";
import { fill, useI18n } from "@/i18n";
import { BulkBar } from "./bulk-bar";
import { useExport } from "./export-button";
import { ImportDialog } from "./import-dialog";
import { errorText } from "@/lib/errors";
import { formatAgo, formatMoney } from "@/lib/format";
import { filterQuery, useDebounced, useLeads, useNow, useRestoreLead, useSession } from "@/lib/hooks";
import { canAdd, canExport } from "@/lib/rights";
import type { BulkResult, Id, LeadSummary } from "@/lib/types";

type SortKey = "name" | "price" | "updated";
type Sort = SortState<SortKey>;

function sortLeads(rows: LeadSummary[], sort: Sort, locale: string): LeadSummary[] {
  const sign = sort.direction === "asc" ? 1 : -1;
  return rows.slice().sort((a, b) => {
    if (sort.key === "name") return sign * a.name.localeCompare(b.name, locale);
    if (sort.key === "price") return sign * (a.priceMinor - b.priceMinor);
    return sign * a.updatedAt.localeCompare(b.updatedAt);
  });
}

export function LeadsScreen({ ws }: { ws: string }) {
  const { t } = useI18n();
  const session = useSession(ws);
  // Oturum yüklenene kadar düğme yerinde durur; yüklendikten sonra ekleme yetkisi yoksa gizlenir.
  const mayAdd = !session.data || canAdd(session.data, "leads");
  const now = useNow();
  const [filterState, setFilterState] = useState<LeadFilterState>(emptyFilter);
  const { sort, toggle, directionOf } = useSort<SortKey>({ key: "updated", direction: "desc" });
  const [newLeadOpen, setNewLeadOpen] = useState(false);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const settledQuery = useDebounced(filterState.query);
  const leadFilter = toLeadFilter(filterState, "list", settledQuery);
  const leads = useLeads(ws, leadFilter);
  // Kaynaklar ekranındaki "Excel ve CSV" karosu buraya ?import=1 ile gelir; pencere açık başlar.
  const [importOpen, setImportOpen] = useState(useSearchParams().get("import") === "1");
  const [tagsOpen, setTagsOpen] = useState(false);
  const restore = useRestoreLead(ws);
  // Çöp kutusu görünümü: satırlar bağlantı değildir (silinmiş lead'in kartı açılmaz), seçim yerine "Geri al" vardır.
  const trash = filterState.status === "deleted";
  const moreRef = useRef<HTMLButtonElement>(null);

  const locale = session.data?.workspace.locale ?? "tr-TR";
  const allStages = (session.data?.pipelines ?? []).flatMap((pipeline) => pipeline.stages);
  const stages = new Map(allStages.map((stage) => [stage.id, stage]));
  const rows = sortLeads(leads.data ?? [], sort, locale);
  const filtered = isFiltered(filterState, "list");

  // Seçim: süzgeç değişince listede kalmayan lead'ler seçimden kendiliğinden düşer.
  const [picked, setPicked] = useState<ReadonlySet<Id>>(new Set());
  const [outcome, setOutcome] = useState<{ text: string; warning: boolean } | null>(null);
  const selectedIds = rows.filter((lead) => picked.has(lead.id)).map((lead) => lead.id);
  const allSelected = rows.length > 0 && selectedIds.length === rows.length;

  function pick(id: Id, on: boolean) {
    setOutcome(null);
    setPicked((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  const exporter = useExport(setOutcome);
  // Dışa aktarma ekrandaki süzgeci kullanır: listede ne görünüyorsa o iner.
  const moreItems: MenuItem[] = [
    ...(session.data?.user.isAdmin ? [{ label: t.transfer.import, icon: <Upload aria-hidden />, onSelect: () => setImportOpen(true) }] : []),
    ...(session.data ? [{ label: t.tags.manage, icon: <Tags aria-hidden />, onSelect: () => setTagsOpen(true) }] : []),
    ...(canExport(session.data, "leads") && !trash
      ? [{ label: t.transfer.export, icon: <Download aria-hidden />, disabled: exporter.pending, onSelect: () => void exporter.run(`/api/w/${ws}/leads/export?${filterQuery(leadFilter)}`) }]
      : []),
  ];

  function onBulkDone(mode: string, result: BulkResult) {
    const done = fill(mode === "delete" ? t.bulk.deleted : t.bulk.done, { count: result.done });
    const reasons = [...new Set(result.skipped.map((item) => (t.bulk.reasons as Record<string, string>)[item.reason] ?? t.bulk.reasons.other))];
    const skipped = result.skipped.length ? ` ${fill(t.bulk.skipped, { count: result.skipped.length, reasons: reasons.join(", ") })}` : "";
    setOutcome({ text: done + skipped, warning: result.skipped.length > 0 });
    // Atlananlar seçili kalır: kullanıcı hangileri olduğunu görür.
    setPicked(new Set(result.skipped.map((item) => item.id)));
  }

  const columns: Array<{ label: string; key?: SortKey; align?: "right"; width?: string }> = [
    { label: t.leads.colName, key: "name" },
    { label: t.leads.colStage, width: "w-40" },
    { label: t.leads.colContact },
    { label: t.leads.colPrice, key: "price", align: "right", width: "w-32" },
    { label: t.leads.colResponsible, width: "w-44" },
    { label: t.leads.colUpdated, key: "updated", width: "w-32" },
  ];

  return (
    <>
      <ScreenHeader
        title={t.leads.title}
        after={
          <p role="status" className="shrink-0 rounded-sm bg-surface-strong px-1.5 py-0.5 text-xs font-medium text-muted tabular-nums empty:hidden">
            {leads.data ? fill(t.leads.count, { count: rows.length }) : ""}
          </p>
        }
      >
        <nav aria-label={t.board.title} className={segmentRail}>
          <Link href={`/w/${ws}/pipelines`} className={segmentClass(false)}>
            <Kanban aria-hidden />
            {t.board.viewBoard}
          </Link>
          <span aria-current="page" className={segmentClass(true)}>
            <List aria-hidden />
            {t.board.viewList}
          </span>
        </nav>
        {moreItems.length > 0 ? (
          <Menu
            items={moreItems}
            trigger={
              <Button ref={moreRef} variant="ghost" size="sm" iconOnly aria-label={t.transfer.more}>
                <Ellipsis aria-hidden />
              </Button>
            }
          />
        ) : null}
        {mayAdd ? (
          <Button
            ref={addButtonRef}
            variant="primary"
            size="sm"
            icon={<Plus aria-hidden />}
            onClick={() => setNewLeadOpen(true)}
            disabled={!session.data}
          >
            <span className="sr-only sm:not-sr-only">{t.board.addLead}</span>
          </Button>
        ) : null}
      </ScreenHeader>

      <FilterBar
        ws={ws}
        session={session.data}
        scope="list"
        value={filterState}
        onChange={setFilterState}
        stages={allStages.filter((stage) => stage.kind === "open" || stage.kind === "incoming")}
      />

      {session.data && selectedIds.length > 0 && !trash ? (
        <BulkBar ws={ws} session={session.data} ids={selectedIds} onClear={() => setPicked(new Set())} onDone={onBulkDone} />
      ) : null}
      {outcome ? (
        <div className="shrink-0 px-4 py-3 md:px-5">
          <Notice tone={outcome.warning ? "warning" : "success"} icon={outcome.warning ? <TriangleAlert aria-hidden /> : <Check aria-hidden />}>
            {outcome.text}
          </Notice>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1 flex-col overflow-auto bg-canvas">
        {leads.isPending ? (
          <div aria-busy className="flex flex-col">
            <div className="h-9 border-b bg-surface" />
            {[0, 1, 2, 3, 4].map((index) => (
              <div key={index} className="flex h-11 items-center gap-4 border-b px-4 md:px-5">
                <Skeleton className="size-5" />
                <Skeleton className="h-4 w-1/4" />
                <Skeleton className="h-4 w-20" />
                <Skeleton className="ml-auto h-4 w-24" />
              </div>
            ))}
          </div>
        ) : leads.isError ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <EmptyState
              icon={<TriangleAlert />}
              title={t.common.loadFailed}
              action={
                <Button variant="secondary" onClick={() => void leads.refetch()}>
                  {t.common.retry}
                </Button>
              }
            />
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-1 items-center justify-center p-6">
            {trash ? (
              <EmptyState icon={<Trash2 />} title={t.leads.trashEmptyTitle} body={t.leads.trashEmptyBody} />
            ) : filtered ? (
              <EmptyState
                icon={<Funnel />}
                title={t.filter.filteredEmptyTitle}
                body={t.filter.filteredEmptyBody}
                action={
                  <Button variant="secondary" size="sm" onClick={() => setFilterState(emptyFilter)}>
                    {t.filter.clear}
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={<ListChecks />}
                title={t.leads.emptyTitle}
                body={t.leads.emptyBody}
                action={
                  mayAdd ? (
                    <Button variant="primary" size="sm" icon={<Plus aria-hidden />} onClick={() => setNewLeadOpen(true)}>
                      {t.board.addLead}
                    </Button>
                  ) : undefined
                }
              />
            )}
          </div>
        ) : (
          <table className={cn(tableClass, "min-w-4xl bg-bg")}>
            <thead className={theadClass}>
              <tr>
                {trash ? null : (
                  <th scope="col" className={cn(headCell, "w-12")}>
                    <span className="flex items-center">
                      <Checkbox
                        large
                        checked={allSelected ? true : selectedIds.length > 0 ? "indeterminate" : false}
                        onCheckedChange={(checked) => {
                          setOutcome(null);
                          setPicked(checked === true ? new Set(rows.map((lead) => lead.id)) : new Set());
                        }}
                        aria-label={t.bulk.selectAll}
                      />
                    </span>
                  </th>
                )}
                {columns.map((column) => {
                  const key = column.key;
                  return (
                    <SortTh
                      key={column.label}
                      label={column.label}
                      align={column.align}
                      direction={key ? directionOf(key) : null}
                      onSort={key ? () => toggle(key) : undefined}
                      title={fill(t.leads.sortBy, { column: column.label })}
                      className={column.width}
                    />
                  );
                })}
                {trash ? (
                  <th scope="col" className={headCell}>
                    <span className="sr-only">{t.leads.colActions}</span>
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((lead) => {
                const stage = stages.get(lead.stageId);
                const selected = picked.has(lead.id);
                return (
                  <tr key={lead.id} className={rowClass(selected)}>
                    {trash ? null : (
                      <td className={bodyCell}>
                        <span className="flex items-center">
                          <Checkbox large checked={selected} onCheckedChange={(checked) => pick(lead.id, checked === true)} aria-label={fill(t.bulk.selectOne, { name: lead.name })} />
                        </span>
                      </td>
                    )}
                    <th scope="row" className={cn(bodyCell, "max-w-xs font-normal")}>
                      {trash ? (
                        <span className="block truncate font-medium text-fg">{lead.name}</span>
                      ) : (
                        <Link href={`/w/${ws}/leads/${lead.id}`} className={nameLink}>
                          {lead.name}
                        </Link>
                      )}
                    </th>
                    <td className={bodyCell}>{stage ? <Tag color={stage.color}>{stage.name}</Tag> : <span className="text-muted">{t.common.none}</span>}</td>
                    <td className={cn(bodyCell, "max-w-64")}>
                      {lead.contactName || lead.companyName ? (
                        <span className="flex min-w-0 items-center gap-2">
                          {lead.contactName ? <Avatar name={lead.contactName} size="sm" locale={locale} decorative /> : null}
                          <span className="min-w-0 truncate">
                            {lead.contactName ? <span className="text-fg">{lead.contactName}</span> : null}
                            {lead.contactName && lead.companyName ? <span aria-hidden className="text-muted">, </span> : null}
                            {lead.companyName ? <span className={lead.contactName ? "text-muted" : "text-fg"}>{lead.companyName}</span> : null}
                          </span>
                        </span>
                      ) : (
                        <span className="text-muted">{t.common.none}</span>
                      )}
                    </td>
                    <td className={cn(bodyCell, "text-right whitespace-nowrap tabular-nums")}>
                      {lead.priceMinor > 0 ? (
                        <span className="font-medium text-fg">{formatMoney(lead.priceMinor, lead.currency, locale)}</span>
                      ) : (
                        <span className="text-muted">{t.common.none}</span>
                      )}
                    </td>
                    <td className={cn(bodyCell, "max-w-48")}>
                      {lead.responsible ? (
                        <span className="flex min-w-0 items-center gap-2 text-fg">
                          <Avatar name={lead.responsible.name} size="sm" locale={locale} decorative />
                          <span className="truncate">{lead.responsible.name}</span>
                        </span>
                      ) : (
                        <span className="text-muted">{t.common.unassigned}</span>
                      )}
                    </td>
                    <td className={cn(bodyCell, "whitespace-nowrap text-muted tabular-nums")}>{formatAgo(lead.updatedAt, now, t.time)}</td>
                    {trash ? (
                      <td className={cn(bodyCell, "text-right")}>
                        <Button
                          size="sm"
                          icon={<Undo2 aria-hidden />}
                          aria-label={fill(t.leads.restoreLabel, { name: lead.name })}
                          disabled={restore.isPending}
                          onClick={() =>
                            restore.mutateAsync(lead.id).then(
                              () => setOutcome({ text: fill(t.leads.restored, { name: lead.name }), warning: false }),
                              (error: unknown) => setOutcome({ text: errorText(error, t), warning: true }),
                            )
                          }
                        >
                          {t.leads.restore}
                        </Button>
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {session.data ? (
        <>
          <NewLeadDialog ws={ws} session={session.data} open={newLeadOpen} onOpenChange={setNewLeadOpen} returnFocusTo={addButtonRef} />
          <ImportDialog ws={ws} session={session.data} open={importOpen && session.data.user.isAdmin} onOpenChange={setImportOpen} returnFocusTo={moreRef} />
          <TagsDialog ws={ws} canEdit={session.data.user.isAdmin} open={tagsOpen} onOpenChange={setTagsOpen} returnFocusTo={moreRef} />
        </>
      ) : null}
    </>
  );
}
