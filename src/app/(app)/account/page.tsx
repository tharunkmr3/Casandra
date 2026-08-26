import { AppHeader } from "@/components/app-header";
import { getVault } from "@/lib/vault";

export const metadata = { title: "Account" };

export default async function AccountPage() {
  const result = await getVault();
  return <><AppHeader /><main className="mx-auto max-w-[680px] px-5 py-10">
    <h1 className="text-[28px]">Account</h1>
    <section className="mt-6 rounded-card border border-line bg-paper p-5 shadow-card">
      <p className="text-[12px] text-muted">Signed in as</p>
      <p className="mt-1 text-[14px] font-medium text-ink">{result?.account.name}</p>
      <p className="text-[12px] text-muted">{result?.account.email}</p>
      <div className="mt-5 border-t border-line pt-4">
        <p className="text-[12px] font-medium text-ink">Profiles</p>
        <p className="mt-1 text-[12px] text-muted">{result?.profiles.length ?? 0} profile{result?.profiles.length === 1 ? "" : "s"} in this account.</p>
      </div>
    </section>
  </main></>;
}
