import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { isFileUrl, fileUrl } from "@/lib/file-rules";
import { openFile } from "@/lib/files";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const file = isFileUrl(fileUrl(id)) ? await openFile(id, () => getAuthUser(req)) : null;
    if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return new NextResponse(file.body, {
      headers: { "Content-Type": file.mimeType, "Content-Disposition": "inline", "Cache-Control": file.isPublic ? "public, max-age=31536000, immutable" : "private, no-store" },
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
