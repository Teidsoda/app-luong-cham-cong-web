import { auth } from "@/lib/auth";
import SettingsClient from "@/features/regime/ui";

/** Man Cai dat (Thay doi so 3): duong dan giu /regime cho lien ket cu khong gay,
 * noi dung la man Cai dat gia tri hien hanh. */
export default async function SettingsPage() {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;
  return <SettingsClient isAdmin={role === "admin"} />;
}
