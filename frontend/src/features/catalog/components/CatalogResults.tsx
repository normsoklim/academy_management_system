import {
  catalogItems,
  categoryCounts,
  paginate,
  parseCatalogQuery,
  type RawParams,
} from "../query";
import { CatalogList } from "./CatalogList";
import { FilterForm } from "./FilterForm";
import { FilterSheet } from "./FilterSheet";

// Everything that depends on the query string. Reading searchParams must sit inside Suspense.
export async function CatalogResults({ searchParams }: { searchParams: Promise<RawParams> }) {
  const q = parseCatalogQuery(await searchParams);
  return (
    <CatalogList
      q={q}
      start={{
        ...paginate(catalogItems(q), q.page),
        categoryCounts: categoryCounts(catalogItems(q, true)),
      }}
      filters={<FilterForm q={q} id="side" showHeader />}
      sheet={
        <FilterSheet>
          <FilterForm q={q} id="sheet" showHeader={false} />
        </FilterSheet>
      }
    />
  );
}
