import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import UsersClient from "@/features/admin/users-ui";

export default async function AdminUsersPage() {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;
  if (role !== "admin") redirect("/?forbidden=users");
  return <UsersClient />;
}
