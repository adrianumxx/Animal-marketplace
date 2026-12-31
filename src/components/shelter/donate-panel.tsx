"use client";

import { useState } from "react";
import { Heart, Loader2, Check } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";

const PRESETS = [10, 25, 50, 100]; // euros
const FEE_RATE = 0.05;

export function DonatePanel({ shelterId, shelterName }: { shelterId: string; shelterName: string }) {
  const [amount, setAmount] = useState(25);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const euros = custom ? Math.max(0, parseInt(custom) || 0) : amount;
  const cents = Math.round(euros * 100);
  const fee = +(euros * FEE_RATE).toFixed(2);
  const net = +(euros - fee).toFixed(2);

  const donate = async () => {
    if (cents < 100) { toast.error("Minimum donation is €1"); return; }
    setBusy(true);
    try {
      await api.donations.create({ shelter_id: shelterId, amount: cents });
      setDone(true);
      toast.success("Donation recorded. It is not paid yet.");
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <div className="rounded-2xl border border-[rgba(0,166,153,0.25)] bg-[rgba(0,166,153,0.06)] p-6 text-center">
        <div className="w-12 h-12 rounded-full bg-[rgba(0,166,153,0.15)] flex items-center justify-center mx-auto mb-3 text-[var(--t-teal-text)]"><Check size={22} /></div>
        <p className="font-bold text-[var(--t-text)]">Thank you for supporting {shelterName}</p>
        <p className="text-sm text-[var(--t-text-secondary)] mt-1">Your donation is recorded, but no money has been taken yet.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[var(--t-border)] bg-[var(--t-surface)] p-6">
      <div className="flex items-center gap-2 mb-1">
        <Heart size={18} className="text-[var(--t-accent-text)]" />
        <h3 className="font-bold text-[var(--t-text)]">Support this shelter</h3>
      </div>
      <p className="text-sm text-[var(--t-text-secondary)] mb-5">PawTrust keeps a 5% platform fee. Choose an amount:</p>

      <div className="grid grid-cols-4 gap-2 mb-3">
        {PRESETS.map((p) => (
          <button key={p} onClick={() => { setAmount(p); setCustom(""); }}
            className={`py-2.5 rounded-xl text-sm font-bold border transition ${!custom && amount === p ? "border-[var(--color-accent)] bg-[rgba(255,56,92,0.10)] text-[var(--t-accent-text)]" : "border-[var(--t-border-hover)] text-[var(--t-text-secondary)] hover:border-[var(--t-border-hover)]"}`}>
            €{p}
          </button>
        ))}
      </div>
      <input type="number" min={1} value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Other amount (€)"
        className="input-dark w-full mb-4" />

      {/* Transparent fee breakdown */}
      <div className="rounded-xl border border-[var(--t-border)] bg-[var(--t-fill)] p-3.5 text-sm space-y-1.5 mb-4">
        <div className="flex justify-between text-[var(--t-text-secondary)]"><span>Your donation</span><span className="font-[family-name:var(--font-mono)]">€{euros.toFixed(2)}</span></div>
        <div className="flex justify-between text-[var(--t-text-muted)]"><span>PawTrust platform fee (5%)</span><span className="font-[family-name:var(--font-mono)]">−€{fee.toFixed(2)}</span></div>
        <div className="flex justify-between font-bold text-[var(--t-text)] pt-1.5 border-t border-[var(--t-border)]"><span>Shelter receives</span><span className="font-[family-name:var(--font-mono)] text-[var(--t-teal-text)]">€{net.toFixed(2)}</span></div>
      </div>

      <button onClick={donate} disabled={busy} className="btn-primary w-full inline-flex items-center justify-center gap-2 disabled:opacity-60">
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Heart size={16} />}
        {busy ? "Processing…" : `Donate €${euros.toFixed(0)}`}
      </button>
      <p className="text-[11px] text-[var(--t-text-muted)] text-center mt-2.5">The shelter receives the net amount shown above.</p>
    </div>
  );
}
