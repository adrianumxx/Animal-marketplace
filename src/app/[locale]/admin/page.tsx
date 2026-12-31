import type { Metadata } from "next";
import { formatPrice } from "@/lib/utils";
import { revalidatePath } from "next/cache";
import { DealCases } from "@/components/admin/deal-cases";
import { AdminUserManager } from "@/components/admin/user-manager";
import { getAuthUser } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { getModerationQueue, moderate, MODERATION_TARGETS, type ModerationTarget } from "@/lib/moderation";

interface AdminPageProps {
  params: Promise<{ locale: string }>;
}

function text(value: unknown, fallback = "") {
  return typeof value === "string" && value.trim() ? value : fallback;
}

function localizedEn(value: unknown) {
  if (value && typeof value === "object" && "en" in value) {
    return text((value as Record<string, unknown>).en, "Untitled listing");
  }
  return "Untitled listing";
}

async function getAdminUserId() {
  try {
    const user = await getAuthUser();
    return user && user.role === "admin" ? user.userId : null;
  } catch {
    return null;
  }
}

async function submitDecision(formData: FormData) {
  "use server";

  const adminUserId = await getAdminUserId();
  if (!adminUserId) throw new Error("Forbidden");

  const target = MODERATION_TARGETS.find((value) => value === formData.get("target"));
  const action = formData.get("action");
  const id = text(formData.get("id"));
  if (!target || (action !== "approve" && action !== "reject") || !/^[a-f0-9]{24}$/i.test(id)) return;

  await connectDB();
  await moderate(target, id, action, text(formData.get("notes")).trim());

  revalidatePath("/[locale]/admin", "page");
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-fill)] p-4 text-sm text-[var(--t-text-muted)]">
      {label}
    </div>
  );
}

/** What the moderator has to see before deciding. */
function reviewDetails(kind: string, row: Record<string, unknown>) {
  if (kind === "documents") return { link: text(row.url) || undefined, linkLabel: "Open the document" };
  if (kind === "reviews") return { body: [`Rating: ${row.rating} of 5`, row.body, "The clinic has not confirmed a visit."].filter(Boolean).join("\n") };
  if (kind === "listings") {
    const images = (row.images as { url?: string }[] | undefined) ?? [];
    const price = Number(row.price ?? 0);
    const body = [price > 0 ? formatPrice(price, "en") : "For adoption", row.description ? localizedEn(row.description) : ""].filter(Boolean).join("\n");
    return { image: images[0]?.url, body };
  }
  const website = text(row.website_url);
  const body = [row.approval_number && `Approval number: ${row.approval_number}`, row.license_number && `Licence: ${row.license_number}`, row.phone && `Phone: ${row.phone}`].filter(Boolean).join("\n");
  return { body, link: website || undefined, linkLabel: website };
}

function ModerationCard({
  target,
  id,
  title,
  subtitle,
  status,
  details,
}: {
  target: ModerationTarget;
  id: string;
  title: string;
  subtitle: string;
  status: string;
  details: { image?: string; body?: string; link?: string; linkLabel?: string };
}) {
  return (
    <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-bold text-[var(--t-text)]">{title}</div>
          <div className="mt-1 text-xs text-[var(--t-text-muted)]">{subtitle}</div>
        </div>
        <span className="rounded-full border border-[var(--t-border)] bg-[var(--t-fill)] px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-[var(--t-text-muted)]">
          {status}
        </span>
      </div>

      {details.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={details.image} alt="" className="mt-4 h-40 w-full rounded-xl object-cover" />
      )}
      {details.body && <p className="mt-3 max-h-40 overflow-y-auto whitespace-pre-line text-sm text-[var(--t-text-secondary)]">{details.body}</p>}
      {details.link && <a href={details.link} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-10 items-center text-sm font-semibold text-[var(--t-accent-text)] underline">{details.linkLabel}</a>}

      <form action={submitDecision} className="mt-4 grid gap-3">
        <input type="hidden" name="target" value={target} />
        <input type="hidden" name="id" value={id} />
        <textarea
          name="notes"
          rows={2}
          aria-label={`Notes for ${title}`}
          placeholder="Notes. For a listing, the owner reads them."
          className="min-h-16 rounded-xl border border-[var(--t-border)] bg-[var(--t-bg)] px-3 py-2 text-sm text-[var(--t-text)] outline-none placeholder:text-[var(--t-text-muted)]"
        />
        <div className="flex gap-2">
          <button
            name="action"
            value="approve"
            className="btn-primary"
          >
            Approve
          </button>
          <button
            name="action"
            value="reject"
            className="btn-secondary"
          >
            Reject
          </button>
        </div>
      </form>
    </div>
  );
}

export const metadata: Metadata = { title: "Moderation", robots: { index: false } };

