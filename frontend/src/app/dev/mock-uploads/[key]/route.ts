// T5.5 and P2.3-08 stand-in for presigned R2/S3 uploads: PUT stores the file in memory, GET serves it.
// Dev + mock mode only; files are lost when the dev server restarts.
const enabled =
  process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_API_MOCKING === "enabled";

// The presign step enforces the tighter limits (trainer photos: images up to 2 MB).
const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
const MAX_BYTES = 5 * 1024 * 1024;
type Upload = { type: string; bytes: ArrayBuffer };
const globalStore = globalThis as typeof globalThis & { __aaMockUploads?: Map<string, Upload> };
const uploads = () => (globalStore.__aaMockUploads ??= new Map());

const validKey = (key: string) => /^[a-z0-9-]{8,64}$/.test(key);

export async function PUT(request: Request, { params }: RouteContext<"/dev/mock-uploads/[key]">) {
  const { key } = await params;
  if (!enabled || !validKey(key)) return new Response("Not found", { status: 404 });
  const type = request.headers.get("content-type") ?? "";
  const bytes = await request.arrayBuffer();
  if (!ALLOWED.has(type) || bytes.byteLength > MAX_BYTES) {
    return new Response("Unsupported file", { status: 400 });
  }
  uploads().set(key, { type, bytes });
  return new Response(null, { status: 200 });
}

export async function GET(_request: Request, { params }: RouteContext<"/dev/mock-uploads/[key]">) {
  const { key } = await params;
  const upload = enabled && validKey(key) ? uploads().get(key) : undefined;
  if (!upload) return new Response("Not found", { status: 404 });
  return new Response(upload.bytes, {
    headers: {
      "Content-Type": upload.type,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
}
