import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";
import { createClient, type Client } from "@libsql/client";
import path from "node:path";
import * as schema from "./schema";
import { seedIfEmpty } from "../seed";

export type DB = LibSQLDatabase<typeof schema>;

const MIGRATIONS = path.join(process.cwd(), "drizzle");

/**
 * Lop du lieu libSQL (Thay doi kien truc so 2, SPEC-WEB Muc 2 — phan quyet cua
 * Kien truc su): CUNG MOT driver cho ca hai chang — Chang 1 Turso (Vercel),
 * Chang 2 libSQL tren VPS cong ty. Ket noi chi qua bien moi truong, khong ghi
 * cung: DATABASE_URL (libsql://... cho Turso · file:... cho cuc bo) va
 * DATABASE_AUTH_TOKEN (chi can khi noi toi Turso). Mac dinh file cuc bo
 * .data/data.db de chay dev/test khong can cau hinh them. Ban web khong con
 * module native (het lop loi file nhi phan .node cua ban desktop).
 */
export function getDatabaseUrl(): string {
  return process.env.DATABASE_URL ?? "file:.data/data.db";
}

declare global {
  var __appDb: { db: DB; client: Client; url: string } | undefined;
  var __appDbReady: Promise<void> | undefined;
}

async function openDb(url: string): Promise<{ db: DB; client: Client }> {
  const client = createClient({
    url,
    authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
  });
  await client.execute("PRAGMA foreign_keys = ON");
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  return { db, client };
}

export async function getDb(): Promise<DB> {
  const url = getDatabaseUrl();
  if (!globalThis.__appDb || globalThis.__appDb.url !== url) {
    if (globalThis.__appDb) {
      try { globalThis.__appDb.client.close(); } catch { /* da dong */ }
    }
    const { db, client } = await openDb(url);
    globalThis.__appDb = { db, client, url };
  }
  return globalThis.__appDb.db;
}

/** Migrate + seed du lieu khoi tao (idempotent). API/page goi truoc khi dung DB. */
export function ensureDbReady(): Promise<void> {
  if (!globalThis.__appDbReady) {
    globalThis.__appDbReady = (async () => {
      const db = await getDb();
      await seedIfEmpty(db);
    })();
  }
  return globalThis.__appDbReady;
}

/** Chi dung trong test: DB libSQL in-memory doc lap + migrate + (tuy chon) seed. */
export async function createTestDb(withSeed = true): Promise<DB> {
  const client = createClient({ url: ":memory:" });
  await client.execute("PRAGMA foreign_keys = ON");
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  if (withSeed) await seedIfEmpty(db);
  return db;
}

/** Chi dung trong test nen tang: DB libSQL tren FILE tam — mo lai cung file
 * bang client moi de chung minh du lieu nam o mot nguon duy nhat ben vung. */
export async function createFileTestDb(filePath: string, withSeed = true): Promise<{ db: DB; close: () => void }> {
  const client = createClient({ url: `file:${filePath}` });
  await client.execute("PRAGMA foreign_keys = ON");
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  if (withSeed) await seedIfEmpty(db);
  return { db, close: () => client.close() };
}
