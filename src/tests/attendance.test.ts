import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb, type DB } from "@/lib/db";
import { createEmployee } from "@/server/services/employees";
import { ensureHolidayYear } from "@/server/services/regime";
import {
  getAttendanceMonth, setAttendanceCell, fillFullMonth, copyDay, undoLastEdit,
  setMonthLocked, applyImport,
} from "@/server/services/attendance";
import { buildImportPreview, type ParsedBcc } from "@/server/import/bcc";

const admin = { username: "quantri", role: "admin" };
let db: DB;
beforeAll(async () => {
  db = await createTestDb(true);
  await ensureHolidayYear(db, admin, 2026); // khung le 2026 (co 02/09 Quoc khanh...)
}, 60000);

async function mkEmp(name: string, startDate: string) {
  return createEmployee(db, admin, {
    fullName: name, laborType: "chinh_thuc", position: "cong_nhan", payType: "luong_thang",
    startDate, monthlySalary: 7800000, insuranceBase: 5000000,
    moneyEffectiveMonth: startDate.slice(0, 7), confirmWarnings: true,
  });
}
async function summaryOf(empId: string, month: string) {
  const data = await getAttendanceMonth(db, month);
  const row = data.rows.find((r) => r.employee.id === empId);
  if (!row) throw new Error("khong thay dong nhan vien");
  return row.summary;
}

