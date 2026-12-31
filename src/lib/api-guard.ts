import { NextRequest, NextResponse } from "next/server";
import { ZodError, z } from "zod";
import { countHit } from "@/lib/rate-counter";
import { limitWindow } from "@/lib/rate-rules";

const MS_PER_SECOND = 1000;

export function clientKey(req: NextRequest) {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local"
  );
}

export async function rateLimit(
  req: NextRequest,
  scope: string,
  { limit, windowMs }: { limit: number; windowMs: number }
): Promise<NextResponse | null> {
  const now = Date.now();
  const { key, resetAt } = limitWindow(scope, clientKey(req), windowMs, now);
  if (await countHit(key, resetAt) <= limit) return null;
  return NextResponse.json(
    { error: "Too many requests. Try again shortly." },
    { status: 429, headers: { "Retry-After": String(Math.ceil((resetAt - now) / MS_PER_SECOND)) } }
  );
}

export async function parseJson<T extends z.ZodType>(
  req: NextRequest,
  schema: T
): Promise<z.infer<T> | NextResponse> {
  try {
    const json = await req.json();
    return schema.parse(json);
  } catch (error) {
    if (error instanceof ZodError) {
      const [issue] = error.issues;
      const field = issue?.path.join(".").replaceAll("_", " ");
      return NextResponse.json(
        { error: issue ? `${field ? `${field}: ` : ""}${issue.message}` : "Invalid request body", issues: z.treeifyError(error) },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
}
