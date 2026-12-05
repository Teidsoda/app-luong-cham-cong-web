"use client";
import { useRouter } from "next/navigation";
import { formatVnd } from "@/lib/labels";

export interface ChartPoint { month: string; totalCost: number }

/** Bieu do duong tong chi phi nhan su 12 thang gan nhat (chi ky da chot). An 1 diem -> bang luong ky do. */
export default function CostChart({ points }: { points: ChartPoint[] }) {
  const router = useRouter();
  if (points.length === 0) return <p style={{ color: "var(--color-muted)" }}>Chưa có kỳ nào chốt để vẽ biểu đồ.</p>;
  const W = 760, H = 220, PAD = 34;
  const max = Math.max(...points.map((p) => p.totalCost)) * 1.1 || 1;
  const stepX = points.length > 1 ? (W - PAD * 2) / (points.length - 1) : 0;
  const xy = points.map((p, i) => ({
    ...p,
    x: PAD + i * stepX,
    y: H - PAD - (p.totalCost / max) * (H - PAD * 2),
  }));
  const path = xy.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", maxWidth: 820, background: "var(--color-surface)", border: "1px solid var(--color-border)", borderRadius: 8 }}>
        <path d={path} fill="none" stroke="var(--color-primary)" strokeWidth={2} />
        {xy.map((p) => (
          <g key={p.month} style={{ cursor: "pointer" }} onClick={() => router.push(`/payslips?month=${p.month}`)}>
            <circle cx={p.x} cy={p.y} r={5} fill="var(--color-accent)">
              <title>{`${p.month}: ${formatVnd(p.totalCost)} — mở bảng lương kỳ này`}</title>
            </circle>
            <text x={p.x} y={H - 10} textAnchor="middle" fontSize={11} fill="var(--color-muted)">{p.month.slice(5)}/{p.month.slice(2, 4)}</text>
            <text x={p.x} y={p.y - 10} textAnchor="middle" fontSize={11} fill="var(--color-text)">{formatVnd(p.totalCost)}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}
