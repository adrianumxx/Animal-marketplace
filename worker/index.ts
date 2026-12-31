import { DurableObject } from "cloudflare:workers";
import handler from "vinext/server/fetch-handler";
import { startDatabase } from "../src/lib/db/start";
import type { SqlValue, Store } from "../src/lib/db/store";

const SITE = "site";

const toStore = (storage: DurableObjectStorage): Store => ({
  all: (query: string, params: SqlValue[]) =>
    storage.sql.exec(query, ...params.map((value) => (value instanceof Uint8Array ? value.slice().buffer : value))).toArray(),
  transaction: <T>(work: () => T): T => storage.transactionSync(work),
});

/** Runs the whole site next to its own database, so every read and write is local and in order. */
export class SiteServer extends DurableObject {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(() => startDatabase(toStore(ctx.storage)));
  }

  async fetch(request: Request): Promise<Response> {
    const context = {
      waitUntil: (work: Promise<unknown>) => this.ctx.waitUntil(work),
      passThroughOnException: () => undefined,
      props: {},
    };
    return handler.fetch(request, this.env, context as unknown as ExecutionContext);
  }
}

/** Visitors can send their own X-Forwarded-For; only Cloudflare sets CF-Connecting-IP. */
function withTrustedAddress(request: Request): Request {
  const headers = new Headers(request.headers);
  headers.delete("x-real-ip");
  headers.set("x-forwarded-for", request.headers.get("cf-connecting-ip") ?? "unknown");
  return new Request(request, { headers });
}

/** The published site is only served over a secure connection; the local one has no certificate. */
function secureAddress(request: Request, siteUrl: string): string | null {
  const url = new URL(request.url);
  if (url.protocol === "https:" || !siteUrl.startsWith("https:")) return null;
  url.protocol = "https:";
  return url.href;
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const secure = secureAddress(request, env.APP_URL);
    if (secure) return Response.redirect(secure, 308);
    // Created in Western Europe, near the visitors, and it stays there.
    const site = ctx.exports.SiteServer.get(ctx.exports.SiteServer.idFromName(SITE), { locationHint: "weur" });
    return site.fetch(withTrustedAddress(request));
  },
} satisfies ExportedHandler<Env>;
