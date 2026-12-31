import { NextRequest, NextResponse } from "next/server";
import { exportAccount } from "@/lib/account-data";
import { rateLimit } from "@/lib/api-guard";
import { getAuthUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const limited = await rateLimit(req, "account:export", { limit: 5, windowMs: 60_000 });
    if (limited) return limited;
    const user = await getAuthUser(req);
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json(await exportAccount(user.userId), { headers: { "Content-Disposition": 'attachment; filename="pawtrust-data.json"', "Cache-Control": "no-store" } });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
