import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sendAccountLink } from "@/lib/account-links";
import { parseJson, rateLimit } from "@/lib/api-guard";
import { mailReady } from "@/lib/mail";
import { connectDB } from "@/lib/mongodb";
import { User } from "@/lib/models";

const schema = z.object({ email: z.string().trim().toLowerCase().email(), locale: z.enum(["en", "fr", "nl"]).default("en") });

async function sendIfKnown(email: string, locale: string) {
  try {
    await connectDB();
    const user = await User.findOne({ email }).select("_id account_status").lean<{ _id: unknown; account_status?: string }>();
    if (user && (user.account_status ?? "active") === "active") await sendAccountLink("reset", { id: String(user._id), email }, locale);
  } catch (err) {
    console.error("password email failed", err);
  }
}

export async function POST(req: NextRequest) {
  const limited = await rateLimit(req, "auth:forgot", { limit: 5, windowMs: 15 * 60_000 });
  if (limited) return limited;
  if (!mailReady()) return NextResponse.json({ error: "Password recovery by email is not available yet. Contact support." }, { status: 503 });
  const parsed = await parseJson(req, schema);
  if (parsed instanceof NextResponse) return parsed;
  // Same answer and same timing for every address, so nobody can find out who has an account.
  after(() => sendIfKnown(parsed.email, parsed.locale));
  return NextResponse.json({ success: true });
}
