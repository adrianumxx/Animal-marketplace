import { revalidatePath } from "next/cache";
import { getAuthUser } from "@/lib/auth";
import { actOnDeal, DealError, dealsToDecide } from "@/lib/deals";
import { safeDealMode } from "@/lib/payments";
import { formatPrice } from "@/lib/utils";

const MAX_NOTE = 2000;

async function decide(formData: FormData) {
  "use server";
  const user = await getAuthUser();
  if (user?.role !== "admin" || safeDealMode() === "off") throw new Error("Forbidden");
  const id = String(formData.get("id"));
  const action = formData.get("action");
  if ((action !== "refund" && action !== "release") || !/^[a-f0-9]{24}$/i.test(id)) return;
  try {
    await actOnDeal(id, { action, note: String(formData.get("note") ?? "").trim().slice(0, MAX_NOTE), remedy: null }, user);
  } catch (error) {
    // Someone else already closed this case: the refreshed list shows it.
    if (!(error instanceof DealError)) throw error;
  }
  revalidatePath("/[locale]/admin", "page");
}

/** Safe Deals that need a person to decide who gets the money. */
export async function DealCases() {
  if (safeDealMode() === "off") return null;
  const cases = await dealsToDecide();
  return (
    <section className="mb-10">
      <h2 className="text-base font-bold">Safe Deal cases</h2>
      <p className="text-sm text-[var(--t-text-muted)] mb-3">Test mode: no real money moves.</p>
      {cases.length === 0 && <p className="rounded-xl border border-[var(--t-border)] bg-[var(--t-fill)] p-4 text-sm text-[var(--t-text-muted)]">No cases waiting for a decision.</p>}
      <div className="grid gap-3 xl:grid-cols-2">
        {cases.map((item) => (
          <form key={item.id} action={decide} className="rounded-xl border border-[var(--t-border-hover)] bg-[var(--t-surface)] p-4 space-y-3 text-sm">
            <input type="hidden" name="id" value={item.id} />
            <p className="font-bold">{item.title}</p>
            <p className="whitespace-pre-line">{item.problem ?? (item.overdue ? "The buyer did not confirm before the deadline." : "")}</p>
            {item.atHome && <p><strong>Health guarantee.</strong> The buyer asks for: {item.remedy ?? "no choice"}. The deposit is on hold here; the seller still has the other {formatPrice(item.rest)}.</p>}
            {item.reply && <p className="whitespace-pre-line"><strong>Owner&apos;s answer:</strong> {item.reply}</p>}
            <p className="text-[var(--t-text-secondary)]">Buyer: {item.buyer}<br />Seller or shelter: {item.owner}</p>
            <label className="block font-semibold">Internal note<textarea name="note" rows={2} maxLength={MAX_NOTE} className="input-dark w-full h-20 py-2 mt-1" /></label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" name="action" value="refund" className="btn-secondary">Refund {formatPrice(item.deposit)} to the buyer</button>
              <button type="submit" name="action" value="release" className="btn-secondary">Complete and pay {formatPrice(item.payout)} to the owner</button>
            </div>
          </form>
        ))}
      </div>
    </section>
  );
}
