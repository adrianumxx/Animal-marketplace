"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Field } from "@/components/ui/field";
import { ImageUploader } from "@/components/ui/image-uploader";

const URL_FIELDS = ["website_url", "booking_url"];

interface ProfileFormProps {
  fields: string[]; requiredField: string; photoField: "cover_url" | "avatar_url";
  initial: Record<string, string>; onSave: (values: Record<string, string>) => Promise<unknown>; children?: React.ReactNode;
}

export function ProfileForm({ fields, requiredField, photoField, initial, onSave, children }: ProfileFormProps) {
  const t = useTranslations("dash");
  const [values, setValues] = useState(initial);
  const [saving, setSaving] = useState(false);
  const set = (key: string, value: string) => setValues((all) => ({ ...all, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      await onSave(values);
      toast.success(t("saved"));
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-5">
      <ImageUploader variant={photoField === "avatar_url" ? "avatar" : "cover"} label={t(photoField === "avatar_url" ? "photo" : "coverPhoto")} value={values[photoField]} onChange={(url) => set(photoField, url)} />
      {fields.map((key) => {
        const props = { value: values[key] ?? "", className: "input-dark w-full" };
        return (
          <Field key={key} label={t(key)} required={key === requiredField} hint={key === "phone" ? t("phoneHint") : undefined}>
            {key === "bio_en" ? <textarea rows={5} maxLength={3000} {...props} className="input-dark w-full !h-auto py-3" onChange={(e) => set(key, e.target.value)} />
              : <input type={URL_FIELDS.includes(key) ? "url" : key === "phone" ? "tel" : "text"} placeholder={URL_FIELDS.includes(key) ? "https://" : undefined} {...props} onChange={(e) => set(key, e.target.value)} />}
          </Field>
        );
      })}
      {children}
      <button type="submit" disabled={saving} className="btn-primary disabled:opacity-60">{t(saving ? "saving" : "save")}</button>
    </form>
  );
}
