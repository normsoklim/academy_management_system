import {
  columnFilteringFeature,
  createFilteredRowModel,
  createSortedRowModel,
  createTableHook,
  filterFn_includesString,
  globalFilteringFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  type ColumnDef,
  type RowData,
} from "@tanstack/react-table";

// T5.1: one shared table setup for every admin screen: sorting and search. DataTable pages the rows itself, from the URL.
// Features stay at module scope so table models are not rebuilt on each render.
export const adminTableFeatures = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  sortedRowModel: createSortedRowModel(),
  filteredRowModel: createFilteredRowModel(),
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    basic: sortFn_basic,
    datetime: sortFn_datetime,
    text: sortFn_text,
  },
  filterFns: { includesString: filterFn_includesString },
});

export const adminTable = createTableHook({ features: adminTableFeatures });

/** Columns for an admin table: build with `createAdminColumnHelper<Row>()` and `.columns([...])`. */
export type AdminColumnDef<TData extends RowData, TValue = unknown> = ColumnDef<
  typeof adminTableFeatures,
  TData,
  TValue
>;
