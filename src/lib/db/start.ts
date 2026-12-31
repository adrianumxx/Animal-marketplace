import { ensureCatalogue } from "@/lib/catalogue";
import { FILE_PARTS_TABLE } from "@/lib/files";
import { createTables } from "./model.ts";
import { openStore, type Store } from "./store.ts";

/** Prepares the database before the first request. Safe to run at every start. */
export async function startDatabase(store: Store): Promise<void> {
  openStore(store);
  createTables();
  store.all(FILE_PARTS_TABLE, []);
  await ensureCatalogue();
}
