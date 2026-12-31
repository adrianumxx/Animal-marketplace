"use client";

import { useId, useState } from "react";
import { Camera } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { api } from "@/lib/api-client";

interface ImageUploaderProps { value?: string | null; onChange: (url: string) => void; variant?: "cover" | "avatar"; label: string }

export function ImageUploader({ value, onChange, variant = "cover", label }: ImageUploaderProps) {
  const t = useTranslations("dash");
  const id = useId();
  const [uploading, setUploading] = useState(false);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      onChange((await api.upload.image(file)).url);
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <p className="text-sm font-semibold text-[var(--t-text)] mb-1.5">{label}</p>
      <div className={variant === "avatar" ? "flex items-center gap-4" : "space-y-3"}>
        <div className={`${variant === "avatar" ? "w-16 h-16 rounded-full shrink-0" : "w-full aspect-[4/1] rounded-xl"} overflow-hidden bg-[var(--t-elevated)] flex items-center justify-center text-[var(--t-text-muted)]`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {value ? <img src={value} alt="" className="w-full h-full object-cover" /> : <Camera size={22} aria-hidden />}
        </div>
        <input id={id} type="file" accept="image/jpeg,image/png,image/webp" className="peer sr-only" disabled={uploading} onChange={(e) => upload(e.target.files?.[0])} />
        <label htmlFor={id} className="btn-secondary inline-flex cursor-pointer text-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--color-accent)]">
          {t(uploading ? "uploading" : "changePhoto")}<span className="sr-only"> ({label})</span>
        </label>
      </div>
    </div>
  );
}
