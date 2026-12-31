import { compile, matches, column, valuesAt, type Filter } from "./filter.ts";
import type { Schema } from "./schema.ts";
import { getStore, type SqlValue } from "./store.ts";

type Row = Record<string, unknown>;
export interface Populate { path: string; select?: string; populate?: Populate[] }
export type Sort = Record<string, 1 | -1>;
export interface Collection { name: string; table: string; schema: Schema }
export interface Options { sort?: Sort; skip?: number; limit?: number }

const collections = new Map<string, Collection>();
export const register = (collection: Collection): void => { collections.set(collection.name, collection); };
export const allCollections = (): Collection[] => [...collections.values()];

const rank = (value: unknown): string | number => (value instanceof Date ? value.getTime() : typeof value === "boolean" ? Number(value) : (value as string | number));

function compareBy(sort: Sort) {
  return (a: Row, b: Row): number => {
    for (const [path, direction] of Object.entries(sort)) {
      const [x, y] = [valuesAt(a, path)[0], valuesAt(b, path)[0]];
      const [emptyX, emptyY] = [x === null || x === undefined, y === null || y === undefined];
      if (emptyX && emptyY) continue;
      if (emptyX || emptyY) return emptyX ? -direction : direction;
      if (rank(x) !== rank(y)) return rank(x) < rank(y) ? -direction : direction;
    }
    return 0;
  };
}

/** Whole documents, hidden fields included. Sorting and paging happen in SQL whenever the search does. */
export function load({ table, schema }: Collection, filter: Filter, { sort = {}, skip = 0, limit }: Options = {}): Row[] {
  const { sql, params, exact } = compile(schema, filter);
  const order = Object.entries(sort).map(([path, direction]) => `${column(path)} ${direction === 1 ? "ASC" : "DESC"}`);
  const page = exact && (limit !== undefined || skip) ? " LIMIT ? OFFSET ?" : "";
  const values: SqlValue[] = page ? [...params, limit ?? -1, skip] : params;
  const rows = getStore().all(`SELECT doc FROM ${table} WHERE ${sql} ORDER BY ${[...order, "rowid"].join(", ")}${page}`, values).map((row) => schema.revive(String(row.doc)));
  if (exact) return rows;
  const found = rows.filter((row) => matches(schema, row, filter)).sort(compareBy(sort));
  return found.slice(skip, limit === undefined ? undefined : skip + limit);
}

export function count(collection: Collection, filter: Filter): number {
  const { sql, params, exact } = compile(collection.schema, filter);
  if (!exact) return load(collection, filter).length;
  return Number(getStore().all(`SELECT COUNT(*) AS total FROM ${collection.table} WHERE ${sql}`, params)[0].total);
}

/** "a b" keeps those fields, "-a" drops one, "+a" adds one that is normally hidden. */
export function project(schema: Schema, row: Row, select = ""): Row {
  const words = select.split(/\s+/).filter(Boolean);
  const names = (sign: string) => words.filter((word) => word.startsWith(sign)).map((word) => word.slice(1));
  const wanted = words.filter((word) => !/^[+-]/.test(word));
  const dropped = [...names("-"), ...schema.hidden().filter((path) => !names("+").includes(path) && !wanted.includes(path))];
  const keep = (key: string) => key === "_id" || (!dropped.includes(key) && (!wanted.length || wanted.includes(key)));
  return Object.fromEntries(Object.entries(row).filter(([key]) => keep(key)));
}

/** Replaces an id with the document it points to, or with null when that is gone. */
export function populateRows(schema: Schema, rows: Row[], wishes: Populate[]): Row[] {
  return wishes.reduce((current, { path, select, populate = [] }) => {
    const target = collections.get(schema.field(path)?.ref ?? "");
    if (!target) throw new Error(`${path} does not point to another document`);
    const ids = [...new Set(current.map((row) => row[path]).filter(Boolean))];
    const found = ids.length ? load(target, { _id: { $in: ids } }) : [];
    const ready = populateRows(target.schema, found.map((row) => project(target.schema, row, select)), populate);
    const byId = new Map(ready.map((row) => [row._id, row]));
    return current.map((row) => (path in row ? { ...row, [path]: byId.get(row[path]) ?? null } : row));
  }, rows);
}

/** A search that runs when it is awaited. `One` decides between a list and a single document. */
export class Query<Result, Item> implements PromiseLike<Result> {
  private options: Options = {};
  private fields = "";
  private wishes: Populate[] = [];
  private readonly collection: Collection;
  private readonly source: (options: Options) => Row[];
  private readonly finish: (rows: Row[], lean: boolean) => unknown;
  private isLean = false;

  constructor(collection: Collection, source: (options: Options) => Row[], finish: (rows: Row[], lean: boolean) => unknown, options: Options = {}) {
    this.collection = collection;
    this.source = source;
    this.finish = finish;
    this.options = options;
  }

  sort(sort: Sort): this { this.options = { ...this.options, sort }; return this; }
  skip(skip: number): this { this.options = { ...this.options, skip }; return this; }
  limit(limit: number): this { this.options = { ...this.options, limit }; return this; }
  select(fields: string): this { this.fields = fields; return this; }
  populate(wish: Populate | Populate[]): this { this.wishes = [...this.wishes, ...[wish].flat()]; return this; }

  /** Plain data instead of a document that can be saved. The caller names the shape it selected. */
  lean<Shape = Result extends unknown[] ? Item[] : Item>(): Query<Result extends unknown[] ? Shape : Shape | null, Item> {
    this.isLean = true;
    return this as unknown as Query<Result extends unknown[] ? Shape : Shape | null, Item>;
  }

  async distinct(path: string): Promise<unknown[]> {
    const values = this.source(this.options).flatMap((row) => valuesAt(row, path)).flat().filter((value) => value !== null && value !== undefined);
    return [...new Set(values)];
  }

  private run(): Result {
    const { schema } = this.collection;
    const rows = this.source(this.options).map((row) => project(schema, row, this.fields));
    return this.finish(populateRows(schema, rows, this.wishes), this.isLean) as Result;
  }

  then<A = Result, B = never>(done?: ((value: Result) => A | PromiseLike<A>) | null, failed?: ((reason: unknown) => B | PromiseLike<B>) | null): Promise<A | B> {
    return new Promise<Result>((resolve) => resolve(this.run())).then(done, failed);
  }
}
