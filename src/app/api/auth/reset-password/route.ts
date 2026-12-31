import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resetPassword } from "@/lib/account-links";
import { parseJson, rateLimit } from "@/lib/api-guard";
import { connectDB } from "@/lib/mongodb";

const schema = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/), password: z.string().min(8).max(256) });

export async function POST(req: NextRequest) {
  try {
    const limited = await rateLimit(req, "auth:reset", { limit: 10, windowMs: 60_000 });
    if (limited) return limited;
    const parsed = await parseJson(req, schema);
    if (parsed instanceof NextResponse) return parsed;
    await connectDB();
    if (!(await resetPassword(parsed.token, parsed.password))) {
      return NextResponse.json({ error: "This link has expired or was already used" }, { status: 400 });
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
