/** The SQLite database the site runs on. The server hands it over once, when it starts. */
export type SqlValue = string | number | null | Uint8Array;
export interface Store {
  all(sql: string, params: SqlValue[]): Record<string, unknown>[];
  /** Everything inside is saved together, or not at all. */
  transaction<T>(work: () => T): T;
}

declare global {
  var _pawtrustStore: Store | undefined;
}

export function openStore(store: Store): void {
  globalThis._pawtrustStore = store;
}

/** False while the site is being built, when there is no database yet. */
export const hasStore = (): boolean => globalThis._pawtrustStore !== undefined;

export function getStore(): Store {
  if (!globalThis._pawtrustStore) throw new Error("The database is not open");
  return globalThis._pawtrustStore;
}

export const DUPLICATE_KEY = 11000;

/** Two documents with a value that must be unique. */
export class DuplicateError extends Error {
  readonly code = DUPLICATE_KEY;
  constructor(cause: unknown) {
    super("This value is already in use", { cause });
    this.name = "DuplicateError";
  }
}
