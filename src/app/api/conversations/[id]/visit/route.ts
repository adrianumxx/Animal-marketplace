import { NextRequest, NextResponse } from "next/server";
import { rateLimit } from "@/lib/api-guard";
import { requireAuth } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { confirmVisit, ReviewError } from "@/lib/reviews";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const limited = await rateLimit(req, "visits:confirm", { limit: 20, windowMs: 60_000 });
    if (limited) return limited;
    const user = await requireAuth(req);
    const { id } = await params;
    if (!/^[a-f0-9]{24}$/i.test(id)) return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    await connectDB();
    await confirmVisit(id, user.userId);
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof ReviewError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && error.message === "Unauthorized") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    console.error(error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
