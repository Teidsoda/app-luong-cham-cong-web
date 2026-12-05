import { formatVnd } from "@/lib/labels";
import { buildSlipLines, type SlipDetailData } from "./slip-model";

export type { SlipDetailData } from "./slip-model";

const rowStyle: React.CSSProperties = { display: "flex", justifyContent: "space-between", gap: 12, padding: "3px 0", borderTop: "1px solid var(--color-border)" };
const basisStyle: React.CSSProperties = { color: "var(--color-muted)", fontSize: 12.5 };

/**
 * Ban phieu luong tren man hinh + ban in/PDF — ve tu MO HINH HIEN THI DUY NHAT
 * (slip-model.ts, dung chung voi anh PNG). Thong bao so lieu — KHONG dong ky nhan.
 */
export default function SlipDocument({ detail, month }: { detail: SlipDetailData; month: string }) {
  const lines = buildSlipLines(detail, month);
  return (
    <article className="slip-doc" style={{ fontFamily: "inherit", maxWidth: 720, margin: "0 auto", padding: 20, background: "#fff", color: "#111" }}>
      {lines.map((line, i) => {
        switch (line.kind) {
          case "org":
            return <p key={i} style={{ textAlign: "center", fontWeight: 600, margin: "0 0 2px" }}>{line.text}</p>;
          case "title":
            return <h2 key={i} style={{ textAlign: "center", margin: "4px 0" }}>{line.text}</h2>;
          case "text":
            return <p key={i} style={{ margin: "2px 0" }}>{line.text}</p>;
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
              <div key={i} style={{ ...rowStyle, fontWeight: 700, fontSize: line.label === "THỰC LÃNH" ? 17 : undefined }}>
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
      })}
    </article>
  );
}
