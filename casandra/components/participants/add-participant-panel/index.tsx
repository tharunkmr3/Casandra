"use client";

import { useEffect, useRef, useCallback, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { api, type Participant, type ParticipantGroup, type ParticipantCustomColumn } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useEmailCheck, useAddParticipantForm } from "./hooks";
import { EmailStatusBadge, CustomFieldInput, GroupSelect } from "./components";

interface AddParticipantPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  groups: ParticipantGroup[];
  participant?: Participant | null;
  existingParticipants?: Participant[];
  initialEmail?: string;
}

export function AddParticipantPanel({
  isOpen,
  onClose,
  onSuccess,
  groups,
  participant,
  existingParticipants = [],
  initialEmail,
}: AddParticipantPanelProps) {
  const [customColumns, setCustomColumns] = useState<ParticipantCustomColumn[]>([]);
  const panelRef = useRef<HTMLDivElement>(null);

  // Fetch custom columns
  const fetchCustomColumns = useCallback(async () => {
    try {
      const response = await api.getParticipantCustomColumns();
      if (response.success && response.data) {
        setCustomColumns(response.data.filter((c) => c.is_visible));
      }
    } catch {
      // Handle error
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchCustomColumns();
    }
  }, [isOpen, fetchCustomColumns]);

  // Form hook
  const {
    formData,
    errors,
    isSubmitting,
    isEditing,
    updateField,
    updateCustomField,
    handleSubmit,
  } = useAddParticipantForm({
    isOpen,
    participant,
    customColumns,
    onSuccess,
    initialEmail,
  });

  // Email check hook
  const { emailCheckResult, isCheckingEmail, debouncedCheckEmail, resetEmailCheck } = useEmailCheck({
    existingParticipants,
    isEditing,
    currentParticipantId: participant?.id,
  });

  // Trigger email check when email changes
  useEffect(() => {
    debouncedCheckEmail(formData.email);
  }, [formData.email, debouncedCheckEmail]);

  // Reset email check when panel opens
  useEffect(() => {
    if (isOpen) {
      resetEmailCheck();
    }
  }, [isOpen, resetEmailCheck]);

  // Click outside to close
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (panelRef.current && panelRef.current.contains(event.target as Node)) {
        return;
      }
      const target = event.target as HTMLElement;
      if (target.closest('[role="listbox"]') || target.closest('[data-radix-popper-content-wrapper]')) {
        return;
      }
      onClose();
    };

    const timeoutId = setTimeout(() => {
      document.addEventListener("mousedown", handleClickOutside);
    }, 100);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onClose]);

  const inputClassName =
    "h-8 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 text-foreground";
  const selectTriggerClassName =
    "h-8 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5";
  const labelClassName = "text-xs text-muted-foreground whitespace-nowrap";
  const fieldRowClassName = "grid grid-cols-[100px_1fr] gap-3 items-center";

  return (
    <div
      ref={panelRef}
      className={cn(
        "shrink-0 border-l border-border bg-background overflow-hidden text-[13px] relative transition-[width,opacity] duration-300 ease-out flex flex-col",
        isOpen ? "opacity-100 w-[400px]" : "opacity-0 w-0 pointer-events-none border-l-0"
      )}
    >
      {/* Panel Header */}
      <div className="shrink-0 h-12 px-5 border-b-[0.5px] border-border bg-background flex items-center justify-between">
        <h2 className="text-sm font-semibold">
          {isEditing ? "Edit Participant" : "Add Participant"}
        </h2>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 w-7 p-0 cursor-pointer"
          onClick={onClose}
        >
          <HugeiconsIcon icon={Cancel01Icon} size={14} />
        </Button>
      </div>

      {/* Panel Content */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* Basic Information */}
        <section>
          <h3 className="text-xs font-medium mb-4 text-muted-foreground uppercase tracking-wider">
            Basic Information
          </h3>
          <div className="space-y-3">
            {/* Email */}
            <div className={fieldRowClassName}>
              <Label className={labelClassName}>
                Email <span className="text-destructive">*</span>
              </Label>
              <div className="space-y-1.5">
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  placeholder="participant@example.com"
                  className={cn(inputClassName, errors.email && "border-destructive")}
                />
                {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
                {formData.email && !errors.email && (
                  <EmailStatusBadge
                    isCheckingEmail={isCheckingEmail}
                    emailCheckResult={emailCheckResult}
                  />
                )}
              </div>
            </div>

            {/* First Name */}
            <div className={fieldRowClassName}>
              <Label className={labelClassName}>First Name</Label>
              <Input
                type="text"
                value={formData.first_name}
                onChange={(e) => updateField("first_name", e.target.value)}
                placeholder="John"
                className={inputClassName}
              />
            </div>

            {/* Last Name */}
            <div className={fieldRowClassName}>
              <Label className={labelClassName}>Last Name</Label>
              <Input
                type="text"
                value={formData.last_name}
                onChange={(e) => updateField("last_name", e.target.value)}
                placeholder="Doe"
                className={inputClassName}
              />
            </div>

            {/* Phone */}
            <div className={fieldRowClassName}>
              <Label className={labelClassName}>Phone</Label>
              <Input
                type="tel"
                value={formData.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                placeholder="+1 (555) 000-0000"
                className={inputClassName}
              />
            </div>
          </div>
        </section>

        {/* Custom Fields Section */}
        {customColumns.length > 0 && (
          <>
            <Separator />
            <section>
              <h3 className="text-xs font-medium mb-4 text-muted-foreground uppercase tracking-wider">
                Additional Information
              </h3>
              <div className="space-y-3">
                {customColumns.map((column) => (
                  <div key={column.id} className={fieldRowClassName}>
                    <Label className={labelClassName}>
                      {column.name}
                      {column.is_required && <span className="text-destructive"> *</span>}
                    </Label>
                    <CustomFieldInput
                      column={column}
                      value={formData.custom_fields[column.key] || ""}
                      onChange={(value) => updateCustomField(column.key, value)}
                      inputClassName={inputClassName}
                      selectTriggerClassName={selectTriggerClassName}
                    />
                  </div>
                ))}
              </div>
              {errors.custom_fields && (
                <p className="text-xs text-destructive mt-2">{errors.custom_fields}</p>
              )}
            </section>
          </>
        )}

        <Separator />

        {/* Group */}
        <section>
          <h3 className="text-xs font-medium mb-4 text-muted-foreground uppercase tracking-wider">
            Group
          </h3>
          <GroupSelect
            groups={groups}
            selectedGroupIds={formData.group_ids}
            onChange={(ids) => updateField("group_ids", ids)}
          />
        </section>

        <Separator />

        {/* Reward Eligibility */}
        <section>
          <h3 className="text-xs font-medium mb-4 text-muted-foreground uppercase tracking-wider">
            Reward Eligibility
          </h3>
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label className="text-sm">Enable rewards</Label>
              <p className="text-xs text-muted-foreground">
                Allow this participant to receive rewards after completing studies
              </p>
            </div>
            <Switch
              checked={formData.reward_enabled}
              onCheckedChange={(checked) => updateField("reward_enabled", checked)}
              className="cursor-pointer"
            />
          </div>
        </section>
      </div>

      {/* Panel Footer */}
      <div className="shrink-0 p-4 border-t-[0.5px] border-border bg-background flex items-center justify-end gap-3">
        <Button variant="outline" onClick={onClose} className="cursor-pointer">
          Cancel
        </Button>
        <Button onClick={handleSubmit} disabled={isSubmitting} className="cursor-pointer">
          {isSubmitting ? "Saving..." : isEditing ? "Save Changes" : "Add Participant"}
        </Button>
      </div>
    </div>
  );
}
