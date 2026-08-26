import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Auth gate only. The editor is a full-bleed three-pane surface with its own
 * chrome, so the nav lives in <AppHeader /> and is rendered by the pages that
 * actually want it.
 */
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/sign-in");

  return <>{children}</>;
}
