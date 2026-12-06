import { redirect } from "next/navigation";

/** Man Cai dat cu (/settings) da gop vao man Cai dat gia tri hien hanh o /regime. */
export default function LegacySettingsPage() {
  redirect("/regime");
}
