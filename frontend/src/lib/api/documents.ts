import { ApiError, apiFetch, getMe } from "./client";

/** Saves an invoice, receipt or credit note as a PDF. Returns what went wrong, or null. */
export async function downloadDocument(paymentId: string, documentId: string) {
  const path = `/payments/${encodeURIComponent(paymentId)}/documents/${encodeURIComponent(documentId)}`;
  try {
    // apiFetch surfaces the error answers and renews the session; the browser then saves the PDF.
    await apiFetch(path);
    window.location.assign(new URL(`/api/v1${path}`, window.location.origin));
    return null;
  } catch (e) {
    const code = e instanceof ApiError ? (e.body as { code?: string } | null)?.code : undefined;
    return code === "document_not_ready" ? "documentNotReady" : "generic";
  }
}

/** Fetches a file; apiFetch only reads JSON. `name` is the one the API gives it. */
export async function fetchFile(path: string) {
  const send = () => fetch(`/api/v1${path}`, { credentials: "include" });
  let response = await send();
  if (response.status === 401) {
    await getMe(); // renews the session, or goes to the sign-in page
    response = await send();
  }
  if (!response.ok) throw new ApiError(response.status, await response.json().catch(() => null));
  const name = /filename="([^"]+)"/.exec(response.headers.get("Content-Disposition") ?? "")?.[1];
  return { blob: await response.blob(), name };
}

/** Lets the browser save a file that is already loaded. */
export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