describe("Cham cong — tong hop va xep loai (Lat 2)", () => {
  it("tong cong, cong chu nhat, o chua cham", async () => {
    const e = await mkEmp("Nguyễn Văn Tổng", "2026-01-05");
    // 2026-11-01 la chu nhat; 02/11 thu 2; 03/11 thu 3
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-11-01", field: "work", value: 1 });
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-11-02", field: "work", value: 1 });
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-11-03", field: "work", value: 0.5 });
    const s = await summaryOf(e.id, "2026-11");
    expect(s.totalWork).toBe(2.5);
    expect(s.sundayWork).toBe(1);
    // ngay thuong chua cham: 30 ngay - 5 chu nhat - 2 ngay da cham (02, 03) = 23
    expect(s.unmarked).toBe(23);
  });

  it("tang ca tu xep 3 loai theo lich — co ngay le 02/09", async () => {
    const e = await mkEmp("Trần Văn Tăng", "2026-01-05");
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-09-02", field: "ot", value: 4 }); // ngay le
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-09-06", field: "ot", value: 2 }); // chu nhat
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-09-03", field: "ot", value: 3 }); // ngay thuong
    const s = await summaryOf(e.id, "2026-09");
    expect(s.otHoliday).toBe(4);
    expect(s.otSunday).toBe(2);
    expect(s.otNormal).toBe(3);
    expect(s.holidaysInMonth).toBe(2); // 01/09 + 02/09 trong khung le 2026
  });

  it("cho viec theo NGAY (le 0,5, toi da 1/ngay) va truc dem theo GIO", async () => {
    const e = await mkEmp("Lê Văn Chờ", "2026-01-05");
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-10-05", field: "waiting", value: 0.5 });
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-10-06", field: "waiting", value: 1 });
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-10-05", field: "night", value: 6 });
    const s = await summaryOf(e.id, "2026-10");
    expect(s.waitingDays).toBe(1.5);
    expect(s.nightHours).toBe(6);
    await expect(setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-10-07", field: "waiting", value: 1.5 }))
      .rejects.toMatchObject({ code: "INVALID_WAITING" });
    await expect(setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-10-07", field: "work", value: 2 }))
      .rejects.toMatchObject({ code: "INVALID_WORK_VALUE" });
  });
});

describe("Quy luat ngay 0 — an han muc phep theo thu tu thoi gian, cong don nam", () => {
  it("vuot han muc: phan trong han muc co luong, phan du khong luong, tru tiep sang thang sau", async () => {
    // Nguoi vao 05/01/2026: han muc nam 12 ngay NHUNG cong don theo thang
    // (Delta DK-1-D1): toi thang 10 cong don = 10 -> 10 ngay 0 thang 10 an phep het;
    // toi thang 11 cong don = 11 -> chi them 1 ngay phep, 4 ngay con la khong luong.
    const e = await mkEmp("Phạm Văn Phép", "2026-01-05"); // han muc 12 ngay, cong don 1/thang
    const octZeros = ["2026-10-01", "2026-10-02", "2026-10-05", "2026-10-06", "2026-10-07", "2026-10-08", "2026-10-09", "2026-10-12", "2026-10-13", "2026-10-14"];
    for (const d of octZeros) await setAttendanceCell(db, admin, { employeeId: e.id, day: d, field: "work", value: 0 });
    const novZeros = ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06"];
    for (const d of novZeros) await setAttendanceCell(db, admin, { employeeId: e.id, day: d, field: "work", value: 0 });
    const oct = await summaryOf(e.id, "2026-10");
    expect(oct.zeroDays).toBe(10);
    expect(oct.paidLeaveDays).toBe(10);
    expect(oct.unpaidDays).toBe(0);
    const nov = await summaryOf(e.id, "2026-11");
    expect(nov.zeroDays).toBe(5);
    expect(nov.paidLeaveDays).toBe(1); // cong don toi thang 11 = 11, da dung 10
    expect(nov.unpaidDays).toBe(4);
  });

  it("vao lam giua nam: han muc tinh ti le theo so thang lam viec", async () => {
    const e = await mkEmp("Vũ Văn Giữa", "2026-06-01"); // 7 thang (6..12) -> han muc 7
    const decZeros = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10"];
    for (const d of decZeros) await setAttendanceCell(db, admin, { employeeId: e.id, day: d, field: "work", value: 0 });
    const dec = await summaryOf(e.id, "2026-12");
    expect(dec.zeroDays).toBe(8);
    expect(dec.paidLeaveDays).toBe(7);
    expect(dec.unpaidDays).toBe(1);
  });
});

describe("Cham nhanh, chep ngay, hoan tac, khoa ky", () => {
  it("cham du cong ca thang: chua chu nhat va ngay le, khong de o da co", async () => {
    const e = await mkEmp("Đỗ Văn Nhanh", "2026-06-01");
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-08-03", field: "work", value: 0 }); // o da co — khong bi de
    const r = await fillFullMonth(db, admin, { month: "2026-08", employeeId: e.id });
    // 8/2026: 31 ngay, 5 chu nhat (2,9,16,23,30), khong le -> 26 o ngay thuong; 1 o da co -> dien 25
    expect(r.filled).toBe(25);
    const s = await summaryOf(e.id, "2026-08");
    expect(s.totalWork).toBe(25);
    expect(s.unmarked).toBe(0);
    const data = await getAttendanceMonth(db, "2026-08");
    const row = data.rows.find((x) => x.employee.id === e.id)!;
    expect(row.entries["2026-08-02"]).toBeUndefined(); // chu nhat van trong
    expect(row.entries["2026-08-03"].workValue).toBe(0); // o cu giu nguyen
  });

  it("chep cong ngay truoc sang ngay sau + hoan tac lan sua gan nhat", async () => {
    const e = await mkEmp("Bùi Văn Chép", "2026-01-05");
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-11-02", field: "work", value: 1 });
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-11-02", field: "ot", value: 2 });
    await copyDay(db, admin, { month: "2026-11", fromDay: "2026-11-02", toDay: "2026-11-03" });
    const data = await getAttendanceMonth(db, "2026-11");
    const row = data.rows.find((x) => x.employee.id === e.id)!;
    expect(row.entries["2026-11-03"].workValue).toBe(1);
    expect(row.entries["2026-11-03"].otHours).toBe(2);
    // hoan tac: lan sua o gan nhat la o TC cua 02/11 (truoc thao tac chep) -> khoi phuc 0
    await undoLastEdit(db, admin, "2026-11");
    const data2 = await getAttendanceMonth(db, "2026-11");
    const row2 = data2.rows.find((x) => x.employee.id === e.id)!;
    expect(row2.entries["2026-11-02"]?.otHours ?? 0).toBe(0);
  });

  it("khoa ky: moi thao tac ghi bi chan; mo khoa thi ghi lai duoc", async () => {
    const e = await mkEmp("Hoàng Văn Khóa", "2026-01-05");
    await setMonthLocked(db, admin, "2026-07", true);
    await expect(setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-07-01", field: "work", value: 1 }))
      .rejects.toMatchObject({ code: "PERIOD_LOCKED" });
    await expect(fillFullMonth(db, admin, { month: "2026-07", employeeId: e.id }))
      .rejects.toMatchObject({ code: "PERIOD_LOCKED" });
    await setMonthLocked(db, admin, "2026-07", false);
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-07-01", field: "work", value: 1 });
    const s = await summaryOf(e.id, "2026-07");
    expect(s.totalWork).toBe(1);
  });
});

describe("Import — doi chieu va thay the (du lieu doc san tu cau truc BCC)", () => {
  // Mau so cua ca khoa trong SPEC: mau cong thang 11 (so chi la cac so 1/0/trong, khong kem ho ten that)
  const NC_19: (number | null)[] = [null, 1, 1, 1, 1, 1, 1, null, 1, 1, 1, 1, 1, 1, null, 0, 1, 1, 1, 1, 1, null, 1, 0, 1, null, null, null, null, null];
  const dayDates = NC_19.map((_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`);

  it("ca khoa: tong cong ra dung 19, khop cot tong file; doi chieu chi bao lech o Phep (quy luat ngay 0)", async () => {
    await mkEmp("Nguyễn Văn Kiểm", "2026-01-05");
    const parsed: ParsedBcc = {
      month: 11, year: 2026, dayDates,
      rows: [{
        name: "Nguyễn Văn Kiểm", nc: NC_19, tc: NC_19.map(() => null),
        fileTotals: { nc: 19, tc: 0, le: 0, phep: 0, cn: 0 }, weird: [],
      }],
    };
    const preview = await buildImportPreview(db, "2026-11", parsed);
    expect(preview.monthMatch).toBe(true);
    expect(preview.unmatchedNames).toEqual([]);
    const row = preview.rows[0];
    expect(row.computed.nc).toBe(19);
    expect(row.computed.cn).toBe(0);
    expect(row.diffs.some((d) => d.startsWith("Tổng NC"))).toBe(false);
    expect(row.diffs.some((d) => d.startsWith("Phép"))).toBe(true); // 2 ngay 0 -> app tinh phep 2, file dien tay 0
  });

  it("ten khong khop bi liet ke rieng; gia tri la bi liet ke, khong lot vao du lieu", async () => {
    const parsed: ParsedBcc = {
      month: 11, year: 2026, dayDates,
      rows: [{
        name: "Người Không Có Hồ Sơ", nc: NC_19.map(() => null), tc: NC_19.map(() => null),
        fileTotals: { nc: null, tc: null, le: null, phep: null, cn: null },
        weird: [{ day: "2026-11-10", raw: "X" }],
      }],
    };
    const preview = await buildImportPreview(db, "2026-11", parsed);
    expect(preview.unmatchedNames).toEqual(["Người Không Có Hồ Sơ"]);
    expect(preview.rows[0].employeeId).toBeNull();
    expect(preview.rows[0].weird).toHaveLength(1);
  });

  it("import lai cung thang = thay the, khong nhan doi; cho viec nhap tay duoc giu", async () => {
    const e = await mkEmp("Đặng Văn Thế", "2026-01-05");
    const days19 = dayDates.map((day, i) => ({ day, work: NC_19[i], ot: 0 }));
    await applyImport(db, admin, { month: "2026-11", fileName: "bcc.xlsx", people: [{ employeeId: e.id, days: days19 }], report: { people: [] } });
    let s = await summaryOf(e.id, "2026-11");
    expect(s.totalWork).toBe(19);
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-11-10", field: "waiting", value: 1 });
    const days10 = dayDates.map((day, i) => ({ day, work: i >= 1 && i <= 10 ? 1 : null, ot: 0 }));
    await applyImport(db, admin, { month: "2026-11", fileName: "bcc2.xlsx", people: [{ employeeId: e.id, days: days10 }], report: { people: [] } });
    s = await summaryOf(e.id, "2026-11");
    expect(s.totalWork).toBe(10);
    expect(s.waitingDays).toBe(1); // cho viec giu nguyen sau import lai
  });
});

describe("QC-L2-02 — O ngoai khoang lam viec bi khoa o tang service", () => {
  it("sua o truoc ngay vao lam -> tu choi, du lieu khong doi; tu ngay vao thi ghi duoc", async () => {
    const db = await createTestDb(true);
    const e = await createEmployee(db, admin, {
      fullName: "Người Vào Muộn", laborType: "chinh_thuc", position: "cong_nhan", payType: "luong_thang",
      startDate: "2026-09-15", monthlySalary: 7000000, insuranceBase: 4680000,
      moneyEffectiveMonth: "2026-09", confirmWarnings: true,
    });
    await expect(setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-09-01", field: "work", value: 1 }))
      .rejects.toMatchObject({ code: "DAY_OUT_OF_RANGE" });
    await expect(setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-09-14", field: "ot", value: 2 }))
      .rejects.toMatchObject({ code: "DAY_OUT_OF_RANGE" });
    const before = await getAttendanceMonth(db, "2026-09");
    expect(Object.keys(before.rows[0].entries)).toHaveLength(0);
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-09-15", field: "work", value: 1 });
    const after = await getAttendanceMonth(db, "2026-09");
    expect(after.rows[0].summary.totalWork).toBe(1);
  });

  it("sua o sau ngay nghi viec -> tu choi; dung ngay nghi thi ghi duoc", async () => {
    const db = await createTestDb(true);
    const e = await createEmployee(db, admin, {
      fullName: "Người Sắp Nghỉ", laborType: "chinh_thuc", position: "cong_nhan", payType: "luong_thang",
      startDate: "2026-01-05", monthlySalary: 7000000, insuranceBase: 4680000,
      moneyEffectiveMonth: "2026-01", confirmWarnings: true,
    });
    const { changeStatus } = await import("@/server/services/employees");
    await changeStatus(db, admin, e.id, { status: "da_nghi", endDate: "2026-09-20" });
    await expect(setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-09-21", field: "work", value: 1 }))
      .rejects.toMatchObject({ code: "DAY_OUT_OF_RANGE" });
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-09-20", field: "work", value: 1 });
    const data = await getAttendanceMonth(db, "2026-09");
    expect(data.rows[0].summary.totalWork).toBe(1);
  });

  it("import: gia tri o ngay truoc ngay vao bi bo qua + liet ke o xem truoc; hau thu applyImport cung chan", async () => {
    const db = await createTestDb(true);
    const e = await createEmployee(db, admin, {
      fullName: "Nguyễn Văn Nhập", laborType: "chinh_thuc", position: "cong_nhan", payType: "luong_thang",
      startDate: "2026-11-10", monthlySalary: 7000000, insuranceBase: 4680000,
      moneyEffectiveMonth: "2026-11", confirmWarnings: true,
    });
    const { buildImportPreview } = await import("@/server/import/bcc");
    const dayDates = ["2026-11-02", "2026-11-10", "2026-11-11"];
    const parsed = {
      month: 11, year: 2026, dayDates,
      rows: [{ name: "Nguyễn Văn Nhập", nc: [1, 1, 1], tc: [0, 0, 0], weird: [], fileTotals: { nc: 3, tc: 0, cn: null, le: null, phep: null } }],
    } as never;
    const preview = await buildImportPreview(db, "2026-11", parsed);
    const row = preview.rows[0];
    expect(row.employeeId).toBe(e.id);
    expect(row.skippedDays).toEqual(["2026-11-02"]);
    expect(row.days.map((d) => d.day)).toEqual(["2026-11-10", "2026-11-11"]);
    await applyImport(db, admin, {
      month: "2026-11", fileName: "test.xlsx",
      people: [{ employeeId: e.id, days: row.days }], report: {},
    });
    let data = await getAttendanceMonth(db, "2026-11");
    expect(Object.keys(data.rows[0].entries).sort()).toEqual(["2026-11-10", "2026-11-11"]);
    // Hau thu: dua thang payload chua ngay ngoai khoang (bo qua xem truoc) cung khong luu
    await applyImport(db, admin, {
      month: "2026-11", fileName: "test2.xlsx",
      people: [{ employeeId: e.id, days: [{ day: "2026-11-02", work: 1, ot: 0 }, { day: "2026-11-10", work: 1, ot: 0 }, { day: "2026-11-11", work: 1, ot: 0 }] }],
      report: {},
    });
    data = await getAttendanceMonth(db, "2026-11");
    expect(Object.keys(data.rows[0].entries).sort()).toEqual(["2026-11-10", "2026-11-11"]);
    expect(data.rows[0].summary.totalWork).toBe(2);
  });

  it("cham du cong + chep ngay da chan san: khong dien/khong chep ra ngoai khoang", async () => {
    const db = await createTestDb(true);
    const e = await createEmployee(db, admin, {
      fullName: "Người Giữa Tháng", laborType: "chinh_thuc", position: "cong_nhan", payType: "luong_thang",
      startDate: "2026-11-16", monthlySalary: 7000000, insuranceBase: 4680000,
      moneyEffectiveMonth: "2026-11", confirmWarnings: true,
    });
    const r = await fillFullMonth(db, admin, { month: "2026-11", employeeId: e.id });
    expect(r.filled).toBe(13); // ngay thuong tu 16/11 den 30/11, tru 2 chu nhat 22 & 29
    await copyDay(db, admin, { month: "2026-11", fromDay: "2026-11-16", toDay: "2026-11-02" });
    const data = await getAttendanceMonth(db, "2026-11");
    expect(Object.keys(data.rows[0].entries).some((day) => day < "2026-11-16")).toBe(false);
  });

  it("doi ngay vao lam: som hon -> tong hop giu dung; muon hon -> o ngoai khoang moi bi bo qua trong tong", async () => {
    const db = await createTestDb(true);
    const e = await createEmployee(db, admin, {
      fullName: "Người Đổi Ngày", laborType: "chinh_thuc", position: "cong_nhan", payType: "luong_thang",
      startDate: "2026-09-15", monthlySalary: 7000000, insuranceBase: 4680000,
      moneyEffectiveMonth: "2026-09", confirmWarnings: true,
    });
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-09-15", field: "work", value: 1 });
    await setAttendanceCell(db, admin, { employeeId: e.id, day: "2026-09-16", field: "work", value: 1 });
    const { updateEmployee } = await import("@/server/services/employees");
    await updateEmployee(db, admin, e.id, { startDate: "2026-09-01", confirmWarnings: true });
    let data = await getAttendanceMonth(db, "2026-09");
    expect(data.rows[0].summary.totalWork).toBe(2);
    await updateEmployee(db, admin, e.id, { startDate: "2026-09-16", confirmWarnings: true });
    data = await getAttendanceMonth(db, "2026-09");
    expect(data.rows[0].summary.totalWork).toBe(1); // o 15/09 nay ngoai khoang -> khong tinh
  });
});
