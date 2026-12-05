import { auth } from "@/lib/auth";
import AttendanceClient from "@/features/attendance/ui";

export default async function AttendancePage() {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;
  const viewOnly = (session?.user as { viewOnly?: boolean } | undefined)?.viewOnly ?? false;
  return <AttendanceClient isAdmin={role === "admin"} viewOnly={viewOnly} />;
}
