import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { myReviews } from "@/lib/reviews";

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    return NextResponse.json(await myReviews(user.userId));
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    console.error(error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
