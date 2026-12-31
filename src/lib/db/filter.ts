import type { Schema } from "./schema.ts";

/** Search conditions, checked in two ways: in SQL where SQLite can do it, and in code for the rest. */
export type Filter = Record<string, unknown>;
type Row = Record<string, unknown>;

export interface Condition {
  sql: string;
  params: (string | number | null)[];
  /** False when SQL may return too much, so the rows still have to go through `matches`. */
  exact: boolean;
}

const ANYTHING: Condition = { sql: "1", params: [], exact: false };
const isOperators = (value: unknown): value is Row =>
  value !== null && typeof value === "object" && !(value instanceof Date) && !(value instanceof RegExp) && !Array.isArray(value) && Object.keys(value).some((key) => key.startsWith("$"));

const plain = (value: unknown): string | number | null => {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "boolean") return value ? 1 : 0;
  return typeof value === "number" ? value : String(value);
};

const SAFE_PATH = /^[a-z_][a-z0-9_.]*$/i;
export const column = (path: string): string => {
  if (!SAFE_PATH.test(path)) throw new Error("Unexpected field name in a search");
  return path === "_id" ? "id" : `json_extract(doc,'$.${path}')`;
};

const COMPARE: Record<string, string> = { $gt: ">", $gte: ">=", $lt: "<", $lte: "<=" };

function compileOperator(schema: Schema, path: string, operator: string, value: unknown): Condition {
  const target = column(path);
  const one = () => plain(schema.cast(path, value));
  if (operator === "$ne") return { sql: `${target} IS NOT ?`, params: [one()], exact: true };
  if (operator in COMPARE) return { sql: `${target} ${COMPARE[operator]} ?`, params: [one()], exact: true };
  if (operator === "$in" || operator === "$nin") {
    // One list as a single parameter: the number of parameters in a query is limited.
    const list = (value as unknown[]).map((entry) => plain(schema.cast(path, entry)));
    const known = `${target} IN (SELECT value FROM json_each(?))`;
    const found = list.includes(null) ? `(${known} OR ${target} IS NULL)` : known;
    return { sql: operator === "$in" ? found : `NOT COALESCE(${found}, 0)`, params: [JSON.stringify(list.filter((entry) => entry !== null))], exact: true };
  }
  if (operator === "$not") {
    const inner = compileField(schema, path, value);
    return inner.exact ? { ...inner, sql: `NOT COALESCE(${inner.sql}, 0)` } : ANYTHING;
  }
  throw new Error(`Unsupported search operator ${operator}`);
}

const join = (parts: Condition[], word: "AND" | "OR"): Condition => ({
  sql: parts.length ? `(${parts.map((part) => part.sql).join(` ${word} `)})` : word === "AND" ? "1" : "0",
  params: parts.flatMap((part) => part.params), exact: parts.every((part) => part.exact),
});

function compileField(schema: Schema, path: string, value: unknown): Condition {
  if (!schema.isScalar(path) || value instanceof RegExp) return ANYTHING;
  if (isOperators(value)) return join(Object.entries(value).map(([operator, operand]) => compileOperator(schema, path, operator, operand)), "AND");
  return { sql: `${column(path)} IS ?`, params: [plain(schema.cast(path, value))], exact: true };
}

export function compile(schema: Schema, filter: Filter): Condition {
  return join(Object.entries(filter).map(([path, value]) => {
    if (path === "$or") return join((value as Filter[]).map((part) => compile(schema, part)), "OR");
    if (path === "$and") return join((value as Filter[]).map((part) => compile(schema, part)), "AND");
    return compileField(schema, path, value);
  }), "AND");
}

/** Every value at a path. A step through a list looks inside each of its items. */
export function valuesAt(row: unknown, path: string): unknown[] {
  return path.split(".").reduce<unknown[]>((found, step) => found.flatMap((value) => {
    const items = Array.isArray(value) ? value : [value];
    return items.map((item) => (item as Row | null | undefined)?.[step]);
  }), [row]);
}

function passes(found: unknown, operator: string, wanted: (value: unknown) => string | number | null, value: unknown): boolean {
  const own = plain(found);
  if (operator === "$ne") return own !== wanted(value);
  if (operator === "$in") return (value as unknown[]).map(wanted).includes(own);
  if (operator === "$nin") return !(value as unknown[]).map(wanted).includes(own);
  const other = wanted(value);
  if (own === null || other === null) return false;
  if (operator === "$gt") return own > other;
  if (operator === "$gte") return own >= other;
  if (operator === "$lt") return own < other;
  if (operator === "$lte") return own <= other;
  throw new Error(`Unsupported search operator ${operator}`);
}

function matchesField(schema: Schema, row: Row, path: string, value: unknown): boolean {
  const reached = valuesAt(row, path);
  const values = reached.flatMap((entry) => (Array.isArray(entry) ? entry : [entry]));
  const wanted = (entry: unknown) => plain(schema.isScalar(path) ? schema.cast(path, entry) : entry);
  if (value instanceof RegExp) return values.some((entry) => typeof entry === "string" && entry.search(value) >= 0);
  if (!isOperators(value)) return wanted(value) === null && values.length === 0 ? true : values.some((entry) => plain(entry) === wanted(value));
  return Object.entries(value).every(([operator, operand]) => {
    if (operator === "$not") return !matchesField(schema, row, path, operand);
    if (operator === "$ne" || operator === "$nin") return values.every((entry) => passes(entry, operator, wanted, operand));
    return values.some((entry) => passes(entry, operator, wanted, operand));
  });
}

export function matches(schema: Schema, row: Row, filter: Filter): boolean {
  return Object.entries(filter).every(([path, value]) => {
    if (path === "$or") return (value as Filter[]).some((part) => matches(schema, row, part));
    if (path === "$and") return (value as Filter[]).every((part) => matches(schema, row, part));
    return matchesField(schema, row, path, value);
  });
}

/** The fixed values of a search, which a new document starts with when nothing was found. */
export const fixedValues = (filter: Filter): Row => Object.fromEntries(Object.entries(filter).filter(([path, value]) => !path.startsWith("$") && !isOperators(value)));
