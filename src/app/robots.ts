import { appUrl } from "@/lib/app-url";
import type { MetadataRoute } from "next";

const BASE = appUrl();
const PRIVATE_PATHS = ["/api/", "/*/account", "/*/admin", "/*/dashboard", "/*/messages"];

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: PRIVATE_PATHS }, sitemap: `${BASE}/sitemap.xml` };
}
