type Read = { ok: boolean; text: string };
const waiting = new Map<string, Promise<Read>>();

/**
 * Reads a dev store. Callers that ask while the same read is on its way share it: pricing one list
 * of courses for a member otherwise reads the same stores hundreds of times. Nothing is kept after
 * the answer, and everyone parses their own copy, so a caller may change what it gets.
 */
export async function readStore<T>(url: string): Promise<T | null> {
  let read = waiting.get(url);
  if (!read) {
    read = fetch(url, { cache: "no-store" })
      .then(async (response) => ({ ok: response.ok, text: await response.text() }))
      .finally(() => {
        if (waiting.get(url) === read) waiting.delete(url);
      });
    waiting.set(url, read);
  }
  const { ok, text } = await read;
  return ok ? (JSON.parse(text) as T) : null;
}

/** Changes a dev store at `url`. A read after this never joins one that began before it. */
export async function changeStore(url: string, init: RequestInit, query = "") {
  try {
    return await fetch(url + query, init);
  } finally {
    waiting.delete(url);
  }
}
