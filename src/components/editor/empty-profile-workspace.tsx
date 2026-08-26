"use client";

import Link from "next/link";
import { CreditCard, FileText, Home, IdCard, LogOut, Search, SquarePen, UserRound } from "lucide-react";
import { signOut } from "@/app/(auth)/actions";
import type { AccountIdentity, ProfileSummary, Vault } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { PANEL_HEADER } from "./editor-ui";
import { NewResumeDialog } from "./new-resume-dialog";
import { ProfileModal } from "./profile-modal";
import { ProfileMenu } from "./target-panel";

const SIDEBAR_ITEM =
  "flex h-8 w-full items-center gap-2 rounded-[7px] px-2.5 text-left text-[11px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand/45";
const SIDEBAR_ITEM_IDLE = "text-n25 hover:bg-n95";

/**
 * The editor shell for a profile that does not have a resume yet. Keeping the
 * regular navigation in place means creating the first resume feels identical
 * to creating every later one; only the canvas content is empty.
 */
export function EmptyProfileWorkspace({
  account,
  profiles,
  vault,
}: {
  account: AccountIdentity;
  profiles: ProfileSummary[];
  vault: Vault;
}) {
  return (
    <div className="flex h-dvh min-h-0 overflow-hidden bg-n100 text-content">
      <aside className="flex h-full w-[220px] shrink-0 flex-col border-r border-n92 bg-n100" aria-label="Resumes">
        <div className={cn(PANEL_HEADER, "px-2.5")}>
          <ProfileMenu account={account} profiles={profiles} activeProfile={vault.profile} />
        </div>

        <div className="flex min-h-0 flex-1 flex-col px-2.5 pb-3 pt-3">
          <nav className="shrink-0 space-y-0.5" aria-label="Workspace">
            <Link href={`/compose?profile=${vault.profile.id}`} aria-current="page" className={cn(SIDEBAR_ITEM, "bg-sel text-content")}>
              <Home className="size-3.5 text-n35" aria-hidden="true" />
              <span>Home</span>
            </Link>
            <NewResumeDialog
              profileId={vault.profile.id}
              defaultOpen
              trigger={
                <button type="button" className={cn(SIDEBAR_ITEM, SIDEBAR_ITEM_IDLE)}>
                  <SquarePen className="size-3.5 text-n35" aria-hidden="true" />
                  <span>New resume</span>
                </button>
              }
            />
            <ProfileModal
              vault={vault}
              trigger={
                <button type="button" className={cn(SIDEBAR_ITEM, SIDEBAR_ITEM_IDLE)}>
                  <IdCard className="size-3.5 text-n35" aria-hidden="true" />
                  <span>Profile</span>
                </button>
              }
            />
            <button type="button" disabled className={cn(SIDEBAR_ITEM, "cursor-not-allowed text-n80")}>
              <Search className="size-3.5" aria-hidden="true" />
              <span>Search</span>
            </button>
          </nav>

          <section className="mt-4 min-h-0 flex-1" aria-labelledby="empty-resume-list">
            <h2 id="empty-resume-list" className="px-2.5 text-[12px] font-medium">Resumes</h2>
            <p className="mt-2 px-2.5 text-[10.5px] leading-relaxed text-n35">No resumes in this profile yet.</p>
          </section>

          <nav className="-mx-2.5 mt-2 shrink-0 space-y-0.5 border-t border-n92 px-2.5 pt-2" aria-label="Account">
            <Link href="/account" className={cn(SIDEBAR_ITEM, SIDEBAR_ITEM_IDLE)}>
              <UserRound className="size-3.5 text-n35" aria-hidden="true" />
              <span>Account</span>
            </Link>
            <Link href="/billing" className={cn(SIDEBAR_ITEM, SIDEBAR_ITEM_IDLE)}>
              <CreditCard className="size-3.5 text-n35" aria-hidden="true" />
              <span>Billing</span>
            </Link>
            <form action={signOut}>
              <button type="submit" className={cn(SIDEBAR_ITEM, SIDEBAR_ITEM_IDLE)}>
                <LogOut className="size-3.5 text-n35" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </form>
            <ThemeToggle />
          </nav>
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col bg-n95/70">
        <header className={cn(PANEL_HEADER, "gap-1 px-3 text-[11px] text-n35")}>
          <Home className="size-3.5" aria-hidden="true" />
          <span>Home</span>
          <span aria-hidden="true" className="text-n80">/</span>
          <span className="font-medium text-content">New resume</span>
        </header>
        <div className="grid min-h-0 flex-1 place-items-center p-8">
          <div className="max-w-[320px] text-center">
            <span className="mx-auto grid size-10 place-items-center rounded-[10px] border border-n92 bg-n100 text-n35 shadow-[0_1px_2px_rgb(13_17_27/0.04)]">
              <FileText className="size-4" aria-hidden="true" />
            </span>
            <h1 className="mt-3 text-[14px] font-semibold text-content">No resumes yet</h1>
            <p className="mt-1 text-[11px] leading-relaxed text-n35">Choose New resume in the sidebar to pick a template and add your target.</p>
          </div>
        </div>
      </main>
    </div>
  );
}
