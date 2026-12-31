import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseJson } from "@/lib/api-guard";
import { requireAdmin } from "@/lib/auth";
import { getModerationQueue, moderate, ModerationError, MODERATION_TARGETS } from "@/lib/moderation";
import { connectDB } from "@/lib/mongodb";

const patchSchema = z.object({
  target: z.enum(MODERATION_TARGETS),
  id: z.string().regex(/^[a-f0-9]{24}$/i),
  action: z.enum(["approve", "reject"]),
  notes: z.string().trim().max(1000).optional().default(""),
});

function authError(error: unknown) {
  if (error instanceof ModerationError) return NextResponse.json({ error: error.message }, { status: 409 });
  const message = error instanceof Error ? error.message : "";
  if (message === "Unauthorized") return NextResponse.json({ error: message }, { status: 401 });
  if (message === "Forbidden") return NextResponse.json({ error: message }, { status: 403 });
  console.error(error);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export async function GET(req: NextRequest) {
  try {
    await requireAdmin(req);
    await connectDB();
    return NextResponse.json(await getModerationQueue());
  } catch (error) {
    return authError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireAdmin(req);
    const parsed = await parseJson(req, patchSchema);
    if (parsed instanceof NextResponse) return parsed;
    await connectDB();
    const doc = await moderate(parsed.target, parsed.id, parsed.action, parsed.notes);
    if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json({ [parsed.target]: doc });
  } catch (error) {
    return authError(error);
  }
}
