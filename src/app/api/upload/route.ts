import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { rateLimit } from "@/lib/api-guard";
import { FileError, saveFile } from "@/lib/files";

const MAX = 8 * 1024 * 1024; // 8MB

export async function POST(req: NextRequest) {
  try {
    const limited = await rateLimit(req, "upload", { limit: 30, windowMs: 60_000 });
    if (limited) return limited;

    const user = await requireAuth(req);

    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
    if (file.size > MAX) return NextResponse.json({ error: "Image exceeds 8MB" }, { status: 400 });

    const { url } = await saveFile({ ownerId: user.userId, purpose: "photo", bytes: new Uint8Array(await file.arrayBuffer()) });
    return NextResponse.json({ url }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    if (msg === "Unauthorized") return NextResponse.json({ error: msg }, { status: 401 });
    if (err instanceof FileError) return NextResponse.json({ error: msg }, { status: err.status });
    console.error("upload error", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
