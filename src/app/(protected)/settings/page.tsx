import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import SettingsClient from "@/features/settings/settings-ui";

export default async function SettingsPage() {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;
  if (role !== "admin") redirect("/?forbidden=settings");
  return <SettingsClient />;
}
