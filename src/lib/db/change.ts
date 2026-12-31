import { matches, valuesAt, type Filter } from "./filter.ts";
import type { Schema } from "./schema.ts";

type Row = Record<string, unknown>;
export interface Change { $set?: Row; $inc?: Record<string, number>; $push?: Row; $unset?: Row; $setOnInsert?: Row }

const OPERATORS = ["$set", "$inc", "$push", "$unset", "$setOnInsert"];

/** A plain object means "set these fields". */
export function toChange(input: Change | Row): Change {
  const names = Object.keys(input).filter((key) => key.startsWith("$"));
  const unknown = names.find((name) => !OPERATORS.includes(name));
  if (unknown) throw new Error(`Unsupported change ${unknown}`);
  return names.length ? (input as Change) : { $set: input as Row };
}

/** Copies only what is on the way to the changed value. */
function put(target: unknown, [step, ...rest]: string[], value: unknown): unknown {
  const next = (current: unknown) => (rest.length ? put(current, rest, value) : value);
  if (Array.isArray(target)) return target.map((item, i) => (String(i) === step ? next(item) : item));
  const base = (target ?? {}) as Row;
  if (!rest.length && value === undefined) return Object.fromEntries(Object.entries(base).filter(([key]) => key !== step));
  return { ...base, [step]: next(base[step]) };
}

/** Turns "documents.$.status" into the position of the item that the search found. */
function position(schema: Schema, row: Row, filter: Filter, path: string): string {
  if (!path.includes(".$.")) return path;
  const [list] = path.split(".$.");
  const conditions = Object.entries(filter).filter(([key]) => key.startsWith(`${list}.`));
  const items = (valuesAt(row, list)[0] ?? []) as unknown[];
  const found = items.findIndex((item) => matches(schema, { [list]: [item] }, Object.fromEntries(conditions)));
  return path.replace(".$.", `.${found}.`);
}

export function applyChange(schema: Schema, row: Row, change: Change, filter: Filter): Row {
  const set = Object.entries(change.$set ?? {}).filter(([path, value]) => value !== undefined && schema.allows(path));
  const steps: [string, (current: unknown) => unknown][] = [
    ...set.map(([path, value]): [string, () => unknown] => [position(schema, row, filter, path), () => schema.cast(path, value)]),
    ...Object.entries(change.$inc ?? {}).map(([path, by]): [string, (current: unknown) => unknown] => [path, (current) => Number(current ?? 0) + by]),
    ...Object.entries(change.$push ?? {}).map(([path, item]): [string, (current: unknown) => unknown] => [path, (current) => [...((current ?? []) as unknown[]), item]]),
    ...Object.keys(change.$unset ?? {}).map((path): [string, () => unknown] => [path, () => undefined]),
  ];
  return steps.reduce<Row>((current, [path, next]) => put(current, path.split("."), next(valuesAt(current, path)[0])) as Row, row);
}
