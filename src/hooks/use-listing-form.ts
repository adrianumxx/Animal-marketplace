"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { api, type Listing, type NamedOption } from "@/lib/api-client";

export type ListingKind = "sale" | "adoption";
const CENTS = 100;
const MAX_PHOTOS = 12;

const initialValues = (listing?: Listing) => ({
  species_id: listing?.species.id ?? "", breed_id: listing?.breed?.id ?? "", gender: listing?.gender ?? "",
  age_weeks: listing?.age_weeks != null ? String(listing.age_weeks) : "",
  price: listing?.price ? String(listing.price / CENTS) : "", price_negotiable: listing?.price_negotiable ?? false,
  title: listing?.title.en ?? "", description: listing?.description.en ?? "",
  location_city: listing?.location_city ?? "", location_country: listing?.location_country ?? "BE",
  vaccinated: listing?.vaccinated ?? false, dewormed: listing?.dewormed ?? false, vet_checked: listing?.vet_checked ?? false, pedigree: listing?.pedigree ?? false,
  health_guarantee: listing?.health_guarantee ?? false,
  microchip_number: listing?.microchip_number ?? "", ready_date: listing?.ready_date?.slice(0, 10) ?? "",
});
export type ListingValues = ReturnType<typeof initialValues>;

const readAsDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});

function toPayload(values: ListingValues, images: string[], kind: ListingKind, listing?: Listing) {
  const { title, description, price, age_weeks, species_id, health_guarantee, ...rest } = values;
  // One language is typed, so an edit must not leave the old text in the other two.
  const text = listing
    ? { title_en: title, title_fr: title, title_nl: title, description_en: description, description_fr: description, description_nl: description }
    : { title_en: title, description_en: description };
  return {
    ...rest, ...text,
    ...(listing ? {} : { species_id, listing_type: kind }),
    ...(kind === "sale" ? { price: Math.round(Number(price) * CENTS), health_guarantee } : {}),
    age_weeks: age_weeks ? Number(age_weeks) : null, breed_id: values.breed_id || null, gender: values.gender || null,
    images: images.map((url, index) => ({ url, is_primary: index === 0 })),
  };
}

export function useListingForm(kind: ListingKind, listing: Listing | undefined, onSaved: () => void) {
  const t = useTranslations("dash");
  const [values, setValues] = useState(() => initialValues(listing));
  const [images, setImages] = useState(() => listing?.images.map((image) => image.url) ?? []);
  const [documents, setDocuments] = useState<File[]>([]);
  const [species, setSpecies] = useState<NamedOption[]>([]);
  const [breeds, setBreeds] = useState<NamedOption[]>([]);
  const [busy, setBusy] = useState<"" | "photos" | "saving">("");
  const [error, setError] = useState("");
  const [canGuarantee, setCanGuarantee] = useState(false);
  const set = <K extends keyof ListingValues>(key: K, value: ListingValues[K]) => setValues((all) => ({ ...all, [key]: value }));

  useEffect(() => { api.catalog.species().then((r) => setSpecies(r.species)).catch((e: Error) => setError(e.message)); }, []);
  // Without Safe Deal there is no payment to hold, so the choice is not shown.
  useEffect(() => { if (kind === "sale") api.promotions.offers().then((r) => setCanGuarantee(r.enabled)).catch((e: Error) => setError(e.message)); }, [kind]);
  useEffect(() => {
    if (!values.species_id) return;
    let current = true;
    api.catalog.breeds(values.species_id).then((r) => { if (current) setBreeds(r.breeds); }).catch((e: Error) => setError(e.message));
    return () => { current = false; };
  }, [values.species_id]);

  const addPhotos = async (files: FileList | null) => {
    setBusy("photos");
    try {
      for (const file of Array.from(files ?? []).slice(0, MAX_PHOTOS - images.length)) {
        const { url } = await api.upload.image(file);
        setImages((all) => [...all, url]);
      }
    } catch (cause) {
      toast.error((cause as Error).message);
    } finally {
      setBusy("");
    }
  };

  const uploadDocuments = async (listingId: string) => {
    for (const file of documents) {
      try {
        await api.documents.upload({ name: file.name, type: "verification", listing_id: listingId, file_base64: await readAsDataUrl(file) });
      } catch {
        toast.error(t("documentFailed", { name: file.name }));
      }
    }
  };

  const save = async (status?: "draft" | "pending_review") => {
    setBusy("saving");
    setError("");
    try {
      const payload = { ...toPayload(values, images, kind, listing), ...(status ? { status } : {}) };
      const saved = listing ? await api.listings.update(listing.id, payload) : await api.listings.create(payload);
      await uploadDocuments(saved.listing.id);
      toast.success(t(saved.listing.status === "pending_review" ? "sentReview" : "saved"));
      onSaved();
    } catch (cause) {
      setError((cause as Error).message);
      setBusy("");
    }
  };

  return { values, set, images, setImages, addPhotos, documents, setDocuments, species, breeds, busy, error, canGuarantee, save };
}
