import "server-only";
import path from "node:path";
import fs from "node:fs/promises";
import { mkdirSync } from "node:fs";
import type { BaseItem, CollectionName } from "@/lib/types";

/**
 * Storage layer.
 * - On Netlify: Netlify Blobs (one JSON document per collection + one blob per uploaded file).
 * - Locally: SQLite via the built-in node:sqlite module + files in data/uploads.
 * Override with MENTORA_STORAGE=blobs|sqlite.
 */

interface Backend {
  list(col: CollectionName): Promise<BaseItem[]>;
  put(col: CollectionName, item: BaseItem): Promise<void>;
  remove(col: CollectionName, id: string): Promise<void>;
  putFile(id: string, data: Buffer): Promise<void>;
  getFile(id: string): Promise<Buffer | null>;
  removeFile(id: string): Promise<void>;
}

export function storageKind(): "blobs" | "sqlite" {
  const forced = process.env.MENTORA_STORAGE;
  if (forced === "blobs" || forced === "sqlite") return forced;
  const g = globalThis as { netlifyBlobsContext?: unknown; Netlify?: unknown };
  if (
    process.env.MENTORA_BUILT_ON_NETLIFY === "1" ||
    process.env.NETLIFY_BLOBS_CONTEXT ||
    g.netlifyBlobsContext ||
    g.Netlify ||
    process.env.NETLIFY === "true" ||
    process.env.NETLIFY_LOCAL ||
    process.env.AWS_LAMBDA_FUNCTION_NAME ||
    process.env.LAMBDA_TASK_ROOT
  ) {
    return "blobs";
  }
  return "sqlite";
}

/* ------------------------------ SQLite ------------------------------ */

type SqliteDb = {
  exec(sql: string): void;
  prepare(sql: string): {
    all(...params: unknown[]): Record<string, unknown>[];
    run(...params: unknown[]): unknown;
  };
};

let sqliteDb: SqliteDb | null = null;

function dataDir() {
  return path.join(process.cwd(), "data");
}

async function getSqlite(): Promise<SqliteDb> {
  if (sqliteDb) return sqliteDb;
  // Loaded lazily via getBuiltinModule so bundlers never pull node:sqlite into the Netlify build.
  const mod = process.getBuiltinModule("node:sqlite") as unknown as {
    DatabaseSync: new (file: string) => SqliteDb;
  };
  const file = process.env.MENTORA_DB_PATH || path.join(dataDir(), "mentora.sqlite");
  mkdirSync(path.dirname(file), { recursive: true });
  const db = new mod.DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS items (
    col TEXT NOT NULL,
    id TEXT NOT NULL,
    data TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (col, id)
  )`);
  sqliteDb = db;
  return db;
}

const sqliteBackend: Backend = {
  async list(col) {
    const db = await getSqlite();
    const rows = db.prepare("SELECT data FROM items WHERE col = ? ORDER BY updated_at DESC").all(col);
    return rows.map((r) => JSON.parse(String(r.data)) as BaseItem);
  },
  async put(col, item) {
    const db = await getSqlite();
    db.prepare(
      "INSERT INTO items (col, id, data, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(col, id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at",
    ).run(col, item.id, JSON.stringify(item), item.updatedAt);
  },
  async remove(col, id) {
    const db = await getSqlite();
    db.prepare("DELETE FROM items WHERE col = ? AND id = ?").run(col, id);
  },
  async putFile(id, data) {
    const dir = path.join(dataDir(), "uploads");
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, safeId(id)), data);
  },
  async getFile(id) {
    try {
      return await fs.readFile(path.join(dataDir(), "uploads", safeId(id)));
    } catch {
      return null;
    }
  },
  async removeFile(id) {
    await fs.rm(path.join(dataDir(), "uploads", safeId(id)), { force: true });
  },
};

/* --------------------------- Netlify Blobs --------------------------- */

/** Last Blobs HTTP status/error, reported by /api/health for diagnostics. */
export const blobsDiag: { lastStatus?: number; lastError?: string; lastHost?: string } = {};

/**
 * Next.js patches global fetch (caching, dedup). Talk to Blobs with the original fetch
 * and a per-request timeout so a stuck call fails fast instead of timing out the function.
 */
const blobsFetch: typeof fetch = async (input, init) => {
  const f = globalThis.fetch as typeof fetch & { _nextOriginalFetch?: typeof fetch };
  const base = f._nextOriginalFetch ?? f;
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  try {
    blobsDiag.lastHost = new URL(url).host;
  } catch {
    /* ignore */
  }
  try {
    const res = await base(input, { ...init, cache: "no-store", signal: init?.signal ?? AbortSignal.timeout(9000) });
    blobsDiag.lastStatus = res.status;
    return res;
  } catch (e) {
    blobsDiag.lastError = String((e as Error)?.message || e);
    throw e;
  }
};

async function blobStore(name: string) {
  const { getStore } = await import("@netlify/blobs");
  return getStore({ name, consistency: "strong", fetch: blobsFetch });
}

const DATA_STORE = "mentora-v3-data";
const FILE_STORE = "mentora-v3-files";

async function readCollection(col: CollectionName): Promise<BaseItem[]> {
  const store = await blobStore(DATA_STORE);
  const data = (await store.get(`${col}.json`, { type: "json" })) as BaseItem[] | null;
  return Array.isArray(data) ? data : [];
}

// Serialise writes per collection inside one function instance.
const locks = new Map<string, Promise<unknown>>();
function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  locks.set(
    key,
    next.catch(() => undefined),
  );
  return next;
}

const blobsBackend: Backend = {
  async list(col) {
    const items = await readCollection(col);
    return items.sort((a, b) => b.updatedAt - a.updatedAt);
  },
  async put(col, item) {
    await withLock(col, async () => {
      const store = await blobStore(DATA_STORE);
      const items = await readCollection(col);
      const idx = items.findIndex((i) => i.id === item.id);
      if (idx >= 0) items[idx] = item;
      else items.push(item);
      await store.setJSON(`${col}.json`, items);
    });
  },
  async remove(col, id) {
    await withLock(col, async () => {
      const store = await blobStore(DATA_STORE);
      const items = (await readCollection(col)).filter((i) => i.id !== id);
      await store.setJSON(`${col}.json`, items);
    });
  },
  async putFile(id, data) {
    const store = await blobStore(FILE_STORE);
    const ab = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
    await store.set(safeId(id), ab);
  },
  async getFile(id) {
    const store = await blobStore(FILE_STORE);
    const ab = (await store.get(safeId(id), { type: "arrayBuffer" })) as ArrayBuffer | null;
    return ab ? Buffer.from(ab) : null;
  },
  async removeFile(id) {
    const store = await blobStore(FILE_STORE);
    await store.delete(safeId(id));
  },
};

function safeId(id: string) {
  if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) throw new Error("Invalid id");
  return id;
}

export function backend(): Backend {
  return storageKind() === "blobs" ? blobsBackend : sqliteBackend;
}

export function isValidId(id: string) {
  return /^[a-zA-Z0-9_-]{1,80}$/.test(id);
}

/** Max upload size. Netlify functions accept request bodies up to ~6 MB. */
export function maxUploadBytes() {
  return storageKind() === "blobs" ? 4.5 * 1024 * 1024 : 25 * 1024 * 1024;
}
