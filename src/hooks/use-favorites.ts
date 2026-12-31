"use client";

import { useEffect, useSyncExternalStore } from "react";
import { api } from "@/lib/api-client";

const EMPTY: ReadonlySet<string> = new Set();
let ids: ReadonlySet<string> = EMPTY;
let loadedFor: string | null = null;
const listeners = new Set<() => void>();

function publish(next: ReadonlySet<string>) {
  ids = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** One request per signed-in person, shared by every card on the page. */
async function loadOnce() {
  const token = localStorage.getItem("pt_token");
  if (token === loadedFor) return;
  loadedFor = token;
  if (!token) return publish(EMPTY);
  try {
    const { favorites } = await api.favorites.list();
    publish(new Set(favorites.flatMap((entry) => (entry.listing_id ? [entry.listing_id._id] : []))));
  } catch {
    loadedFor = null; // retried when the next card mounts
  }
}

export function useFavorite(listingId: string) {
  const current = useSyncExternalStore(subscribe, () => ids, () => EMPTY);
  useEffect(() => { void loadOnce(); }, []);
  const favorited = current.has(listingId);

  const toggle = async () => {
    const without = [...ids].filter((id) => id !== listingId);
    const previous = ids;
    publish(new Set(favorited ? without : [...without, listingId]));
    try {
      await (favorited ? api.favorites.remove(listingId) : api.favorites.add(listingId));
    } catch (error) {
      publish(previous);
      throw error;
    }
    return !favorited;
  };

  return { favorited, toggle };
}
