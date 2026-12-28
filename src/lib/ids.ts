export function nid(prefix: string, n: number): string {
  return `${prefix}_${String(n).padStart(4, "0")}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function hoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * 3600_000).toISOString();
}
