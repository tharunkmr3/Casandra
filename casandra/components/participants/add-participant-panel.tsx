"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon } from "@hugeicons/core-free-icons";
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
import { api, type Participant, type TesterGroup, type ParticipantCustomColumn } from "@/lib/api";
import { cn } from "@/lib/utils";

interface AddParticipantPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  groups: TesterGroup[];
  participant?: Participant | null;
}

interface FormData {
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  group_id: string;
  status: string;
  custom_fields: Record<string, string>;
}

export function AddParticipantPanel({
  isOpen,
  onClose,
  onSuccess,
  groups,
  participant,
}: AddParticipantPanelProps) {
  const [formData, setFormData] = useState<FormData>({
    email: "",
    first_name: "",
    last_name: "",
    phone: "",
    group_id: "",
    status: "pending",
    custom_fields: {},
  });
  const [customColumns, setCustomColumns] = useState<ParticipantCustomColumn[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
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

        setFormData({
          email: participant.email || "",
          first_name: participant.first_name || "",
          last_name: participant.last_name || "",
          phone: participant.phone || "",
          group_id: participant.group_id || "",
          status: participant.status || "pending",
          custom_fields: customFieldValues,
        });
      } else {
        setFormData({
          email: "",
          first_name: "",
          last_name: "",
          phone: "",
          group_id: "",
          status: "pending",
          custom_fields: {},
        });
      }
      setErrors({});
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
        group_id: formData.group_id || undefined,
        status: formData.status as Participant["status"],
        custom_fields: formData.custom_fields,
      };

      if (isEditing && participant) {
        await api.updateParticipant(participant.id, payload);
      } else {
        await api.createParticipant(payload);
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

  const statusOptions = [
    { value: "pending", label: "Pending" },
    { value: "active", label: "Active" },
    { value: "inactive", label: "Inactive" },
    { value: "blocked", label: "Blocked" },
  ];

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
          <h3 className="text-xs font-medium mb-4 text-muted-foreground uppercase tracking-wider">Basic Information</h3>
          <div className="space-y-3">
            {/* Email */}
            <div className={fieldRowClassName}>
              <Label className={labelClassName}>
                Email <span className="text-destructive">*</span>
              </Label>
              <div>
                <Input
                  type="email"
                  value={formData.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  placeholder="participant@example.com"
                  className={cn(inputClassName, errors.email && "border-destructive")}
                  disabled={isEditing}
                />
                {errors.email && (
                  <p className="text-xs text-destructive mt-1">{errors.email}</p>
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

        {/* Organization */}
        <section>
          <h3 className="text-xs font-medium mb-4 text-muted-foreground uppercase tracking-wider">Organization</h3>
          <div className="space-y-3">
            {/* Status */}
            <div className={fieldRowClassName}>
              <Label className={labelClassName}>Status</Label>
              <Select
                value={formData.status}
                onValueChange={(value) => updateField("status", value)}
              >
                <SelectTrigger className={selectTriggerClassName}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Group */}
            <div className={fieldRowClassName}>
              <Label className={labelClassName}>Group</Label>
              <Select
                value={formData.group_id || "none"}
                onValueChange={(value) => updateField("group_id", value === "none" ? "" : value)}
              >
                <SelectTrigger className={selectTriggerClassName}>
                  <SelectValue placeholder="Select group" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No Group</SelectItem>
                  {groups.map((group) => (
                    <SelectItem key={group.id} value={group.id}>
                      <div className="flex items-center gap-2">
                        <div
                          className="size-2 rounded-full"
                          style={{ backgroundColor: group.color || "#3B82F6" }}
                        />
                        {group.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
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
