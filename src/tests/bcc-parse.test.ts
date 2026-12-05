import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { parseBccWorkbook } from "@/server/import/parse-bcc";

// Dung lai dung cau truc file BCC that (sheet BCC, thang/nam dong 3, tieu de
// dong 5, ngay dong 6, thu dong 7, moi nguoi 2 dong NC/TC) bang du lieu hu cau.
async function buildBccBuffer(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("BCC");
  ws.getCell("A1").value = "BẢNG CHẤM CÔNG";
  ws.getCell("B3").value = "THÁNG:";
  ws.getCell("C3").value = 11;
  ws.getCell("F3").value = "NĂM";
  ws.getCell("G3").value = 2026;
  const headers = ["Stt", "Họ & tên", "Chức vụ", ""];
  headers.forEach((h, i) => { ws.getRow(5).getCell(i + 1).value = h; });
  const NC_19: (number | null)[] = [null, 1, 1, 1, 1, 1, 1, null, 1, 1, 1, 1, 1, 1, null, 0, 1, 1, 1, 1, 1, null, 1, 0, 1, null, null, null, null, null];
  for (let d = 1; d <= 30; d++) {
    ws.getRow(6).getCell(4 + d).value = new Date(Date.UTC(2026, 10, d));
    ws.getRow(7).getCell(4 + d).value = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(Date.UTC(2026, 10, d)).getUTCDay()];
  }
  ws.getRow(5).getCell(35).value = "Tổng NC/TC";
  ws.getRow(5).getCell(36).value = "Lễ";
  ws.getRow(5).getCell(37).value = "Phép";
  ws.getRow(5).getCell(38).value = "CN";
  // Nguoi 1: mau so ca khoa (tong 19)
  ws.getRow(8).getCell(1).value = 1;
  ws.getRow(8).getCell(2).value = "Nguyễn Văn Kiểm";
  ws.getRow(8).getCell(4).value = "NC";
  NC_19.forEach((v, i) => { if (v !== null) ws.getRow(8).getCell(5 + i).value = v; });
  ws.getRow(8).getCell(35).value = 19;
  ws.getRow(8).getCell(36).value = 0;
  ws.getRow(8).getCell(37).value = 0;
  ws.getRow(8).getCell(38).value = 0;
  ws.getRow(9).getCell(4).value = "TC";
  ws.getRow(9).getCell(35).value = 0;
  // Nguoi 2: co gio TC va 1 gia tri la o dong NC
  ws.getRow(10).getCell(1).value = 2;
  ws.getRow(10).getCell(2).value = "Trần Thị Mẫu";
  ws.getRow(10).getCell(4).value = "NC";
  ws.getRow(10).getCell(6).value = 1;
  ws.getRow(10).getCell(7).value = "X"; // gia tri la
  ws.getRow(10).getCell(35).value = 1;
  ws.getRow(11).getCell(4).value = "TC";
  ws.getRow(11).getCell(6).value = 2.5;
  ws.getRow(11).getCell(35).value = 2.5;
  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf as ArrayBuffer);
}

describe("Bo doc BCC (exceljs — QD-08)", () => {
  it("doc dung cau truc: thang/nam, cap NC/TC, cot tong, gia tri la", async () => {
    const parsed = await parseBccWorkbook(await buildBccBuffer());
    expect(parsed.month).toBe(11);
    expect(parsed.year).toBe(2026);
    expect(parsed.dayDates).toHaveLength(30);
    expect(parsed.dayDates[0]).toBe("2026-11-01");
    expect(parsed.rows).toHaveLength(2);
    const p1 = parsed.rows[0];
    expect(p1.name).toBe("Nguyễn Văn Kiểm");
    expect(p1.nc.reduce((a: number, b) => a + (b ?? 0), 0)).toBe(19);
    expect(p1.fileTotals).toEqual({ nc: 19, tc: 0, le: 0, phep: 0, cn: 0 });
    const p2 = parsed.rows[1];
    expect(p2.tc[1]).toBe(2.5);
    expect(p2.weird).toHaveLength(1);
    expect(p2.weird[0].raw).toBe("X");
    expect(p2.nc[2]).toBeNull(); // o la -> de trong, khong lot gia tri
  });

  it("file khong phai xlsx -> loi ro rang", async () => {
    await expect(parseBccWorkbook(Buffer.from("khong phai excel")))
      .rejects.toMatchObject({ code: "INVALID_XLSX" });
  });
});
