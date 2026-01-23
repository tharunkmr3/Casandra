"use client";

import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkCircle02Icon, Loading03Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

const inputClassName = "h-9 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 w-full text-foreground";
const labelClassName = "text-xs text-muted-foreground mb-1.5 block";

export function PasswordTab() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordChanged, setPasswordChanged] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const handleChangePassword = async () => {
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError("Password must be at least 8 characters");
      return;
    }

    setIsChangingPassword(true);
    setPasswordError(null);
    setPasswordChanged(false);

    try {
      const response = await api.changePassword(currentPassword, newPassword);
      if (response.success) {
        setPasswordChanged(true);
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setTimeout(() => setPasswordChanged(false), 3000);
      } else {
        setPasswordError(response.message || "Failed to change password");
      }
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Failed to change password");
    } finally {
      setIsChangingPassword(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="mb-6">
        <h3 className="text-sm font-medium mb-1">Password</h3>
        <p className="text-xs text-muted-foreground">
          Update your password to keep your account secure.
        </p>
      </div>

      <div>
        <label className={labelClassName}>Current password</label>
        <Input
          type="password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          placeholder="Enter current password"
          className={inputClassName}
        />
      </div>

      <div>
        <label className={labelClassName}>New password</label>
        <Input
          type="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="Enter new password"
          className={inputClassName}
        />
      </div>

      <div>
        <label className={labelClassName}>Confirm new password</label>
        <Input
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Confirm new password"
          className={inputClassName}
        />
      </div>

      {passwordError && (
        <p className="text-xs text-destructive">{passwordError}</p>
      )}

      <Button
        onClick={handleChangePassword}
        disabled={isChangingPassword || !currentPassword || !newPassword || !confirmPassword}
        size="sm"
        className="h-8"
      >
        {isChangingPassword ? (
          <>
            <HugeiconsIcon icon={Loading03Icon} size={14} className="mr-1.5 animate-spin" />
            Changing...
          </>
        ) : passwordChanged ? (
          <>
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} className="mr-1.5" />
            Changed
          </>
        ) : (
          "Change Password"
        )}
      </Button>
    </div>
  );
}
