import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const cache = globalThis as unknown as {
  dbPool?: pg.Pool;
  dbLocal?: Promise<PGlite>;
  dbReady?: Promise<void>;
};

export type QueryFn = <T = Record<string, unknown>>(
  text: string,
  params?: unknown[],
) => Promise<T[]>;

async function queryWith<T>(
  runner: { query: (text: string, params?: unknown[]) => Promise<{ rows: T[] }> },
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  return (await runner.query(text, params)).rows;
}

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  await ensureReady();
  if (databaseUrl !== "") {
    cache.dbPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return queryWith<T>(cache.dbPool, text, params);
  }
  cache.dbLocal ??= startLocal().catch((error: unknown) => {
    cache.dbLocal = undefined;
    throw error;
  });
  return queryWith<T>(await cache.dbLocal, text, params);
}

export async function withTx<T>(fn: (q: QueryFn) => Promise<T>): Promise<T> {
  await ensureReady();
  if (databaseUrl !== "") {
    cache.dbPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    const client = await cache.dbPool.connect();
    try {
      await client.query("begin");
      const q: QueryFn = async (text, params = []) => queryWith(client, text, params);
      const result = await fn(q);
      await client.query("commit");
      return result;
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }
  }
  const db = await (cache.dbLocal as Promise<PGlite>);
  return db.transaction(async (tx) => {
    const q: QueryFn = async <T,>(text: string, params: unknown[] = []) => {
      const result = await tx.query<T>(text, params);
      return result.rows;
    };
    return fn(q);
  });
}

async function ensureReady(): Promise<void> {
  cache.dbReady ??= boot().catch((error: unknown) => {
    cache.dbReady = undefined;
    throw error;
  });
  await cache.dbReady;
}

async function boot(): Promise<void> {
  if (databaseUrl !== "") {
    cache.dbPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    await applyMigrations({
      query: (text, params) => cache.dbPool!.query(text, params),
      exec: (text) => cache.dbPool!.query(text),
    });
    return;
  }
  cache.dbLocal ??= startLocal().catch((error: unknown) => {
    cache.dbLocal = undefined;
    throw error;
  });
  await cache.dbLocal;
}

async function startLocal(): Promise<PGlite> {
  const db = new PGlite(process.env.NODE_ENV === "production" ? undefined : ".pglite");
  try {
    await applyMigrations({
      query: (text, params) => db.query(text, params),
      exec: (text) => db.exec(text),
    });
    return db;
  } catch (error) {
    await db.close().catch(() => undefined);
    throw error;
  }
}

async function applyMigrations(runner: {
  query: (text: string, params?: unknown[]) => Promise<{ rows: Array<{ name: string }> }>;
  exec: (text: string) => Promise<unknown>;
}): Promise<void> {
  await runner.exec("create table if not exists schema_migrations (name text primary key)");
  const done = new Set((await runner.query("select name from schema_migrations")).rows.map((r) => r.name));
  const files = (await readdir("migrations").catch(() => [])).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files.filter((f) => !done.has(f))) {
    const migration = await readFile(`migrations/${file}`, "utf8");
    await runner.exec(migration);
    await runner.query("insert into schema_migrations (name) values ($1)", [file]);
  }
}
