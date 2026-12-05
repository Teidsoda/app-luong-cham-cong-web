import { formatVnd } from "@/lib/labels";
import { buildSlipLines, type SlipDetailData } from "./slip-model";

export type { SlipDetailData } from "./slip-model";

/**
 * Dong chu cua anh PNG — suy ra TUYET DOI tu cung mo hinh hien thi voi phieu chuan
 * (slip-model.ts): moi dong tien kem nguyen can cu cua no (QC-L4-02).
 */
export function slipTextLines(d: SlipDetailData, month: string): string[] {
  return buildSlipLines(d, month).map((line) => {
    switch (line.kind) {
      case "row":
        return `${line.label}${line.basis ? ` (${line.basis})` : ""}: ${line.negative ? "−" : ""}${formatVnd(line.amount)}`;
      case "total":
        return `${line.label}: ${formatVnd(line.amount)}`;
      default:
        return line.text;
    }
  });
}

/** Tach dong dai thanh nhieu dong vua chieu rong anh (theo tu). */
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(next).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Ve phieu thanh anh PNG va tai xuong. Font he thong — tieng Viet hien dung. */
export function downloadSlipImage(d: SlipDetailData, month: string) {
  const model = buildSlipLines(d, month);
  const texts = slipTextLines(d, month);
  const W = 980, LH = 30, PAD = 28;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d")!;
  // Do truoc chieu cao sau khi tach dong
  const rendered: { text: string; kind: string }[] = [];
  texts.forEach((text, i) => {
    const kind = model[i].kind;
    const isTitle = kind === "title";
    const isTotal = kind === "total";
    ctx.font = `${isTitle || isTotal ? 700 : 400} ${isTitle ? 21 : 15}px Arial, sans-serif`;
    for (const seg of wrapText(ctx, text, W - PAD * 2)) rendered.push({ text: seg, kind });
  });
  canvas.width = W;
  canvas.height = PAD * 2 + rendered.length * LH;
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, W, canvas.height);
  ctx.fillStyle = "#111111";
  rendered.forEach((line, i) => {
    const isTitle = line.kind === "title";
    const isTotal = line.kind === "total";
    ctx.font = `${isTitle || isTotal ? 700 : 400} ${isTitle ? 21 : 15}px Arial, sans-serif`;
    ctx.fillText(line.text, PAD, PAD + (i + 1) * LH - 8);
  });
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `phieu-luong-${month}-${d.code}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, "image/png");
}
