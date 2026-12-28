import { createSeedState } from "./seed";
import type { ErpState } from "./types";

const STORAGE_KEY = "text2erp-state-v1";

export async function browserGetState(): Promise<ErpState> {
  const existing = readState();
  if (existing) return existing;
  const seed = createSeedState();
  writeState(seed);
  return seed;
}

export async function browserMutateState<T>(fn: (state: ErpState) => T | Promise<T>): Promise<T> {
  const state = structuredClone(await browserGetState());
  const result = await fn(state);
  writeState(state);
  return result;
}

export async function browserResetState(): Promise<ErpState> {
  const seed = createSeedState();
  writeState(seed);
  return seed;
}

function readState(): ErpState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ErpState;
  } catch {
    return null;
  }
}

function writeState(state: ErpState): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}
