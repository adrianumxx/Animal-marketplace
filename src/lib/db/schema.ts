/** Describes the shape of the stored documents, and cleans every value before it is saved or searched. */
const OBJECT_ID = Symbol("id");
const MIXED = Symbol("mixed");
const HEX = 16;
const ID_RANDOM_BYTES = 8;
const ID_TIME_DIGITS = 8;
const SECOND_MS = 1000;

type Row = Record<string, unknown>;
type Primitive = StringConstructor | NumberConstructor | BooleanConstructor | DateConstructor | typeof OBJECT_ID | typeof MIXED;
type FieldType = Primitive | readonly Primitive[];

export interface Field {
  type: FieldType;
  required?: boolean;
  unique?: boolean;
  index?: boolean;
  /** Left out of every result unless it is asked for by name. */
  select?: boolean;
  lowercase?: boolean;
  trim?: boolean;
  enum?: readonly (string | number | null)[];
  min?: number;
  max?: number;
  default?: unknown;
  ref?: string;
}
export type Definition = { readonly [name: string]: Field | Definition };

type ValueOf<T> =
  T extends StringConstructor ? string : T extends NumberConstructor ? number : T extends BooleanConstructor ? boolean :
  T extends DateConstructor ? Date : T extends typeof OBJECT_ID ? string : T extends readonly (infer Item)[] ? ValueOf<Item>[] : unknown;
export type Infer<D> = {
  -readonly [K in keyof D]: D[K] extends { type: infer T extends FieldType } ? ValueOf<T> : D[K] extends Definition ? Infer<D[K]> : unknown;
};

export interface IndexOptions { name?: string; unique?: boolean; where?: Row }
export interface Index { fields: string[]; name: string; unique: boolean; where: Row }

const isField = (entry: Field | Definition): entry is Field => {
  const type = (entry as Field).type as unknown;
  return typeof type === "function" || typeof type === "symbol" || Array.isArray(type);
};

export function newId(): string {
  const time = Math.floor(Date.now() / SECOND_MS).toString(HEX).padStart(ID_TIME_DIGITS, "0");
  const random = crypto.getRandomValues(new Uint8Array(ID_RANDOM_BYTES));
  return time + Array.from(random, (byte) => byte.toString(HEX).padStart(2, "0")).join("");
}

function castDate(value: unknown): Date | null {
  const date = value instanceof Date ? value : new Date(value as string | number);
  return Number.isNaN(date.getTime()) ? null : date;
}

function castOne(type: Primitive, field: Field, value: unknown): unknown {
  if (value === null || value === undefined || type === MIXED) return value ?? null;
  if (type === OBJECT_ID) return String((value as Row)._id ?? value).toLowerCase();
  if (type === Date) return castDate(value);
  if (type === Number) return Number(value);
  if (type === Boolean) return value === "false" ? false : Boolean(value);
  const text = String(value);
  const trimmed = field.trim ? text.trim() : text;
  return field.lowercase ? trimmed.toLowerCase() : trimmed;
}

const castField = (field: Field, value: unknown): unknown => {
  if (!Array.isArray(field.type)) return castOne(field.type as Primitive, field, value);
  const [item] = field.type as Primitive[];
  return (Array.isArray(value) ? value : value === null || value === undefined ? [] : [value]).map((entry) => castOne(item, field, entry));
};

const defaultOf = (field: Field): unknown => {
  const value = typeof field.default === "function" ? (field.default as () => unknown)() : structuredClone(field.default);
  return castField(field, value);
};

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

function check(path: string, field: Field, value: unknown): void {
  if (value === null || value === undefined || value === "") {
    if (field.required) throw new ValidationError(`${path} is required`);
    return;
  }
  const outside = (entry: unknown) => field.enum && !field.enum.includes(entry as string);
  if ((Array.isArray(value) ? value : [value]).some(outside)) throw new ValidationError(`${path} has a value that is not allowed`);
  if (typeof value !== "number") return;
  if (Number.isNaN(value)) throw new ValidationError(`${path} must be a number`);
  if (value < (field.min ?? -Infinity) || value > (field.max ?? Infinity)) throw new ValidationError(`${path} is out of range`);
}

