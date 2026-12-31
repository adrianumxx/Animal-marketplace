"use client";

import { useParams, useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useFavorite } from "@/hooks/use-favorites";
import { currentLoginPath } from "@/lib/return-to";

export function FavoriteButton({ listingId, name }: { listingId: string; name: string }) {
  const t = useTranslations("card");
  const router = useRouter();
  const { locale } = useParams<{ locale: string }>();
  const { favorited, toggle } = useFavorite(listingId);

  const onClick = async () => {
    if (!localStorage.getItem("pt_token")) return router.push(currentLoginPath(locale));
    try {
      toast.success((await toggle()) ? t("saved") : t("removed"));
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={favorited}
      aria-label={t(favorited ? "remove" : "save", { name })}
      className="absolute top-2 right-2 z-20 w-10 h-10 rounded-full bg-[var(--t-photo-badge)] flex items-center justify-center transition-transform active:scale-95 cursor-pointer"
    >
      <Heart size={16} strokeWidth={2} className={favorited ? "fill-[var(--color-accent)] text-[var(--color-accent)]" : "text-white"} />
    </button>
  );
}
