"use client";

import { useState, useEffect, useCallback } from "react";
import { api, type Participant, type ParticipantCustomColumn } from "@/lib/api";

interface FormData {
  email: string;
  first_name: string;
  last_name: string;
  phone: string;
  group_ids: string[];
  custom_fields: Record<string, string>;
  reward_enabled: boolean;
}

interface UseAddParticipantFormProps {
  isOpen: boolean;
  participant?: Participant | null;
  customColumns: ParticipantCustomColumn[];
  onSuccess: () => void;
  initialEmail?: string;
}

export function useAddParticipantForm({
  isOpen,
  participant,
  customColumns,
  onSuccess,
  initialEmail,
}: UseAddParticipantFormProps) {
  const [formData, setFormData] = useState<FormData>({
    email: "",
    first_name: "",
    last_name: "",
    phone: "",
    group_ids: [],
    custom_fields: {},
    reward_enabled: false,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});

  const isEditing = !!participant;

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
        const groupIds =
          participant.groups?.map((g) => g.id) ||
          (participant.group_id ? [participant.group_id] : []);

        setFormData({
          email: participant.email || "",
          first_name: participant.first_name || "",
          last_name: participant.last_name || "",
          phone: participant.phone || "",
          group_ids: groupIds,
          custom_fields: customFieldValues,
          reward_enabled: participant.reward_enabled ?? false,
        });
      } else {
        setFormData({
          email: initialEmail || "",
          first_name: "",
          last_name: "",
          phone: "",
          group_ids: [],
          custom_fields: {},
          reward_enabled: false,
        });
      }
      setErrors({});
    }
  }, [isOpen, participant, initialEmail]);

  const updateField = useCallback(<K extends keyof FormData>(field: K, value: FormData[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  }, []);

  const updateCustomField = useCallback((key: string, value: string) => {
    setFormData((prev) => ({
      ...prev,
      custom_fields: { ...prev.custom_fields, [key]: value },
    }));
  }, []);

  const validateForm = useCallback((): boolean => {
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
  }, [formData, customColumns]);

  const handleSubmit = useCallback(async () => {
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
        reward_enabled: formData.reward_enabled,
      };

      let participantId: string;

      if (isEditing && participant) {
        await api.updateParticipant(participant.id, payload);
        participantId = participant.id;

        // Get current groups and update memberships
        const currentGroups =
          participant.groups?.map((g) => g.id) ||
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
  }, [formData, validateForm, isEditing, participant, onSuccess]);

  return {
    formData,
    errors,
    isSubmitting,
    isEditing,
    updateField,
    updateCustomField,
    handleSubmit,
  };
}
