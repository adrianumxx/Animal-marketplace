"use client";

import { Photo } from "@/components/ui/photo";
import * as Dialog from "@radix-ui/react-dialog";
import { Images, X } from "lucide-react";
import { useTranslations } from "next-intl";

const VISIBLE_PHOTOS = 5;

/** Desktop layout follows the number of photos, so a single photo never leaves half the row empty. */
function tileClass(index: number, visible: number): string {
  if (visible === 1) return "md:col-span-4 md:row-span-2";
  if (index === 0 || visible === 2) return "md:col-span-2 md:row-span-2";
  if (visible === 3) return "md:col-span-2";
  if (visible === 4 && index === 1) return "md:col-span-2";
  return "";
}

export function ListingGallery({ images, title }: { images: { url: string }[]; title: string }) {
  const t = useTranslations("listing");
  const tInbox = useTranslations("inbox");
  const visible = images.slice(0, VISIBLE_PHOTOS);

  return (
    <Dialog.Root>
      <div className="relative">
        <div className="flex md:grid md:grid-cols-4 md:grid-rows-2 gap-2 h-72 md:h-[480px] overflow-x-auto md:overflow-hidden snap-x snap-mandatory md:rounded-2xl">
          {visible.map((image, index) => (
            <div key={image.url} className={`relative shrink-0 w-full md:w-auto h-full snap-center bg-[var(--t-elevated)] ${tileClass(index, visible.length)}`}>
              <Photo src={image.url} alt={t("photo", { title, n: index + 1 })} fill priority={index === 0} className="object-cover"
                sizes={index === 0 ? "(max-width: 768px) 100vw, 60vw" : "(max-width: 768px) 100vw, 25vw"} />
            </div>
          ))}
        </div>
        <Dialog.Trigger className="absolute bottom-4 right-4 inline-flex items-center gap-2 min-h-10 px-4 rounded-xl bg-[var(--t-photo-badge)] text-white text-sm font-semibold">
          <Images size={16} aria-hidden /> {t("openPhotos", { count: images.length })}
        </Dialog.Trigger>
      </div>
      <Dialog.Portal>
        <Dialog.Content aria-describedby={undefined} className="fixed inset-0 z-[var(--z-modal)] overflow-y-auto bg-[var(--t-bg)] p-4 sm:p-10">
          <div className="sticky top-0 z-10 flex justify-between items-center gap-4 bg-[var(--t-bg)] pb-4">
            <Dialog.Title className="font-bold text-[var(--t-text)]">{title}</Dialog.Title>
            <Dialog.Close aria-label={tInbox("close")} className="w-11 h-11 shrink-0 flex items-center justify-center rounded-full bg-[var(--t-fill-strong)] text-[var(--t-text)]"><X size={20} /></Dialog.Close>
          </div>
          <div className="max-w-4xl mx-auto space-y-4">
            {images.map((image, index) => (
              <div key={image.url} className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-[var(--t-elevated)]">
                <Photo src={image.url} alt={t("photo", { title, n: index + 1 })} fill className="object-contain" sizes="(max-width: 900px) 100vw, 900px" />
              </div>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
