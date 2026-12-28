export function isStaticErp(): boolean {
  return process.env.NEXT_PUBLIC_STATIC_ERP === "true";
}

export function appBasePath(): string {
  return process.env.NEXT_PUBLIC_BASE_PATH ?? "";
}

export function publicAsset(path: string): string {
  const base = appBasePath();
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${base}${clean}`;
}
