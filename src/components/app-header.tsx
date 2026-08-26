import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Mark } from "@/components/mark";
import { Button } from "@/components/ui/button";

async function signOut() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function AppHeader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: preference } = user
    ? await supabase.from("account_preferences").select("active_profile_id").eq("account_id", user.id).maybeSingle()
    : { data: null };
  const { data: profile } = preference?.active_profile_id
    ? await supabase.from("profiles").select("handle").eq("id", preference.active_profile_id).maybeSingle()
    : { data: null };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 w-full max-w-[1180px] items-center gap-1 px-5">
        <Link href="/compose" className="mr-4" aria-label="Open editor">
          <Mark />
        </Link>

        <Link href="/compose" className="text-[12.5px] font-medium text-ink">Editor</Link>

        <div className="ml-auto flex items-center gap-3">
          <span className="hidden text-[12.5px] text-faint sm:block">
            nsthq.com/r/{profile?.handle}
          </span>
          <form action={signOut}>
            <Button variant="ghost" size="sm" type="submit">
              Sign out
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