export class Schema<const D extends Definition = Definition> {
  static readonly Types = { ObjectId: OBJECT_ID, Mixed: MIXED } as const;
  readonly indexes: Index[] = [];
  readonly definition: D;
  readonly timestamps: { created: boolean; updated: boolean };
  private readonly fields = new Map<string, Field>();

  constructor(definition: D, options: { created?: boolean; updated?: boolean } = {}) {
    this.definition = definition;
    this.timestamps = { created: options.created ?? true, updated: options.updated ?? false };
    this.register(definition, "");
    if (!this.fields.has("_id")) this.fields.set("_id", { type: OBJECT_ID });
    if (this.timestamps.created) this.fields.set("created_at", { type: Date });
    if (this.timestamps.updated) this.fields.set("updated_at", { type: Date });
    for (const [path, field] of this.fields) if (field.unique || field.index) this.index([path], { unique: field.unique });
  }

  private register(definition: Definition, prefix: string): void {
    for (const [name, entry] of Object.entries(definition)) {
      if (isField(entry)) this.fields.set(prefix + name, entry);
      else this.register(entry, `${prefix}${name}.`);
    }
  }

  index(fields: string[], { name = fields.join("_").replaceAll(".", "_"), unique = false, where = {} }: IndexOptions = {}): this {
    this.indexes.push({ fields, name, unique, where });
    return this;
  }

  field(path: string): Field | undefined {
    return this.fields.get(path);
  }

  /** True for paths that hold one plain value, which SQLite can compare by itself. */
  isScalar(path: string): boolean {
    const type = this.fields.get(path)?.type;
    return type !== undefined && type !== MIXED && !Array.isArray(type);
  }

  hidden(): string[] {
    return [...this.fields].filter(([, field]) => field.select === false).map(([path]) => path);
  }

  cast(path: string, value: unknown): unknown {
    const field = this.fields.get(path);
    return field ? castField(field, value) : value;
  }

  /** Known field, or something inside a known group or free-form field. */
  allows(path: string): boolean {
    if (this.fields.has(path)) return true;
    const parents = path.split(".").slice(0, -1).map((_, i, parts) => parts.slice(0, i + 1).join("."));
    return parents.some((parent) => { const type = this.fields.get(parent)?.type; return type === MIXED || Array.isArray(type); })
      || [...this.fields.keys()].some((known) => known.startsWith(`${path}.`));
  }

  /** A complete, checked document: unknown fields are dropped and missing ones get their default. */
  build(input: Row): Row {
    const now = new Date();
    const own = this.fill(this.definition, input, "");
    return {
      _id: input._id === undefined ? newId() : this.cast("_id", input._id), ...own,
      ...(this.timestamps.created ? { created_at: castDate(input.created_at ?? now) } : {}),
      ...(this.timestamps.updated ? { updated_at: castDate(input.updated_at ?? now) } : {}),
    };
  }

  private fill(definition: Definition, input: Row, prefix: string): Row {
    const entries = Object.entries(definition).map(([name, entry]): [string, unknown] => {
      const value = input[name];
      if (!isField(entry)) return [name, this.fill(entry, (value ?? {}) as Row, `${prefix}${name}.`)];
      const ready = value !== undefined ? castField(entry, value) : entry.default === undefined ? undefined : defaultOf(entry);
      check(prefix + name, entry, ready);
      return [name, ready];
    });
    return Object.fromEntries(entries.filter(([, value]) => value !== undefined));
  }

  /** Dates are stored as text; everything else already comes back as it was. */
  revive(stored: string): Row {
    const row = JSON.parse(stored) as Row;
    const dates = [...this.fields].filter(([path, field]) => field.type === Date && typeof row[path] === "string");
    return { ...row, ...Object.fromEntries(dates.map(([path]) => [path, new Date(row[path] as string)])) };
  }
}
