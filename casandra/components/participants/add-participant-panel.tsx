"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import ReactSelect, { ActionMeta, SelectInstance } from "react-select";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, CheckmarkCircle02Icon, UserIcon, Mail01Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";
import { api, type Participant, type ParticipantGroup, type ParticipantCustomColumn } from "@/lib/api";
import { cn } from "@/lib/utils";
import { statusConfig } from "./types";

interface AddParticipantPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  groups: ParticipantGroup[];
  participant?: Participant | null;
  existingParticipants?: Participant[];
}

interface FormData {
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  group_ids: string[];
  custom_fields: Record<string, string>;
}

interface EmailCheckResult {
  exists: boolean;
  status?: "pending_invitation" | "linked" | "unlinked" | "opted_out";
  in_casandra?: boolean;
  participant_id?: string;
}

interface GroupOption {
  value: string;
  label: string;
  color: string;
}

export function AddParticipantPanel({
  isOpen,
  onClose,
  onSuccess,
  groups,
  participant,
  existingParticipants = [],
}: AddParticipantPanelProps) {
  const [formData, setFormData] = useState<FormData>({
    email: "",
    first_name: "",
    last_name: "",
    phone: "",
    group_ids: [],
    custom_fields: {},
  });
  const [customColumns, setCustomColumns] = useState<ParticipantCustomColumn[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [emailCheckResult, setEmailCheckResult] = useState<EmailCheckResult | null>(null);
  const [isCheckingEmail, setIsCheckingEmail] = useState(false);
  const emailCheckTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const groupSelectRef = useRef<SelectInstance<GroupOption, true>>(null);
  const [groupMenuIsOpen, setGroupMenuIsOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const isEditing = !!participant;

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

  // Click outside to close
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      // Don't close if clicking inside the panel
      if (panelRef.current && panelRef.current.contains(event.target as Node)) {
        return;
      }
      // Don't close if clicking on a select dropdown (they render in portals)
      const target = event.target as HTMLElement;
      if (target.closest('[role="listbox"]') || target.closest('[data-radix-popper-content-wrapper]')) {
        return;
      }
      onClose();
    };

    // Add a small delay to prevent immediate close on the same click that opened the panel
    const timeoutId = setTimeout(() => {
      document.addEventListener("mousedown", handleClickOutside);
    }, 100);

    return () => {
      clearTimeout(timeoutId);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onClose]);

  // Check email existence with debounce
  const checkEmail = useCallback(async (email: string) => {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEmailCheckResult(null);
      return;
    }

    setIsCheckingEmail(true);

    // First check against local participants list
    const normalizedEmail = email.toLowerCase().trim();
    const existingParticipant = existingParticipants.find(
      p => p.email?.toLowerCase().trim() === normalizedEmail
    );

    if (existingParticipant) {
      setEmailCheckResult({
        exists: true,
        status: existingParticipant.status,
        in_casandra: !!existingParticipant.user_id,
        participant_id: existingParticipant.id,
      });
      setIsCheckingEmail(false);
      return;
    }

    // If not found locally, try API call (for users in Casandra but not in your participants)
    try {
      const result = await api.checkParticipantEmail(email);
      if (result.success && result.data) {
        setEmailCheckResult(result.data);
      } else {
        // API returned unsuccessfully - show as new user
        setEmailCheckResult({ exists: false, in_casandra: false });
      }
    } catch {
      // API failed - show as new user
      setEmailCheckResult({ exists: false, in_casandra: false });
    } finally {
      setIsCheckingEmail(false);
    }
  }, [existingParticipants]);

  // Debounced email check
  useEffect(() => {
    if (isEditing) return;

    if (emailCheckTimeoutRef.current) {
      clearTimeout(emailCheckTimeoutRef.current);
    }

    emailCheckTimeoutRef.current = setTimeout(() => {
      checkEmail(formData.email);
    }, 500);

    return () => {
      if (emailCheckTimeoutRef.current) {
        clearTimeout(emailCheckTimeoutRef.current);
      }
    };
  }, [formData.email, checkEmail, isEditing]);

  // Group options for react-select
  const groupOptions: GroupOption[] = useMemo(() =>
    groups.map(g => ({ value: g.id, label: g.name, color: g.color || "#3B82F6" })),
    [groups]
  );

  // Selected group values
  const selectedGroupValues: GroupOption[] = useMemo(() =>
    formData.group_ids.map(id => {
      const group = groups.find(g => g.id === id);
      return group
        ? { value: group.id, label: group.name, color: group.color || "#3B82F6" }
        : { value: id, label: id, color: "#3B82F6" };
    }).filter(Boolean),
    [formData.group_ids, groups]
  );

  const handleGroupChange = useCallback((newValue: readonly GroupOption[], actionMeta: ActionMeta<GroupOption>) => {
    if (actionMeta.action === "select-option" && actionMeta.option) {
      updateField("group_ids", [...formData.group_ids, actionMeta.option.value]);
    } else if ((actionMeta.action === "remove-value" || actionMeta.action === "pop-value") && actionMeta.removedValue) {
      updateField("group_ids", formData.group_ids.filter(id => id !== actionMeta.removedValue?.value));
    } else if (actionMeta.action === "clear") {
      updateField("group_ids", []);
    }
  }, [formData.group_ids]);

  // Email status display
  const getEmailStatusDisplay = useCallback(() => {
    if (isCheckingEmail) {
      return { text: "Checking...", color: "text-muted-foreground", icon: null };
    }

    if (!emailCheckResult) return null;

    if (emailCheckResult.exists && emailCheckResult.status) {
      const statusInfo = statusConfig[emailCheckResult.status];
      return {
        text: statusInfo?.label || emailCheckResult.status,
        color: "text-blue-500",
        bgColor: statusInfo?.bg || "rgba(59, 130, 246, 0.15)",
        icon: statusInfo?.icon || Mail01Icon,
        description: "Already added to your participants"
      };
    }

    if (emailCheckResult.in_casandra) {
      return {
        text: "In Casandra",
        color: "text-green-500",
        bgColor: "rgba(16, 185, 129, 0.15)",
        icon: CheckmarkCircle02Icon,
        description: "User exists in Casandra"
      };
    }

    return {
      text: "New to Casandra",
      color: "text-muted-foreground",
      bgColor: "rgba(107, 114, 128, 0.15)",
      icon: UserIcon,
      description: "Will receive an invitation"
    };
  }, [emailCheckResult, isCheckingEmail]);

  // Reset form when panel opens/closes or participant changes
  useEffect(() => {
    if (isOpen) {
      if (participant) {
        // Build custom_fields from participant data
        const customFieldValues: Record<string, string> = {};
        if (participant.custom_fields) {
          for (const key of Object.keys(participant.custom_fields)) {
            const val = participant.custom_fields[key];
            customFieldValues[key] = val !== undefined && val !== null ? String(val) : "";
          }
        }

        // Get group IDs from groups array or fall back to single group_id
        const groupIds = participant.groups?.map((g) => g.id) ||
          (participant.group_id ? [participant.group_id] : []);

        setFormData({
          email: participant.email || "",
          first_name: participant.first_name || "",
          last_name: participant.last_name || "",
          phone: participant.phone || "",
          group_ids: groupIds,
          custom_fields: customFieldValues,
        });
      } else {
        setFormData({
          email: "",
          first_name: "",
          last_name: "",
          phone: "",
          group_ids: [],
          custom_fields: {},
        });
      }
      setErrors({});
      setEmailCheckResult(null);
    }
  }, [isOpen, participant]);

  const updateField = <K extends keyof FormData>(field: K, value: FormData[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const updateCustomField = (key: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      custom_fields: { ...prev.custom_fields, [key]: value },
    }));
  };

  const validateForm = (): boolean => {
    const newErrors: Partial<Record<keyof FormData, string>> = {};

    if (!formData.email) {
      newErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = "Invalid email format";
    }

    // Validate required custom fields
    for (const col of customColumns) {
      if (col.is_required && !formData.custom_fields[col.key]) {
        newErrors.custom_fields = `${col.name} is required`;
        break;
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const fullName = [formData.first_name, formData.last_name].filter(Boolean).join(" ");

      const payload = {
        email: formData.email,
        full_name: fullName || undefined,
        first_name: formData.first_name || undefined,
        last_name: formData.last_name || undefined,
        phone: formData.phone || undefined,
        custom_fields: formData.custom_fields,
      };

      let participantId: string;

      if (isEditing && participant) {
        await api.updateParticipant(participant.id, payload);
        participantId = participant.id;

        // Get current groups and update memberships
        const currentGroups = participant.groups?.map((g) => g.id) || 
          (participant.group_id ? [participant.group_id] : []);
        
        // Remove from groups that were unchecked
        for (const groupId of currentGroups) {
          if (!formData.group_ids.includes(groupId)) {
            await api.bulkRemoveFromGroup([participantId], groupId);
          }
        }
        
        // Add to new groups
        for (const groupId of formData.group_ids) {
          if (!currentGroups.includes(groupId)) {
            await api.bulkAddToGroup([participantId], groupId);
          }
        }
      } else {
        const result = await api.createParticipant(payload);
        if (result.success && result.data) {
          participantId = result.data.id;
          
          // Add to selected groups
          for (const groupId of formData.group_ids) {
            await api.bulkAddToGroup([participantId], groupId);
          }
        }
      }

      onSuccess();
    } catch (error) {
      console.error("Failed to save participant:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClassName =
    "h-8 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 text-foreground";
  const selectTriggerClassName =
    "h-8 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5";
  const labelClassName = "text-xs text-muted-foreground whitespace-nowrap";
  const fieldRowClassName = "grid grid-cols-[100px_1fr] gap-3 items-center";

  // Render input based on column type
  const renderCustomFieldInput = (column: ParticipantCustomColumn) => {
    const value = formData.custom_fields[column.key] || "";

    switch (column.column_type) {
      case "select":
        return (
          <Select
            value={value}
            onValueChange={(val) => updateCustomField(column.key, val)}
          >
            <SelectTrigger className={selectTriggerClassName}>
              <SelectValue placeholder={`Select ${column.name.toLowerCase()}`} />
            </SelectTrigger>
            <SelectContent>
              {column.options.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );

      case "boolean":
        return (
          <div className="flex items-center gap-2">
            <Checkbox
              id={column.key}
              checked={value === "true"}
              onCheckedChange={(checked) =>
                updateCustomField(column.key, checked ? "true" : "false")
              }
              className="cursor-pointer"
            />
            <Label htmlFor={column.key} className="text-xs cursor-pointer">
              Yes
            </Label>
          </div>
        );

      case "number":
        return (
          <Input
            type="number"
            value={value}
            onChange={(e) => updateCustomField(column.key, e.target.value)}
            placeholder={`Enter ${column.name.toLowerCase()}`}
            className={inputClassName}
          />
        );

      case "date":
        return (
          <Input
            type="date"
            value={value}
            onChange={(e) => updateCustomField(column.key, e.target.value)}
            className={inputClassName}
          />
        );

      default:
        return (
          <Input
            type="text"
            value={value}
            onChange={(e) => updateCustomField(column.key, e.target.value)}
            placeholder={`Enter ${column.name.toLowerCase()}`}
            className={inputClassName}
          />
        );
    }
  };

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
          {isEditing ? "Edit Participant" : "Invite Participant"}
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
          <h3 className="text-xs font-medium mb-4 text-muted-foreground uppercase tracking-wider">Basic Information</h3>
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
                  disabled={isEditing}
                />
                {errors.email && (
                  <p className="text-xs text-destructive">{errors.email}</p>
                )}
                {!isEditing && formData.email && !errors.email && (() => {
                  const statusDisplay = getEmailStatusDisplay();
                  if (!statusDisplay) return null;
                  return (
                    <div className="flex items-center gap-2">
                      <div
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px]"
                        style={{ backgroundColor: statusDisplay.bgColor }}
                      >
                        {statusDisplay.icon && (
                          <HugeiconsIcon
                            icon={statusDisplay.icon}
                            size={12}
                            className={statusDisplay.color}
                          />
                        )}
                        <span className={statusDisplay.color}>{statusDisplay.text}</span>
                      </div>
                      {statusDisplay.description && (
                        <span className="text-[11px] text-muted-foreground">
                          {statusDisplay.description}
                        </span>
                      )}
                    </div>
                  );
                })()}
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
              <h3 className="text-xs font-medium mb-4 text-muted-foreground uppercase tracking-wider">Additional Information</h3>
              <div className="space-y-3">
                {customColumns.map((column) => (
                  <div key={column.id} className={fieldRowClassName}>
                    <Label className={labelClassName}>
                      {column.name}
                      {column.is_required && <span className="text-destructive"> *</span>}
                    </Label>
                    {renderCustomFieldInput(column)}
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
          <h3 className="text-xs font-medium mb-4 text-muted-foreground uppercase tracking-wider">Group</h3>
          <div className="w-full">
            <ReactSelect<GroupOption, true>
              ref={groupSelectRef}
              isMulti
              value={selectedGroupValues}
              options={groupOptions}
              onChange={handleGroupChange}
              placeholder="Search and add groups..."
              backspaceRemovesValue={true}
              isClearable={false}
              blurInputOnSelect={false}
              closeMenuOnSelect={false}
              menuIsOpen={groupMenuIsOpen}
              onMenuOpen={() => setGroupMenuIsOpen(true)}
              onMenuClose={() => setGroupMenuIsOpen(false)}
              noOptionsMessage={() => (
                <div className="text-center py-2 text-[12px] text-muted-foreground">
                  No groups found
                </div>
              )}
              unstyled
              classNames={{
                control: () => cn(
                  "min-h-[36px] px-2 py-1 rounded-md cursor-text",
                  "border-[0.5px] border-border bg-muted/40 dark:bg-white/5",
                  "focus-within:ring-1 focus-within:ring-ring"
                ),
                valueContainer: () => "gap-1 flex flex-wrap",
                input: () => "text-xs text-foreground",
                placeholder: () => "text-xs text-muted-foreground",
                multiValue: () => "bg-foreground/10 rounded-[4px] flex items-center",
                multiValueLabel: () => "text-[11px] px-1.5 py-0.5 text-foreground",
                multiValueRemove: () => "px-1 text-muted-foreground hover:text-foreground cursor-pointer",
                menu: () => "bg-popover border border-border rounded-lg shadow-lg mt-1 overflow-hidden z-[100]",
                menuList: () => "p-1 bg-popover max-h-[200px] overflow-auto",
                option: ({ isFocused }) => cn(
                  "text-xs px-2 py-1.5 rounded-sm cursor-pointer text-foreground",
                  isFocused && "bg-muted"
                ),
              }}
              components={{
                IndicatorSeparator: () => null,
                DropdownIndicator: () => null,
                ClearIndicator: () => null,
                MultiValueLabel: ({ data, innerProps }) => (
                  <div {...innerProps} className="flex items-center gap-1.5 text-[11px] px-1.5 py-0.5 text-foreground">
                    <span
                      className="size-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: data.color }}
                    />
                    <span className="truncate max-w-[100px]">{data.label}</span>
                  </div>
                ),
                Option: ({ data, innerProps, isFocused }) => (
                  <div
                    {...innerProps}
                    className={cn(
                      "flex items-center gap-2 text-xs px-2 py-1.5 rounded-sm cursor-pointer text-foreground",
                      isFocused && "bg-muted"
                    )}
                  >
                    <span
                      className="size-2 rounded-full shrink-0"
                      style={{ backgroundColor: data.color }}
                    />
                    <span className="truncate">{data.label}</span>
                  </div>
                ),
              }}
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
          {isSubmitting ? "Saving..." : isEditing ? "Save Changes" : "Invite Participant"}
        </Button>
      </div>
    </div>
  );
}
