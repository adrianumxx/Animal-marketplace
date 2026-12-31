import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { deleteAccount, hasOpenDeals } from "@/lib/account-data";
import { parseJson, rateLimit } from "@/lib/api-guard";
import { getAuthUser } from "@/lib/auth";
import { SESSION_COOKIE } from "@/lib/jwt";
import { User } from "@/lib/models";

const schema = z.object({ password: z.string().min(1).max(256) });

export async function POST(req: NextRequest) {
  try {
    const limited = await rateLimit(req, "account:delete", { limit: 5, windowMs: 60_000 });
    if (limited) return limited;
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const parsed = await parseJson(req, schema);
    if (parsed instanceof NextResponse) return parsed;
    const stored = await User.findById(user.userId).select("+password_hash").lean<{ password_hash: string }>();
    if (!stored || !(await bcrypt.compare(parsed.password, stored.password_hash))) return NextResponse.json({ error: "Wrong password" }, { status: 403 });
    if (user.role === "admin") return NextResponse.json({ error: "An admin account cannot be deleted here" }, { status: 409 });
    if (await hasOpenDeals(user.userId)) return NextResponse.json({ error: "Finish or cancel your open Safe Deals first" }, { status: 409 });
    await deleteAccount(user.userId, user.email);
    const res = NextResponse.json({ success: true });
    res.cookies.set(SESSION_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
    return res;
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
