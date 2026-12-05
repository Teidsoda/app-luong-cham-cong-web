import { auth } from "@/lib/auth";
import { ensureDbReady, getDb } from "@/lib/db";
import { getOrgName } from "@/server/services/settings";
import { getClosedSlips, viewSlipDetail, type SlipDetail } from "@/server/services/payslip";
import SlipDocument from "@/features/payslips/slip-document";
import PrintButton from "@/features/payslips/print-button";

export default async function PayslipPrintPage({
  searchParams,
}: { searchParams: Promise<{ month?: string; ids?: string }> }) {
  const { month, ids } = await searchParams;
  const session = await auth();
  const actor = {
    username: (session?.user as { username?: string })?.username ?? "unknown",
    role: (session?.user as { role?: string })?.role ?? "accountant",
  };
  await ensureDbReady();
  const db = await getDb();
  const m = month ?? "";
  const all = await getClosedSlips(db, m);
  const wanted = ids ? new Set(ids.split(",")) : null;
  const chosen = all.filter((s) => !wanted || wanted.has(s.employeeId));
  const orgName = await getOrgName(db);
  const details: SlipDetail[] = [];
  for (const s of chosen) {
    details.push(await viewSlipDetail(db, actor, { month: m, employeeId: s.employeeId, orgName }));
  }
  return (
    <div>
      <style>{`
        @media print {
          body * { visibility: hidden; }
          .print-area, .print-area * { visibility: visible; }
          .print-area { position: absolute; inset: 0; }
          .slip-doc { page-break-after: always; }
          .no-print { display: none !important; }
        }
      `}</style>
      <div className="no-print" style={{ marginBottom: 12 }}>
        <h1>Bản in phiếu lương {m} ({details.length} phiếu)</h1>
        <p style={{ color: "var(--color-muted)" }}>
          Bấm «In / Lưu PDF» rồi chọn máy in hoặc «Lưu thành PDF». Mỗi phiếu nằm trên một trang A4 riêng.
          Phiếu là bản thông báo số liệu — không có dòng ký nhận.
        </p>
        <PrintButton />
      </div>
      <div className="print-area">
        {details.map((d) => <SlipDocument key={d.employeeId} detail={d} month={m} />)}
      </div>
    </div>
  );
}
