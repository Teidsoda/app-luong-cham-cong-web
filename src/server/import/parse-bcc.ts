import ExcelJS from "exceljs";
import { ApiError } from "@/lib/errors";
import { normalizeName, type ParsedBcc, type ParsedBccRow } from "@/server/import/bcc";

/**
 * Bo doc file bang cham cong BCC cua cong ty (exceljs — QD-08).
 * Cau truc file that: sheet «BCC» · dong 3 ghi THANG/NAM · dong tieu de chua
 * «Ho & ten» · dong ngay ngay duoi tieu de · moi nguoi 2 dong NC/TC o cot loai
 * dong · cac cot tong o cuoi: Tong NC/TC · Le · Phep · CN.
 * Doc theo dau vet cau truc (khong khoa cung so dong/cot) de chiu duoc lech nhe.
 */

type CellVal = { num: number | null; text: string; date: Date | null };

function readCell(cell: ExcelJS.Cell): CellVal {
  const v = cell.value as unknown;
  if (v === null || v === undefined) return { num: null, text: "", date: null };
  if (typeof v === "number") return { num: v, text: String(v), date: null };
  if (v instanceof Date) return { num: null, text: "", date: v };
  if (typeof v === "string") return { num: null, text: v, date: null };
  if (typeof v === "object") {
    const o = v as { result?: unknown; richText?: { text: string }[]; text?: string };
    if (o.result instanceof Date) return { num: null, text: "", date: o.result };
    if (typeof o.result === "number") return { num: o.result, text: String(o.result), date: null };
    if (typeof o.result === "string") return { num: null, text: o.result, date: null };
    if (Array.isArray(o.richText)) return { num: null, text: o.richText.map((r) => r.text).join(""), date: null };
    if (typeof o.text === "string") return { num: null, text: o.text, date: null };
  }
  return { num: null, text: String(v), date: null };
}

const isoOf = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;

