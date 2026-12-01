// In-memory stand-in for "@/lib/firebase-admin", just enough Firestore for the split routes.
import { FieldPath } from "firebase-admin/firestore";

type Data = Record<string, unknown>;
export const store = new Map<string, Data>(); // path → data
let auto = 0;

const clone = <T,>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

function applyValue(current: unknown, v: unknown): unknown {
  const name = (v as object | null)?.constructor?.name;
  if (name === "ServerTimestampTransform") return { _ts: Date.now() + auto++ };
  if (name === "ArrayUnionTransform") {
    const arr = Array.isArray(current) ? [...current] : [];
    for (const e of (v as { elements: unknown[] }).elements) if (!arr.includes(e)) arr.push(e);
    return arr;
  }
  if (name === "ArrayRemoveTransform") {
    const rm = (v as { elements: unknown[] }).elements;
    return (Array.isArray(current) ? current : []).filter((e) => !rm.includes(e));
  }
  return clone(v);
}
function setPath(obj: Data, segs: string[], v: unknown) {
  let o = obj;
  for (const s of segs.slice(0, -1)) o = (o[s] ??= {}) as Data;
  const last = segs[segs.length - 1];
  if ((v as object | null)?.constructor?.name === "DeleteTransform") delete o[last];
  else o[last] = applyValue(o[last], v);
}
const segsOf = (f: string | FieldPath) => (typeof f === "string" ? f.split(".") : (f as unknown as { segments: string[] }).segments);

class Snap {
  constructor(public ref: DocRef, private d: Data | undefined) {}
  get exists() { return this.d !== undefined; }
  get id() { return this.ref.id; }
  data() { return clone(this.d); }
  get(f: string) { return segsOf(f).reduce<unknown>((o, s) => (o as Data | undefined)?.[s], this.d); }
}
class QuerySnap {
  constructor(public docs: Snap[]) {}
  get empty() { return this.docs.length === 0; }
  get size() { return this.docs.length; }
}
class DocRef {
  constructor(public path: string) {}
  get id() { return this.path.split("/").pop()!; }
  collection(name: string) { return new ColRef(`${this.path}/${name}`); }
  async get() { return new Snap(this, store.get(this.path)); }
}
class Query {
  constructor(public path: string, public filters: [string, string, unknown][] = [], public lim = Infinity) {}
  where(f: string, op: string, v: unknown) { return new Query(this.path, [...this.filters, [f, op, v]], this.lim); }
  limit(n: number) { return new Query(this.path, this.filters, n); }
  async get() {
    const prefix = this.path + "/";
    const docs = [...store.entries()]
      .filter(([p]) => p.startsWith(prefix) && !p.slice(prefix.length).includes("/"))
      .map(([p, d]) => new Snap(new DocRef(p), d))
      .filter((s) => this.filters.every(([f, op, v]) => (op === "==" ? s.get(f) === v : op === "array-contains" ? (s.get(f) as unknown[])?.includes(v) : false)))
      .slice(0, this.lim);
    return new QuerySnap(docs);
  }
}
class ColRef extends Query {
  doc(id?: string) { return new DocRef(`${this.path}/${id ?? "auto" + ++auto}`); }
}

function update(ref: DocRef, ...args: unknown[]) {
  const d = store.get(ref.path);
  if (!d) throw new Error(`NOT_FOUND update ${ref.path}`);
  const next = clone(d);
  if (args.length === 1) for (const [k, v] of Object.entries(args[0] as Data)) setPath(next, k.split("."), v);
  else for (let i = 0; i < args.length; i += 2) setPath(next, segsOf(args[i] as string), args[i + 1]);
  store.set(ref.path, next);
}
function set(ref: DocRef, data: Data) {
  const out: Data = {};
  for (const [k, v] of Object.entries(data)) out[k] = applyValue(undefined, v);
  store.set(ref.path, out);
}

const db = {
  collection: (n: string) => new ColRef(n),
  batch() {
    const ops: (() => void)[] = [];
    return {
      set: (r: DocRef, d: Data) => ops.push(() => set(r, d)),
      delete: (r: DocRef) => ops.push(() => store.delete(r.path)),
      update: (r: DocRef, ...a: unknown[]) => ops.push(() => update(r, ...a)),
      commit: async () => ops.forEach((o) => o()),
    };
  },
  async runTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
    // Writes are buffered and applied only if fn succeeds (like Firestore). Reads see committed state.
    const ops: (() => void)[] = [];
    let wrote = false;
    const tx = {
      get: (r: DocRef | Query) => { if (wrote) throw new Error("Firestore: reads must come before writes"); return r.get(); },
      set: (r: DocRef, d: Data) => { wrote = true; ops.push(() => set(r, d)); },
      update: (r: DocRef, ...a: unknown[]) => { wrote = true; ops.push(() => update(r, ...a)); },
      delete: (r: DocRef) => { wrote = true; ops.push(() => store.delete(r.path)); },
    };
    const result = await fn(tx);
    ops.forEach((o) => o());
    return result;
  },
  async recursiveDelete(ref: DocRef) { for (const p of [...store.keys()]) if (p === ref.path || p.startsWith(ref.path + "/")) store.delete(p); },
};

export const cleanEnv = (v?: string) => (v ?? "").trim();
export const getAdminDb = () => db;
// Tokens in tests are "uid|email|Name".
export const getAdminAuth = () => ({
  async verifyIdToken(token: string) {
    const [uid, email, name] = token.split("|");
    if (!uid) throw new Error("bad token");
    return { uid, email, email_verified: true, name };
  },
});
