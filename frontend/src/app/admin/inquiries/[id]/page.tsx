import { redirect } from "next/navigation";

// Client-side session guard: pages render in the browser, so skip instant-navigation validation.
export const instant = false;

// Old links to one inquiry open it inside the inbox.
export default async function Page({ params }: PageProps<"/admin/inquiries/[id]">) {
  const { id } = await params;
  redirect(`/admin/inquiries?id=${encodeURIComponent(decodeURIComponent(id))}`);
}
