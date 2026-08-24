import { redirect } from "next/navigation";

/** The former Vault surface is intentionally retired in favour of the editor. */
export default function VaultRedirect() {
  redirect("/compose");
}
