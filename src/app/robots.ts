import type { MetadataRoute } from "next";

const BASE = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
const PRIVATE_PATHS = ["/api/", "/*/account", "/*/admin", "/*/dashboard", "/*/messages"];

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: PRIVATE_PATHS }, sitemap: `${BASE}/sitemap.xml` };
}
