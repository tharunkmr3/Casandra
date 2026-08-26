import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Mark } from "@/components/mark";

export const metadata = { title: "Sign in" };

async function signIn(formData: FormData) {
  "use server";
  const supabase = await createClient();
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const requested = String(formData.get("next") ?? "/compose");
  const next = requested === "/compose" || requested.startsWith("/compose/")
    ? requested
    : "/compose";

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect(`/sign-in?error=${encodeURIComponent(error.message)}`);
  redirect(next);
}

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect("/compose");

  const params = await searchParams;
  const error = typeof params.error === "string" ? params.error : null;
  const requested = typeof params.next === "string" ? params.next : "/compose";
  const next = requested === "/compose" || requested.startsWith("/compose/")
    ? requested
    : "/compose";

  return (
    <main className="marketing-site flex min-h-dvh flex-col items-center justify-center px-6 py-16">
      <Link href="/" className="mb-8">
        <Mark />
      </Link>

      <div className="w-full max-w-[380px] rounded-card border border-line bg-paper p-7 shadow-card">
        <h1 className="text-[22px]">Sign in to Northstar</h1>
        <p className="mt-1.5 text-[13px] leading-relaxed text-muted">
          Your Career Vault is waiting.
        </p>

        <form action={signIn} className="mt-6 space-y-3.5">
          <input type="hidden" name="next" value={next} />

          <Field label="Email">
            <Input
              name="email"
              type="email"
              required
              autoComplete="email"
              defaultValue="demo@folio.app"
              placeholder="you@work.com"
            />
          </Field>

          <Field label="Password">
            <Input
              name="password"
              type="password"
              required
              autoComplete="current-password"
              defaultValue="folio123"
            />
          </Field>

          {error ? (
            <p className="rounded-well bg-[#fdf3f2] px-3 py-2 text-[12.5px] text-[#b42318]">
              {error}
            </p>
          ) : null}

          <Button type="submit" size="lg" className="w-full">
            Sign in
          </Button>
        </form>

        <p className="mt-5 border-t border-line pt-4 text-[12px] leading-relaxed text-faint">
          Demo account is pre-filled — a seeded vault with eight achievements,
          three roles and real metrics.
        </p>
      </div>
    </main>
  );
}
