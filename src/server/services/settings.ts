import { eq } from "drizzle-orm";
import type { DB } from "@/lib/db";
import { appSettings } from "@/lib/db/schema";
import { writeAudit, type Actor } from "@/lib/audit";
import { assertWritable } from "@/server/write-gate";

/**
 * Cai dat chung cua he thong (Thay doi kien truc so 2): ban desktop luu o
 * file cau hinh cua tung may; ban web luu trong co so du lieu — mot nguon
 * duy nhat cho moi nguoi dung. Hien tai gom «ten don vi» in o dau phieu
 * luong (nhan trang: de trong thi khong in).
 */
export const ORG_NAME_KEY = "org_name";

export async function getOrgName(db: DB): Promise<string> {
  const [row] = await db.select().from(appSettings).where(eq(appSettings.key, ORG_NAME_KEY)).limit(1);
  return row?.value ?? "";
}

export async function setOrgName(db: DB, actor: Actor, orgName: string): Promise<{ orgName: string }> {
  assertWritable(actor);
  const value = orgName.trim().slice(0, 200);
  const now = new Date().toISOString();
  await db.insert(appSettings).values({ key: ORG_NAME_KEY, value, updatedAt: now })
    .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedAt: now } });
  await writeAudit(db, actor, "SETTINGS_UPDATE", "settings", null, "Cập nhật cài đặt", { fields: ["orgName"] });
  return { orgName: value };
}
