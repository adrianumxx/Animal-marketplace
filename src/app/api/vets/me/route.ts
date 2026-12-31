import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { parseJson, rateLimit } from "@/lib/api-guard";
import { requireAuth } from "@/lib/auth";
import { isAllowedImageUrl } from "@/lib/listing-rules";
import { connectDB } from "@/lib/mongodb";
import { VetProfile } from "@/lib/models";

function err(e: unknown) {
  const m = e instanceof Error ? e.message : "Error";
  return NextResponse.json({ error: m }, { status: m === "Unauthorized" ? 401 : 500 });
}

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    await connectDB();
    const profile = await VetProfile.findOne({ user_id: user.userId }).lean<Record<string, unknown>>();
    if (!profile) return NextResponse.json({ error: "No vet profile" }, { status: 404 });
    return NextResponse.json({ profile: { ...profile, id: String(profile._id) } });
  } catch (e) { return err(e); }
}

const webUrl = z.string().trim().max(400).refine((v) => v === "" || /^https?:\/\//i.test(v), "Start the address with https://");
const imageUrl = z.string().trim().max(500).refine((v) => v === "" || isAllowedImageUrl(v), "Unsupported image address");
const putSchema = z.object({
  clinic_name: z.string().trim().min(2).max(160).optional(),
  bio_en: z.string().trim().max(3000).optional(),
  location_city: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(40).optional(),
  website_url: webUrl.optional(),
  services: z.array(z.string().max(60)).max(30).optional(),
  specializations: z.array(z.string().max(60)).max(30).optional(),
  languages: z.array(z.string().max(20)).max(10).optional(),
  telemedicine: z.boolean().optional(),
  accepts_new_patients: z.boolean().optional(),
  avatar_url: imageUrl.optional(),
  booking_url: webUrl.optional(),
  opening_hours: z.array(z.object({ weekday: z.number().int().min(0).max(6), open: z.string().max(5), close: z.string().max(5) })).max(14).optional(),
});

export async function PUT(req: NextRequest) {
  try {
    const limited = await rateLimit(req, "profile:update", { limit: 20, windowMs: 60_000 });
    if (limited) return limited;
    const user = await requireAuth(req);
    const parsed = await parseJson(req, putSchema);
    if (parsed instanceof NextResponse) return parsed;
    await connectDB();
    const profile = await VetProfile.findOne({ user_id: user.userId });
    if (!profile) return NextResponse.json({ error: "No vet profile" }, { status: 404 });

    for (const k of ["clinic_name", "location_city", "phone", "website_url", "services", "specializations", "languages", "telemedicine", "accepts_new_patients", "avatar_url", "booking_url", "opening_hours"] as const) {
      if (parsed[k] !== undefined) (profile as Record<string, unknown>)[k] = parsed[k];
    }
    if (parsed.clinic_name) profile.business_name = parsed.clinic_name; // the public directory shows this name
    if (parsed.bio_en !== undefined) profile.bio = { ...(profile.bio ?? {}), en: parsed.bio_en };
    await profile.save();
    return NextResponse.json({ success: true });
  } catch (e) { return err(e); }
}
