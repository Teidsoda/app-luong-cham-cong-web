import { auth } from "@/lib/auth";
import AllowancesClient from "@/features/allowances/ui";

export default async function Page() {
  const session = await auth();
  const viewOnly = (session?.user as { viewOnly?: boolean } | undefined)?.viewOnly ?? false;
  return <AllowancesClient viewOnly={viewOnly} />;
}
