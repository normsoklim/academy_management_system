"use client";

import { flexRender, type RowData } from "@tanstack/react-table";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import { Button } from "./button";
import { buildCsv, downloadCsv, type CsvValue } from "./csv";
import { setQuery } from "./query";
import { adminTable, type AdminColumnDef } from "./table";

export type CsvColumn<TData> = {
  header: string;
  value: (row: TData) => CsvValue;
};

export type DataTableProps<TData extends RowData> = {
  data: TData[];
  columns: AdminColumnDef<TData>[];
  /** Accessible table caption; hidden visually. */
  caption?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  exportFilename?: string;
  /** Columns used for CSV export. When omitted, accessor columns are exported with their headers. */
  csvColumns?: CsvColumn<TData>[];
  /** Leaves out the CSV export button. */
  hideExport?: boolean;
  /** Extra filter controls shown beside the search box (e.g. course or status selects). */
  toolbar?: ReactNode;
  initialPageSize?: number;
  pageSizeOptions?: number[];
  isLoading?: boolean;
  getRowId?: (row: TData, index: number) => string;
  /** Places the search box and export button in the page header instead of above the table. */
  header?: (controls: ReactNode) => ReactNode;
  /** Panel beside the table for the picked row; shows the first row until one is picked. */
  detail?: (row: TData) => ReactNode;
  /** Fixed panel beside the table. Ignored when `detail` is set. */
  aside?: ReactNode;
  /** Shows rows as a two-column card grid instead of a table. */
  renderCard?: (row: TData) => ReactNode;
};

function headerText(header: unknown, fallback: string) {
  return typeof header === "string" ? header : fallback;
}

const positiveInt = (value: string | null) =>
  value && /^[1-9]\d{0,5}$/.test(value) ? Number(value) : null;

function cellToCsvValue(value: unknown): CsvValue {
  if (value === null || value === undefined) return "";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return "";
}

