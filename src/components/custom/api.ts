export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = (await res.json().catch(() => ({}))) as T & { message?: string; code?: string; warnings?: string[] };
  if (!res.ok) {
    const err = new Error(data.message ?? `Lỗi ${res.status}`) as Error & { code?: string; warnings?: string[]; status?: number };
    err.code = data.code; err.warnings = data.warnings; err.status = res.status;
    throw err;
  }
  return data;
}
export const fmt = (n: number | null | undefined) =>
  n === null || n === undefined ? "—" : new Intl.NumberFormat("vi-VN").format(n);
