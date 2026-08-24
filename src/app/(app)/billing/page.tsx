import { AppHeader } from "@/components/app-header";

export const metadata = { title: "Billing" };

export default function BillingPage() {
  return <><AppHeader /><main className="mx-auto max-w-[680px] px-5 py-10">
    <h1 className="text-[28px]">Billing</h1>
    <section className="mt-6 rounded-card border border-line bg-paper p-5 shadow-card">
      <p className="text-[14px] font-medium text-ink">Billing is not configured</p>
      <p className="mt-1 text-[12px] leading-relaxed text-muted">There are no payment actions or subscription claims in this preview. This page is reserved for future billing settings.</p>
    </section>
  </main></>;
}
