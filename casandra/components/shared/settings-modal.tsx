"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  UserIcon,
  LockPasswordIcon,
  BankIcon,
  Settings01Icon,
  Mail01Icon,
} from "@hugeicons/core-free-icons";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { cn } from "@/lib/utils";
import { GeneralTab, PasswordTab, BankTab, PreferencesTab, EmailTemplateTab } from "./settings-tabs";

interface SettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type SettingsTab = "general" | "preferences" | "email-template" | "password" | "bank";

interface SidebarItem {
  id: SettingsTab;
  label: string;
  icon: typeof UserIcon;
  section: "profile" | "account";
}

const sidebarItems: SidebarItem[] = [
  { id: "general", label: "General", icon: UserIcon, section: "profile" },
  { id: "preferences", label: "Preferences", icon: Settings01Icon, section: "profile" },
  { id: "email-template", label: "Email Template", icon: Mail01Icon, section: "profile" },
  { id: "password", label: "Password", icon: LockPasswordIcon, section: "account" },
  { id: "bank", label: "Bank Account", icon: BankIcon, section: "account" },
];

export function SettingsModal({ open, onOpenChange }: SettingsModalProps) {
  const { user, refreshUser } = useAuth();
  const [activeTab, setActiveTab] = useState<SettingsTab>("general");

  const profileItems = sidebarItems.filter(item => item.section === "profile");
  const accountItems = sidebarItems.filter(item => item.section === "account");

  const renderSidebarSection = (title: string, items: SidebarItem[]) => (
    <div className="mb-4">
      <span className="text-xs text-muted-foreground px-2 mb-2 block">{title}</span>
      <div className="space-y-0.5">
        {items.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={cn(
              "w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs transition-colors cursor-pointer",
              activeTab === item.id
                ? "bg-foreground/10 text-foreground font-medium"
                : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
            )}
          >
            <HugeiconsIcon icon={item.icon} size={14} strokeWidth={2} />
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-[850px] sm:w-[850px] p-0 gap-0 overflow-hidden"
        showCloseButton={false}
      >
        <VisuallyHidden>
          <DialogTitle>Settings</DialogTitle>
        </VisuallyHidden>
        <div className="flex h-[700px] w-full">
          {/* Sidebar */}
          <div className="w-[200px] shrink-0 border-r border-border bg-muted/30 dark:bg-muted/10 p-4 flex flex-col">
            {renderSidebarSection("Profile", profileItems)}
            {renderSidebarSection("Account", accountItems)}
          </div>

          {/* Content Area */}
          <div className="w-[650px] flex flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto overflow-x-hidden p-6">
              {activeTab === "general" && <GeneralTab user={user} refreshUser={refreshUser} />}
              {activeTab === "preferences" && <PreferencesTab user={user} refreshUser={refreshUser} />}
              {activeTab === "email-template" && <EmailTemplateTab isOpen={open} />}
              {activeTab === "password" && <PasswordTab />}
              {activeTab === "bank" && <BankTab isOpen={open} />}
            </div>

            {/* Footer */}
            <div className="border-t border-border p-4 flex justify-end">
              <Button onClick={() => onOpenChange(false)} size="sm" className="h-8">
                Done
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
