/**
 * Doc so tien thanh chu tieng Viet (cho dong "Bang chu" tren phieu luong —
 * SPEC-KHUNG-TINH-MOI Muc 5). Chi xu ly so nguyen >= 0 trong dai tien dong
 * thong thuong (< 1.000 ty ty). Quy uoc: "linh" truoc hang don vi le,
 * "muoi" cho 10-19, "mot" cho so 1 o hang don vi sau "muoi"/tram,
 * "lam" cho so 5 o hang don vi khi phia truoc co chu so.
 */
const DIGITS = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];

function readTriple(n: number, full: boolean): string {
  const tram = Math.floor(n / 100);
  const chuc = Math.floor((n % 100) / 10);
  const donvi = n % 10;
  const parts: string[] = [];
  if (tram > 0) parts.push(`${DIGITS[tram]} trăm`);
  else if (full) parts.push("không trăm");
  if (chuc === 0) {
    if (donvi > 0 && (tram > 0 || full)) parts.push("linh");
  } else if (chuc === 1) {
    parts.push("mười");
  } else {
    parts.push(`${DIGITS[chuc]} mươi`);
  }
  if (donvi > 0) {
    if (donvi === 1 && chuc > 1) parts.push("mốt");
    else if (donvi === 5 && chuc > 0) parts.push("lăm");
    else if (donvi === 4 && chuc > 1) parts.push("tư");
    else parts.push(DIGITS[donvi]);
  }
  return parts.join(" ");
}

export function numberToVietnameseWords(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "";
  const v = Math.floor(n);
  if (v === 0) return "Không";
  const units = ["", "nghìn", "triệu", "tỷ", "nghìn tỷ", "triệu tỷ"];
  const triples: number[] = [];
  let rest = v;
  while (rest > 0) { triples.push(rest % 1000); rest = Math.floor(rest / 1000); }
  const parts: string[] = [];
  for (let i = triples.length - 1; i >= 0; i--) {
    const t = triples[i];
    if (t === 0) continue;
    const isHighest = i === triples.length - 1;
    parts.push(readTriple(t, !isHighest));
    if (units[i]) parts.push(units[i]);
  }
  const text = parts.join(" ").replace(/\s+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function moneyToWords(n: number): string {
  return `${numberToVietnameseWords(n)} đồng`;
}
