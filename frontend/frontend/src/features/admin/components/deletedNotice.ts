"use client";

import { useEffect, useState } from "react";

type ListPage = "courses" | "events" | "trainers";
type Deleted = { id: string; name: string };

// In memory and not in the address: anyone can write a link, and the list page would show its text
// to staff as the portal's own message.
let pending: { page: ListPage; record: Deleted } | undefined;

/** Called by an editor after a delete, just before it opens the list page. */
export function noteDeleted(page: ListPage, { id, name }: Deleted) {
  pending = { page, record: { id, name } };
}

/** The record deleted just before this visit, once. */
export function useDeleted(page: ListPage) {
  const [deleted, setDeleted] = useState<Deleted>();

  // Next keeps visited pages mounted, and effects run again on each visit.
  useEffect(() => {
    const record = pending?.page === page ? pending.record : undefined;
    // Later, because React runs effects twice in development.
    queueMicrotask(() => {
      pending = undefined;
      setDeleted(record);
    });
  }, [page]);

  return deleted;
}
