"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api, type User, type UserSettings } from "@/lib/api";
import { CURRENCIES } from "@/lib/currencies";
import { toast } from "sonner";

interface PreferencesTabProps {
  user: User | null;
  refreshUser: () => Promise<void>;
}

export function PreferencesTab({ user, refreshUser }: PreferencesTabProps) {
  const participationAutoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialParticipationMount = useRef(true);

  const [participationEnabled, setParticipationEnabled] = useState(true);
  const [autoShareInfo, setAutoShareInfo] = useState(false);
  const [showOptOutConfirm, setShowOptOutConfirm] = useState(false);

  // User settings state for default currency
  const [userSettings, setUserSettings] = useState<UserSettings | null>(null);
  const [defaultCurrency, setDefaultCurrency] = useState("USD");
  const settingsAutoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const settingsInitialMount = useRef(true);

  // Load user data
  useEffect(() => {
    if (user?.participation_enabled !== undefined) setParticipationEnabled(user.participation_enabled ?? true);
    if (user?.auto_share_info !== undefined) setAutoShareInfo(user.auto_share_info ?? false);
  }, [user?.participation_enabled, user?.auto_share_info]);

  // Load user settings
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await api.getUserSettings();
        if (res.success && res.data) {
          setUserSettings(res.data);
          setDefaultCurrency(res.data.default_reward_currency || "USD");
        }
      } catch {
        // Handle error silently
      }
    };
    fetchSettings();
  }, []);

  // Auto-save default currency
  const autoSaveSettings = useCallback(async () => {
    try {
      await api.updateUserSettings({
        ...userSettings,
        default_reward_currency: defaultCurrency,
      });
      toast.success("Default currency updated");
    } catch {
      toast.error("Failed to update default currency");
    }
  }, [defaultCurrency, userSettings]);

  useEffect(() => {
    if (settingsInitialMount.current) {
      settingsInitialMount.current = false;
      return;
    }

    if (settingsAutoSaveTimeoutRef.current) {
      clearTimeout(settingsAutoSaveTimeoutRef.current);
    }

    settingsAutoSaveTimeoutRef.current = setTimeout(() => {
      autoSaveSettings();
    }, 500);

    return () => {
      if (settingsAutoSaveTimeoutRef.current) {
        clearTimeout(settingsAutoSaveTimeoutRef.current);
      }
    };
  }, [defaultCurrency, autoSaveSettings]);

  // Auto-save participation settings
  const autoSaveParticipationSettings = useCallback(async () => {
    try {
      await api.updateProfile({
        participation_enabled: participationEnabled,
        auto_share_info: autoShareInfo,
      });
      await refreshUser();
    } catch {
      // Silent fail for auto-save
    }
  }, [participationEnabled, autoShareInfo, refreshUser]);

  // Debounced auto-save for participation settings
  useEffect(() => {
    if (isInitialParticipationMount.current) {
      isInitialParticipationMount.current = false;
      return;
    }

    if (participationAutoSaveTimeoutRef.current) {
      clearTimeout(participationAutoSaveTimeoutRef.current);
    }

    participationAutoSaveTimeoutRef.current = setTimeout(() => {
      autoSaveParticipationSettings();
    }, 500);

    return () => {
      if (participationAutoSaveTimeoutRef.current) {
        clearTimeout(participationAutoSaveTimeoutRef.current);
      }
    };
  }, [participationEnabled, autoShareInfo, autoSaveParticipationSettings]);

  // Handle participation toggle - show confirmation when disabling
  const handleParticipationToggle = (enabled: boolean) => {
    if (!enabled) {
      setShowOptOutConfirm(true);
    } else {
      setParticipationEnabled(true);
    }
  };

  // Confirm opt-out
  const handleConfirmOptOut = () => {
    setParticipationEnabled(false);
    setShowOptOutConfirm(false);
  };

  return (
    <>
      <div className="space-y-6">
        <div>
          <h3 className="text-sm font-medium mb-1">Preferences</h3>
          <p className="text-xs text-muted-foreground">
            Customize your experience and control how you use Casandra.
          </p>
        </div>

        {/* Default Currency Section */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <span className="text-sm font-medium">Default Reward Currency</span>
            <p className="text-xs text-muted-foreground leading-relaxed mt-1">
              This will be used as the default currency when creating new studies.
            </p>
          </div>
          <Select value={defaultCurrency} onValueChange={setDefaultCurrency}>
            <SelectTrigger className="h-8 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 w-[140px] shrink-0">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-[300px]">
              {CURRENCIES.map((currency) => (
                <SelectItem key={currency.code} value={currency.code}>
                  {currency.code} - {currency.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="border-t border-border pt-5">
          <div className="mb-4">
            <span className="text-sm font-medium">Participation Settings</span>
            <p className="text-xs text-muted-foreground mt-1">
              Control how you participate in research studies on Casandra.
            </p>
          </div>

          <div className="divide-y divide-border">
            {/* Be a participant toggle */}
            <div className="flex items-start justify-between gap-4 py-4 first:pt-0">
              <div className="flex-1">
                <span className="text-sm font-medium">Be a Participant</span>
                <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                  Receive invitations to participate in relevant tests and earn gift cards and cash rewards.
                  If disabled, you won&apos;t see the My Studies and Rewards sections, and researchers won&apos;t be able to invite you.
                </p>
              </div>
              <Switch
                checked={participationEnabled}
                onCheckedChange={handleParticipationToggle}
                className="shrink-0 mt-0.5"
              />
            </div>

            {/* Auto share info toggle - only visible when participation is enabled */}
            {participationEnabled && (
              <div className="flex items-start justify-between gap-4 py-4">
                <div className="flex-1">
                  <span className="text-sm font-medium">Automatically Share Personal Info</span>
                  <p className="text-xs text-muted-foreground leading-relaxed mt-1">
                    Automatically share your personal information (name, email, location) with researchers after you complete their tests.
                    If disabled, you&apos;ll be prompted to enter this data when a researcher requires it.
                  </p>
                </div>
                <Switch
                  checked={autoShareInfo}
                  onCheckedChange={setAutoShareInfo}
                  className="shrink-0 mt-0.5"
                />
              </div>
            )}
          </div>
        </div>

        {!participationEnabled && (
          <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/20">
            <p className="text-xs text-amber-600 dark:text-amber-400">
              With participation disabled, you can still create and manage your own studies as a researcher,
              but you won&apos;t be able to participate in others&apos; studies or receive rewards.
            </p>
          </div>
        )}
      </div>

      {/* Opt-Out Confirmation Dialog */}
      <AlertDialog open={showOptOutConfirm} onOpenChange={setShowOptOutConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Disable Participation?</AlertDialogTitle>
            <AlertDialogDescription className="space-y-2">
              <span className="block">
                This will opt you out of all researcher invitations. Your participation status with all researchers will be marked as &quot;opted out&quot;.
              </span>
              <span className="block font-medium text-foreground/80">
                Researchers will no longer be able to send you study invitations or access your participation data.
              </span>
              <span className="block">
                You can re-enable participation at any time, but researchers will need to send you new invitations.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="cursor-pointer">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmOptOut}
              className="cursor-pointer bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Disable Participation
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
