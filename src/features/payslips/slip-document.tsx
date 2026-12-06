import { formatVnd } from "@/lib/labels";
import { buildSlipLines, type SlipDetailData, type SlipLine } from "./slip-model";

export type { SlipDetailData } from "./slip-model";

const rowStyle: React.CSSProperties = { display: "flex", justifyContent: "space-between", gap: 12, padding: "3px 0", borderTop: "1px solid var(--color-border)" };
const basisStyle: React.CSSProperties = { color: "var(--color-muted)", fontSize: 12.5 };

function renderLine(line: SlipLine, i: number) {
  switch (line.kind) {
    case "org":
      return <p key={i} style={{ textAlign: "center", fontWeight: 600, margin: "0 0 2px" }}>{line.text}</p>;
    case "title":
      return <h2 key={i} style={{ textAlign: "center", margin: "4px 0" }}>{line.text}</h2>;
    case "text":
      return <p key={i} style={{ margin: "2px 0" }}>{line.text}</p>;
    case "tiles":
      return (
        <div key={i} style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "10px 0 4px" }}>
          {line.items.map((t) => (
            <div
              key={t.label}
              style={{
                flex: "1 1 86px", textAlign: "center", padding: "6px 4px",
                border: `1px solid ${t.strong ? "var(--color-primary)" : "var(--color-border)"}`,
                borderRadius: "var(--radius-sm)",
                background: t.strong ? "var(--color-primary)" : "transparent",
                color: t.strong ? "#fff" : "inherit",
              }}
            >
              <div style={{ fontSize: 11.5, color: t.strong ? "#fff" : "var(--color-muted)" }}>{t.label}</div>
              <div className="num" style={{ fontSize: 16, fontWeight: 700, textAlign: "center" }}>{t.value}</div>
            </div>
          ))}
        </div>
      );
    case "section":
      return <h3 key={i} style={{ marginBottom: 4 }}>{line.text}</h3>;
    case "row":
      return (
        <div key={i} style={rowStyle}>
          <span>{line.label}{line.basis && <span style={basisStyle}> ({line.basis})</span>}</span>
          <span className="num">{line.negative ? "−" : ""}{formatVnd(line.amount)}</span>
        </div>
      );
    case "total":
      return (
        <div key={i} style={{ ...rowStyle, fontWeight: 700, fontSize: line.label === "THỰC LĨNH (A − B)" ? 17 : undefined }}>
          <span>{line.label}</span><span className="num">{formatVnd(line.amount)}</span>
        </div>
      );
    case "note":
      return <p key={i} style={{ margin: "2px 0", ...basisStyle }}>{line.text}</p>;
    case "footer":
      return <p key={i} style={{ textAlign: "center", marginTop: 14, ...basisStyle }}>{line.text}</p>;
    default:
      return null;
  }
}

/**
 * Ban phieu luong tren man hinh + ban in/PDF — ve tu MO HINH HIEN THI DUY NHAT
 * (slip-model.ts, dung chung voi anh PNG). Mau theo SPEC-KHUNG-TINH-MOI Muc 5:
 * dai o tom tat cong (o hl to dam) · muc A/B · hai khung dong khung rieng
 * «Cach tinh thue» va «Phan doanh nghiep dong». Thong bao so lieu — KHONG dong ky nhan.
 */
export default function SlipDocument({ detail, month }: { detail: SlipDetailData; month: string }) {
  const lines = buildSlipLines(detail, month);
  const blocks: React.ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.kind === "section" && line.framed) {
      const inner: SlipLine[] = [];
      let j = i + 1;
      while (j < lines.length && lines[j].kind !== "section") {
        // Dong footer (ban quyen) khong nam trong khung
        if (lines[j].kind === "footer") break;
        inner.push(lines[j]);
        j++;
      }
      blocks.push(
        <div key={`frame-${i}`} style={{ border: "1px solid var(--color-border)", borderRadius: "var(--radius-sm)", padding: "4px 12px 10px", margin: "12px 0" }}>
          {renderLine(line, i)}
          {inner.map((l, k) => renderLine(l, i + 1 + k))}
        </div>,
      );
      i = j;
    } else {
      blocks.push(renderLine(line, i));
      i++;
    }
  }
  return (
    <article className="slip-doc" style={{ fontFamily: "inherit", maxWidth: 720, margin: "0 auto", padding: 20, background: "#fff", color: "#111" }}>
      {blocks}
    </article>
  );
}
