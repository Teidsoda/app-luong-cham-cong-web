import { auth } from "@/lib/auth";
import PayrollClient from "@/features/payroll/ui";

export default async function PayrollPage() {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;
  const viewOnly = (session?.user as { viewOnly?: boolean } | undefined)?.viewOnly ?? false;
  return <PayrollClient isAdmin={role === "admin"} viewOnly={viewOnly} />;
}