// T5.1: reusable admin table. Sorting by column header, search across columns, page controls
// and CSV export of every matching row (not just the current page). Search (`q`), `page` and
// page `size` live in the URL, so use one table per page.
export function DataTable<TData extends RowData>({
  data,
  columns,
  caption,
  searchPlaceholder,
  emptyMessage,
  exportFilename = "export.csv",
  csvColumns,
  hideExport = false,
  toolbar,
  initialPageSize = 10,
  pageSizeOptions = [10, 25, 50],
  isLoading = false,
  getRowId,
  header,
  detail,
  aside,
  renderCard,
}: DataTableProps<TData>) {
  const t = useTranslations("Admin.table");
  const searchId = useId();
  const params = useSearchParams();
  const query = params.toString();
  const urlSearch = params.get("q") ?? "";
  const [picked, setPicked] = useState<{ id: string; query: string } | null>(null);
  const detailRef = useRef<HTMLElement>(null);

  const table = adminTable.useAppTable<TData>({
    data,
    columns,
    getRowId,
    globalFilterFn: "includesString",
    initialState: { globalFilter: urlSearch },
  });

  // The box keeps its own text so typing never waits for the URL. A search that arrives with a
  // link replaces it; a late echo of an earlier keystroke does not match the address bar.
  useEffect(() => {
    const current = new URLSearchParams(window.location.search).get("q") ?? "";
    if (urlSearch === current) table.setGlobalFilter(urlSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `table` changes on every render
  }, [urlSearch]);

  const search = (table.state.globalFilter ?? "") as string;
  const matchingRows = table.getSortedRowModel().rows;
  const matchingCount = matchingRows.length;
  const pageSize = positiveInt(params.get("size")) ?? initialPageSize;
  const pageCount = Math.max(1, Math.ceil(matchingCount / pageSize));
  const page = Math.min(positiveInt(params.get("page")) ?? 1, pageCount);
  const offset = (page - 1) * pageSize;
  const rows = matchingRows.slice(offset, offset + pageSize);
  const from = matchingCount === 0 ? 0 : offset + 1;
  const to = offset + rows.length;
  // A picked row that leaves the list (confirmed under "Pending") must not be swapped for the
  // next person while staff are still clicking. A new filter, search or page starts over.
  const selected = detail
    ? (rows.find((row) => row.id === picked?.id) ?? (picked?.query === query ? undefined : rows[0]))
    : undefined;
  const leafColumns = table.getAllLeafColumns();
  const columnCount = Math.max(
    1,
    table.getHeaderGroups()[0]?.headers.filter((header) => !header.isPlaceholder).length ?? 1,
  );

  function handleSearch(value: string) {
    table.setGlobalFilter(value);
    setQuery({ q: value });
  }

  const goToPage = (next: number) => setQuery({ page: next > 1 ? String(next) : "" });

  // The first cell's button has no handler of its own: its click (mouse or keyboard) bubbles here.
  function handleSelect(event: MouseEvent, id: string) {
    if ((event.target as Element).closest("a")) return;
    setPicked({ id, query });
    // Below 1360px the panel sits under the table, so bring it into view.
    detailRef.current?.scrollIntoView({ block: "nearest" });
  }

  function handleExport() {
    let headers: string[];
    let body: CsvValue[][];

    if (csvColumns?.length) {
      headers = csvColumns.map((column) => column.header);
      body = matchingRows.map((row) => csvColumns.map((column) => column.value(row.original)));
    } else {
      const exportable = leafColumns.filter(
        (column) =>
          column.columnDef.header !== undefined &&
          ("accessorKey" in column.columnDef || "accessorFn" in column.columnDef),
      );
      headers = exportable.map((column) => headerText(column.columnDef.header, column.id));
      body = matchingRows.map((row) =>
        exportable.map((column) => cellToCsvValue(row.getValue(column.id))),
      );
    }

    downloadCsv(exportFilename, buildCsv(headers, body));
  }

  const sizes = pageSizeOptions.includes(pageSize)
    ? pageSizeOptions
    : [...pageSizeOptions, pageSize].sort((a, b) => a - b);

  const controls = (
    <>
      <div className="relative max-sm:w-full">
        <label htmlFor={searchId} className="sr-only">
          {t("searchLabel")}
        </label>
        <input
          id={searchId}
          type="search"
          value={search}
          onChange={(event) => handleSearch(event.target.value)}
          placeholder={searchPlaceholder ?? t("search")}
          className="h-11 w-full rounded-md border border-admin-control bg-white px-4 text-sm text-admin-ink outline-none placeholder:text-admin-muted focus-visible:border-admin-ink/40 focus-visible:ring-3 focus-visible:ring-admin-ink/10 sm:w-70"
        />
      </div>
      {hideExport ? null : (
        <Button
          type="button"
          variant="outline"
          onClick={handleExport}
          disabled={matchingCount === 0 || isLoading}
          className="h-11 border-admin-control bg-white px-3.5 text-[13px] text-admin-ink hover:bg-admin-soft focus-visible:ring-admin-ink/20"
        >
          {t("export")}
        </Button>
      )}
    </>
  );

  const side = !detail ? (
    aside
  ) : selected ? (
    detail(selected.original)
  ) : rows.length > 0 ? (
    <p className="text-[13px] text-admin-muted">{t("selectHint")}</p>
  ) : null;
  const cards = renderCard && !isLoading && rows.length > 0 ? rows : null;

  const main = (
    <div
      className={cn(
        "min-w-0",
        !cards && "rounded-xl border border-admin-border bg-white p-4 md:px-6 md:py-5",
      )}
    >
      {toolbar || !header ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {toolbar}
          {header ? null : <div className="flex flex-wrap items-center gap-2.5">{controls}</div>}
        </div>
      ) : null}

      {cards && renderCard ? (
        <ul
          aria-label={caption}
          className={cn("grid gap-4 md:grid-cols-2", (toolbar || !header) && "mt-4")}
        >
          {cards.map((row) => (
            <li key={row.id}>{renderCard(row.original)}</li>
          ))}
        </ul>
      ) : (
        <div className={cn("relative overflow-x-auto", (toolbar || !header) && "mt-3.5")}>
          <table className="w-full min-w-[620px] border-collapse text-left text-[13px]">
            <caption className="sr-only">{caption ?? t("caption")}</caption>
            <thead className="border-b border-admin-border text-[11px] font-bold tracking-[0.07em] text-admin-muted uppercase">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    const sorted = header.column.getIsSorted();
                    const canSort = header.column.getCanSort();
                    const ariaSort =
                      sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined;
                    return (
                      <th
                        key={header.id}
                        scope="col"
                        aria-sort={ariaSort}
                        className="px-2 py-3 font-bold tracking-[0.07em] whitespace-nowrap"
                      >
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            onClick={(event) => {
                              header.column.getToggleSortingHandler()?.(event);
                              goToPage(1);
                            }}
                            className="group inline-flex cursor-pointer items-center gap-1.5 rounded-md uppercase outline-none hover:text-admin-ink focus-visible:ring-3 focus-visible:ring-admin-ink/20"
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {sorted === "asc" ? (
                              <ArrowUpIcon aria-hidden="true" className="size-3.5 text-admin-ink" />
                            ) : sorted === "desc" ? (
                              <ArrowDownIcon
                                aria-hidden="true"
                                className="size-3.5 text-admin-ink"
                              />
                            ) : (
                              <ChevronsUpDownIcon
                                aria-hidden="true"
                                className="-mr-5 size-3.5 opacity-0 group-hover:opacity-60 group-focus-visible:opacity-60"
                              />
                            )}
                          </button>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 4 }).map((_, index) => (
                  <tr key={index} className="border-b border-admin-line last:border-0">
                    {Array.from({ length: columnCount }).map((__, cellIndex) => (
                      <td key={cellIndex} className="px-2 py-4">
                        <span className="block h-4 w-full max-w-40 animate-pulse rounded bg-admin-line" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columnCount}
                    className="px-2 py-12 text-center text-sm text-admin-muted"
                  >
                    {(data?.length ?? 0) === 0 ? (emptyMessage ?? t("empty")) : t("noResults")}
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr
                    key={row.id}
                    className={cn(
                      "group/row border-b border-admin-line transition-colors last:border-0 hover:bg-[#fdfbf8]",
                      detail && "cursor-pointer aria-[current=true]:bg-[#fbf7f2]",
                    )}
                    aria-current={selected?.id === row.id || undefined}
                    onClick={detail ? (event) => handleSelect(event, row.id) : undefined}
                  >
                    {row.getAllCells().map((cell) => (
                      <td key={cell.id} className="px-2 py-3 align-middle">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
      {isLoading ? (
        <p role="status" className="sr-only">
          {t("loading")}
        </p>
      ) : null}

      {matchingCount > 0 && !isLoading ? (
        <div className="flex flex-col gap-3 pt-3.5 text-[12px] text-admin-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            {detail ? `${t("selectHint")} ` : null}
            {t("range", { from, to, total: matchingCount })}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2">
              <span>{t("rowsPerPage")}</span>
              <select
                value={pageSize}
                onChange={(event) =>
                  setQuery({
                    size: Number(event.target.value) === initialPageSize ? "" : event.target.value,
                  })
                }
                className="h-9 rounded-sm border border-admin-border bg-white px-2 text-[12px] text-admin-ink outline-none focus-visible:ring-3 focus-visible:ring-admin-ink/20"
              >
                {sizes.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => goToPage(page - 1)}
                disabled={page <= 1}
                aria-label={t("previous")}
                className="border-admin-border bg-white text-admin-ink shadow-none hover:bg-admin-soft"
              >
                <ChevronLeftIcon aria-hidden="true" />
              </Button>
              <span className="px-2 text-xs font-semibold tabular-nums">
                {t("page", { page, pages: pageCount })}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => goToPage(page + 1)}
                disabled={page >= pageCount}
                aria-label={t("next")}
                className="border-admin-border bg-white text-admin-ink shadow-none hover:bg-admin-soft"
              >
                <ChevronRightIcon aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <>
      {header?.(controls)}
      {side ? (
        <div className="grid items-start gap-5 min-[1360px]:grid-cols-[minmax(0,1fr)_20rem]">
          {main}
          <aside
            ref={detailRef}
            // Using the panel picks its row, so it stays put when the list changes.
            onClickCapture={() => selected && setPicked({ id: selected.id, query })}
            className="min-w-0 scroll-mt-20 rounded-xl border border-admin-border bg-white p-4 md:px-6 md:py-5"
          >
            {side}
          </aside>
        </div>
      ) : (
        main
      )}
    </>
  );
}
