import { asc, eq } from "drizzle-orm";
import type { DB } from "@/lib/db";
import { tetBonusRounds, tetBonusItems, employees } from "@/lib/db/schema";
import { ApiError } from "@/lib/errors";
import { writeAudit, type Actor } from "@/lib/audit";
import { assertWritable } from "@/server/write-gate";

/**
 * Thuong Tet (CHI-TIET-TAB-BANG-LUONG Muc 5 — da khoa): dot rieng theo nam,
 * so tien NHAP TAY hoan toan tung nguoi (app khong goi y cong thuc nao),
 * phieu rieng; thue cong vao thu nhap thang tra (xu ly o gatherInputs cua Tinh luong).
 */

export async function listTetRounds(db: DB) {
  const rounds = await db.select().from(tetBonusRounds).orderBy(asc(tetBonusRounds.year));
  const items = await db.select().from(tetBonusItems);
  const emps = await db.select().from(employees);
  const empById = new Map(emps.map((e) => [e.id, e]));
  return rounds.map((r) => ({
    ...r,
    items: items.filter((i) => i.roundId === r.id).map((i) => ({
      ...i,
      code: empById.get(i.employeeId)?.code ?? "?",
      fullName: empById.get(i.employeeId)?.fullName ?? "?",
    })),
    total: items.filter((i) => i.roundId === r.id).reduce((s, i) => s + i.amount, 0),
  }));
}

export async function createTetRound(db: DB, actor: Actor, input: { year: number; payDate: string }) {
  assertWritable(actor);
  const [existing] = await db.select().from(tetBonusRounds)
    .where(eq(tetBonusRounds.year, input.year)).limit(1);
  if (existing) throw new ApiError(409, "DUPLICATE", `Đã có đợt thưởng Tết cho năm ${input.year}`);
  const [row] = await db.insert(tetBonusRounds).values({
    year: input.year, payDate: input.payDate, createdBy: actor.username,
  }).returning();
  await writeAudit(db, actor, "TET_ROUND_CREATE", "tet_bonus", row.id,
    `Đợt thưởng Tết ${input.year}`, { year: input.year, payDate: input.payDate });
  return row;
}

export async function setTetItem(db: DB, actor: Actor, input: {
  roundId: string; employeeId: string; amount: number;
}) {
  assertWritable(actor);
  if (!Number.isInteger(input.amount) || input.amount < 0) {
    throw new ApiError(422, "INVALID_AMOUNT", "Số tiền thưởng Tết phải là số nguyên đồng ≥ 0");
  }
  const [existing] = await db.select().from(tetBonusItems)
    .where(eq(tetBonusItems.roundId, input.roundId)).limit(100);
  void existing;
  const all = await db.select().from(tetBonusItems).where(eq(tetBonusItems.roundId, input.roundId));
  const found = all.find((i) => i.employeeId === input.employeeId);
  if (found) {
    await db.update(tetBonusItems).set({ amount: input.amount }).where(eq(tetBonusItems.id, found.id));
    return found;
  }
  const [row] = await db.insert(tetBonusItems).values({
    roundId: input.roundId, employeeId: input.employeeId, amount: input.amount,
  }).returning();
  await writeAudit(db, actor, "TET_ITEM_SET", "tet_bonus", input.employeeId, null, {
    roundId: input.roundId, amount: input.amount,
  });
  return row;
}

export async function setTetItemPaid(db: DB, actor: Actor, input: { itemId: string; paid: boolean }) {
  assertWritable(actor);
  await db.update(tetBonusItems).set({ paid: input.paid ? 1 : 0 })
    .where(eq(tetBonusItems.id, input.itemId));
  await writeAudit(db, actor, "TET_ITEM_PAID", "tet_bonus", input.itemId, null, { paid: input.paid });
  return { ok: true };
}

export async function deleteTetItem(db: DB, actor: Actor, itemId: string) {
  assertWritable(actor);
  await db.delete(tetBonusItems).where(eq(tetBonusItems.id, itemId));
  await writeAudit(db, actor, "TET_ITEM_DELETE", "tet_bonus", itemId, null, {});
  return { ok: true };
}

/** Mo phieu thuong Tet cua 1 nguoi — ghi nhat ky xem (cung luat nhu phieu luong). */
export async function viewTetSlip(db: DB, actor: Actor, itemId: string) {
  const [item] = await db.select().from(tetBonusItems).where(eq(tetBonusItems.id, itemId)).limit(1);
  if (!item) throw new ApiError(404, "NOT_FOUND", "Không thấy phiếu thưởng Tết");
  const [round] = await db.select().from(tetBonusRounds).where(eq(tetBonusRounds.id, item.roundId)).limit(1);
  const [emp] = await db.select().from(employees).where(eq(employees.id, item.employeeId)).limit(1);
  await writeAudit(db, actor, "TET_SLIP_VIEW", "tet_bonus", item.employeeId,
    emp ? `${emp.code} · ${emp.fullName}` : null, { year: round?.year, amount: item.amount });
  return { item, round, employee: emp ?? null };
}
