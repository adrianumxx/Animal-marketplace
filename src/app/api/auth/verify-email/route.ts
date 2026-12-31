import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sendAccountLink, verifyEmail } from "@/lib/account-links";
import { parseJson, rateLimit } from "@/lib/api-guard";
import { getAuthUser } from "@/lib/auth";
import { mailReady } from "@/lib/mail";
import { connectDB } from "@/lib/mongodb";

const confirmSchema = z.object({ token: z.string().regex(/^[a-f0-9]{64}$/) });
const sendSchema = z.object({ locale: z.enum(["en", "fr", "nl"]).default("en") });

/** Sends a new link to the signed-in person. */
export async function PUT(req: NextRequest) {
  try {
    const limited = await rateLimit(req, "auth:verify-send", { limit: 3, windowMs: 15 * 60_000 });
    if (limited) return limited;
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!mailReady()) return NextResponse.json({ error: "Email is not available yet" }, { status: 503 });
    const parsed = await parseJson(req, sendSchema);
    if (parsed instanceof NextResponse) return parsed;
    await sendAccountLink("verify", { id: user.userId, email: user.email }, parsed.locale);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "The email could not be sent. Try again later." }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const limited = await rateLimit(req, "auth:verify", { limit: 20, windowMs: 60_000 });
    if (limited) return limited;
    const parsed = await parseJson(req, confirmSchema);
    if (parsed instanceof NextResponse) return parsed;
    await connectDB();
    if (!(await verifyEmail(parsed.token))) return NextResponse.json({ error: "This link has expired or was already used" }, { status: 400 });
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
