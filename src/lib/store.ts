import { sql, withTx, type QueryFn } from "./db";
import { createSeedState } from "./seed";
import type { ErpState } from "./types";

const SNAPSHOT_ID = "live";

export async function getState(): Promise<ErpState> {
  return withTx(async (q) => {
    const state = await readLocked(q);
    return state;
  });
}

export async function mutateState<T>(fn: (state: ErpState) => T | Promise<T>): Promise<T> {
  return withTx(async (q) => {
    const state = await readLocked(q);
    const result = await fn(state);
    await writeState(q, state);
    return result;
  });
}

export async function resetState(): Promise<ErpState> {
  return withTx(async (q) => {
    const seed = createSeedState();
    await writeState(q, seed);
    return seed;
  });
}

async function readLocked(q: QueryFn): Promise<ErpState> {
  const rows = await q<{ payload: ErpState | string }>(
    "select payload from erp_snapshot where id = $1 for update",
    [SNAPSHOT_ID],
  );
  if (rows.length === 0) {
    const seed = createSeedState();
    await q("insert into erp_snapshot (id, payload) values ($1, $2::jsonb)", [
      SNAPSHOT_ID,
      JSON.stringify(seed),
    ]);
    return seed;
  }
  return parsePayload(rows[0].payload);
}

async function writeState(q: QueryFn, state: ErpState): Promise<void> {
  await q(
    `insert into erp_snapshot (id, payload, updated_at)
     values ($1, $2::jsonb, now())
     on conflict (id) do update set payload = excluded.payload, updated_at = now()`,
    [SNAPSHOT_ID, JSON.stringify(state)],
  );
}

function parsePayload(payload: ErpState | string): ErpState {
  if (typeof payload === "string") return JSON.parse(payload) as ErpState;
  return payload;
}

export async function pingDb(): Promise<boolean> {
  await sql("select 1 as ok");
  return true;
}
