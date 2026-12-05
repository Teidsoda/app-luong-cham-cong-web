import { auth } from "@/lib/auth";
import PayslipsClient from "@/features/payslips/ui";

export default async function Page() {
  const session = await auth();
  const viewOnly = (session?.user as { viewOnly?: boolean } | undefined)?.viewOnly ?? false;
  return <PayslipsClient viewOnly={viewOnly} />;
}