export async function parseBccWorkbook(buffer: Buffer): Promise<ParsedBcc> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buffer as unknown as ExcelJS.Buffer);
  } catch {
    throw new ApiError(422, "INVALID_XLSX", "File không đọc được — cần file Excel .xlsx đúng định dạng bảng chấm công");
  }
  const ws = wb.getWorksheet("BCC") ?? wb.worksheets[0];
  if (!ws) throw new ApiError(422, "INVALID_XLSX", "File không có sheet nào");

  const maxRow = ws.rowCount;
  const maxCol = ws.columnCount;
  const grid: CellVal[][] = [];
  for (let r = 1; r <= maxRow; r++) {
    const row: CellVal[] = [];
    for (let c = 1; c <= maxCol; c++) row.push(readCell(ws.getRow(r).getCell(c)));
    grid.push(row);
  }
  const at = (r: number, c: number): CellVal => grid[r - 1]?.[c - 1] ?? { num: null, text: "", date: null };

  // --- Thang / nam: nhan «THÁNG» / «NĂM» o dau sheet, so o o lien ke phia phai ---
  let month: number | null = null;
  let year: number | null = null;
  for (let r = 1; r <= Math.min(8, maxRow); r++) {
    for (let c = 1; c <= maxCol; c++) {
      const t = normalizeName(at(r, c).text);
      if (t === "thang:" || t === "thang") {
        for (let k = c + 1; k <= Math.min(c + 3, maxCol); k++) if (at(r, k).num !== null) { month = at(r, k).num; break; }
      }
      if (t === "nam" || t === "nam:") {
        for (let k = c + 1; k <= Math.min(c + 3, maxCol); k++) if (at(r, k).num !== null) { year = at(r, k).num; break; }
      }
      const dateCell = at(r, c).date;
      if (!month && dateCell) { month = dateCell.getUTCMonth() + 1; year = dateCell.getUTCFullYear(); }
    }
  }
  if (!month || !year) {
    throw new ApiError(422, "MONTH_NOT_FOUND", "Không tìm thấy tháng/năm ghi trong file — kiểm tra lại file bảng chấm công");
  }

  // --- Dong tieu de: chua o «Ho & ten» ---
  let headerRow = -1;
  let nameCol = -1;
  for (let r = 1; r <= maxRow; r++) {
    for (let c = 1; c <= maxCol; c++) {
      const t = normalizeName(at(r, c).text);
      if (t.includes("ho") && t.includes("ten") && t.length <= 12) { headerRow = r; nameCol = c; break; }
    }
    if (headerRow > 0) break;
  }
  if (headerRow < 0) throw new ApiError(422, "HEADER_NOT_FOUND", "Không tìm thấy dòng tiêu đề có cột «Họ & tên» trong file");

  // --- Cot ngay: dong ngay nam ngay duoi dong tieu de; o la Date (hoac so ngay) ---
  const dateRow = headerRow + 1;
  const dayCols: { col: number; dayISO: string }[] = [];
  for (let c = nameCol + 1; c <= maxCol; c++) {
    const cell = at(dateRow, c);
    if (cell.date && cell.date.getUTCFullYear() === year && cell.date.getUTCMonth() + 1 === month) {
      dayCols.push({ col: c, dayISO: isoOf(cell.date) });
    } else if (cell.num !== null && cell.num >= 1 && cell.num <= 31 && dayCols.length > 0) {
      dayCols.push({ col: c, dayISO: `${year}-${String(month).padStart(2, "0")}-${String(cell.num).padStart(2, "0")}` });
    }
  }
  if (dayCols.length < 28) {
    throw new ApiError(422, "DAYS_NOT_FOUND", `Chỉ tìm thấy ${dayCols.length} cột ngày trong file — không đúng cấu trúc bảng chấm công tháng`);
  }
  const typeCol = dayCols[0].col - 1;
  const dayDates = dayCols.map((d) => d.dayISO);
  // Cot tong: tim o tieu de chua «tong» (file that co the thua 1 cot ngay mau
  // cho thang 31 ngay nen khong suy tu cot ngay cuoi). Le/Phep/CN nam lien sau.
  let totalsCol = dayCols[dayCols.length - 1].col + 1;
  let leCol = totalsCol + 1, phepCol = totalsCol + 2, cnCol = totalsCol + 3;
  for (let c = dayCols[dayCols.length - 1].col + 1; c <= maxCol; c++) {
    const t = normalizeName(at(headerRow, c).text).replace(/\s+/g, " ");
    if (t.startsWith("tong")) { totalsCol = c; leCol = c + 1; phepCol = c + 2; cnCol = c + 3; break; }
  }
  // Cot Stt (de dinh danh dong khong ten)
  let sttCol = 1;
  for (let c = 1; c < nameCol; c++) {
    if (normalizeName(at(headerRow, c).text).startsWith("stt")) { sttCol = c; break; }
  }

  // --- Dong du lieu: tu sau dong thu (headerRow + 3), ghep cap NC/TC ---
  const rows: ParsedBccRow[] = [];
  let current: ParsedBccRow | null = null;
  const blankArr = () => dayDates.map(() => null);
  for (let r = headerRow + 3; r <= maxRow; r++) {
    const kind = at(r, typeCol).text.trim().toUpperCase();
    if (kind !== "NC" && kind !== "TC") {
      if (kind === "" && at(r, nameCol).text.trim() === "") continue;
      continue;
    }
    if (kind === "NC") {
      const stt = at(r, sttCol).num;
      const rawName = at(r, nameCol).text.trim();
      current = {
        name: rawName || `(Dòng không tên${stt ? ` — Stt ${stt}` : ""})`,
        nc: blankArr(), tc: blankArr(),
        fileTotals: { nc: null, tc: null, le: null, phep: null, cn: null },
        weird: [],
      };
      rows.push(current);
    } else if (!current) {
      current = {
        name: at(r, nameCol).text.trim() || "(Dòng không tên)",
        nc: blankArr(), tc: blankArr(),
        fileTotals: { nc: null, tc: null, le: null, phep: null, cn: null },
        weird: [],
      };
      rows.push(current);
    }
    const target = kind === "NC" ? current.nc : current.tc;
    dayCols.forEach(({ col, dayISO }, i) => {
      const cell = at(r, col);
      if (cell.num !== null) {
        if (kind === "NC" && cell.num !== 0 && cell.num !== 0.5 && cell.num !== 1) {
          current!.weird.push({ day: dayISO, raw: cell.text || String(cell.num) });
          target[i] = null;
        } else if (cell.num < 0) {
          current!.weird.push({ day: dayISO, raw: cell.text || String(cell.num) });
          target[i] = null;
        } else {
          target[i] = cell.num;
        }
      } else if (cell.text.trim() !== "") {
        current!.weird.push({ day: dayISO, raw: cell.text.trim() });
        target[i] = null;
      }
    });
    if (kind === "NC") {
      current.fileTotals.nc = at(r, totalsCol).num;
      current.fileTotals.le = at(r, leCol).num;
      current.fileTotals.phep = at(r, phepCol).num;
      current.fileTotals.cn = at(r, cnCol).num;
    } else {
      current.fileTotals.tc = at(r, totalsCol).num;
      if (current.fileTotals.cn === null) current.fileTotals.cn = at(r, cnCol).num;
    }
  }
  // Bo cac cap dong MAU trong hoan toan (khong ten that, khong so lieu, khong tong)
  const hasData = (x: ParsedBccRow) =>
    x.nc.some((v) => v !== null) || x.tc.some((v) => v !== null)
    || Object.values(x.fileTotals).some((v) => v !== null) || x.weird.length > 0
    || !x.name.startsWith("(Dòng không tên");
  const kept = rows.filter(hasData);
  if (!kept.length) throw new ApiError(422, "NO_DATA_ROWS", "Không tìm thấy dòng dữ liệu NC/TC nào trong file");
  return { month, year, dayDates, rows: kept };
}