export default async function AdminPage({ params }: AdminPageProps) {
  const { locale } = await params;
  const adminUserId = await getAdminUserId();

  if (!adminUserId) {
    return (
      <div className="min-h-screen bg-[var(--t-bg)] px-6 pt-10 text-[var(--t-text)]">
        <div className="mx-auto max-w-3xl rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-8">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--t-accent-text)]">Admin only</p>
          <h1 className="mt-3 text-3xl font-bold">Moderation is protected</h1>
          <p className="mt-3 text-sm text-[var(--t-text-muted)]">
            Sign in with an admin account to review sellers, vets, listings and documents.
          </p>
        </div>
      </div>
    );
  }

  let data: Awaited<ReturnType<typeof getModerationQueue>>;
  try {
    await connectDB();
    data = await getModerationQueue();
  } catch (error) {
    console.error(error);
    return (
      <div className="min-h-screen bg-[var(--t-bg)] px-6 pt-10 text-[var(--t-text)]">
        <div className="mx-auto max-w-3xl rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-8">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--t-accent-text)]">Database</p>
          <h1 className="mt-3 text-3xl font-bold">Moderation data is unavailable</h1>
          <p className="mt-3 text-sm text-[var(--t-text-muted)]">
            The database did not answer. Check the server log and reload the page.
          </p>
        </div>
      </div>
    );
  }

  const sections = [
    { key: "sellers", target: "seller" as const, title: "Seller verification", rows: data.sellers, empty: "No sellers waiting for review." },
    { key: "shelters", target: "shelter" as const, title: "Shelter verification", rows: data.shelters, empty: "No shelters waiting for review." },
    { key: "vets", target: "vet" as const, title: "Vet verification", rows: data.vets, empty: "No vets waiting for review." },
    { key: "listings", target: "listing" as const, title: "Listing review", rows: data.listings, empty: "No listings waiting for review." },
    { key: "documents", target: "document" as const, title: "Document review", rows: data.documents, empty: "No documents waiting for review." },
    { key: "reviews", target: "review" as const, title: "Vet reviews without a confirmed visit", rows: data.reviews, empty: "No reviews waiting for a decision." },
  ];

  return (
    <div className="min-h-screen bg-[var(--t-bg)] px-6 py-8 text-[var(--t-text)] sm:px-10 lg:px-20">
      <div className="mx-auto max-w-[1760px]">
        <div className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--t-accent-text)]">PawTrust operations</p>
          <h1 className="mt-2 text-3xl font-black tracking-[-0.02em]">Moderation queue</h1>
          <p className="mt-2 text-sm text-[var(--t-text-muted)]">
            Review pending profiles, submitted listings and private listing documents.
          </p>
        </div>

        <DealCases />

        <div className="grid gap-6 xl:grid-cols-2">
          {sections.map((section) => (
            <section key={section.key} className="min-w-0">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-bold">{section.title}</h2>
                <span className="text-xs text-[var(--t-text-muted)]">{section.rows.length} open</span>
              </div>
              <div className="grid gap-3">
                {section.rows.length === 0 && <EmptyState label={section.empty} />}
                {section.rows.map((row) => {
                  const id = text(row.id);
                  const seller = (row.seller_id && typeof row.seller_id === "object"
                    ? row.seller_id
                    : undefined) as Record<string, unknown> | undefined;
                  const clinic = (row.vet_id ?? {}) as Record<string, unknown>;
                  const author = (row.reviewer_id ?? {}) as Record<string, unknown>;
                  const title =
                    section.key === "reviews" ? `Review of ${text(clinic.clinic_name, text(clinic.business_name, "a clinic"))}`
                    : section.key === "listings"
                      ? localizedEn(row.title)
                      : text(row.business_name, text(row.organization_name, text(row.clinic_name, text(row.name, "Untitled"))));
                  const subtitle =
                    section.key === "reviews" ? `By ${text(author.full_name, "PawTrust member")}, ${text(author.email, "no email")}`
                    : section.key === "documents"
                      ? `${text(row.name, "Document")} for ${text(seller?.business_name, "seller")}`
                      : section.key === "listings"
                        ? `${text(seller?.business_name, "Seller")} · ${text(row.location_city, "No city")}`
                        : `${text(row.location_city, "No city")} · ${text(row.location_country, "No country")}`;
                  const status = text(row.status, text(row.verification_status, row.verified ? "verified" : "pending"));

                  return (
                    <ModerationCard
                      key={id}
                      target={section.target}
                      id={id}
                      title={title}
                      subtitle={subtitle}
                      status={status}
                      details={reviewDetails(section.key, row)}
                    />
                  );
                })}
              </div>
            </section>
          ))}
        </div>

        <div className="mt-10"><AdminUserManager /></div>

        <a href={`/${locale}/dashboard`} className="mt-8 inline-flex text-sm font-semibold text-[var(--t-text-muted)] hover:text-[var(--t-accent-text)]">
          Back to dashboard
        </a>
      </div>
    </div>
  );
}
