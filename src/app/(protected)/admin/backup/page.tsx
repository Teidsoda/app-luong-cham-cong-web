import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import BackupClient from "@/features/admin/backup-ui";

export default async function AdminBackupPage() {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;
  if (role !== "admin") redirect("/?forbidden=backup");
  return <BackupClient />;
}
