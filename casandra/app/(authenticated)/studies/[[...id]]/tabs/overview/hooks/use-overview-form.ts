"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { toast } from "sonner";
import { api, type Study, type ParticipantGroup, type Participant, type TargetAudienceMember, type UserSettings } from "@/lib/api";

type EndCondition = "none" | "end_date" | "min_responses" | "either";
type EmailLogoType = "global" | "product" | "custom";
type RecordingType = "none" | "session_replay" | "screen_recording";

// Derive end_condition from actual data
function deriveEndCondition(endDate: string | null | undefined, targetResponses: number | null | undefined): EndCondition {
  const hasEndDate = !!endDate;
  const hasTargetResponses = !!targetResponses && targetResponses > 0;

  if (hasEndDate && hasTargetResponses) return "either";
  if (hasEndDate) return "end_date";
  if (hasTargetResponses) return "min_responses";
  return "none";
}

function formatDateLocal(date: Date): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateLocal(value: string | null | undefined): Date | undefined {
  if (!value) return undefined;
  if (value.includes("T")) {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return undefined;
    // Use UTC methods to avoid timezone shift when server returns UTC dates
    return new Date(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate());
  }
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return undefined;
  return new Date(year, month - 1, day);
}

export interface ShareFormData {
  target_responses: number | null;
  end_date: Date | undefined;
  end_condition: EndCondition;
  reward_amount: number | null;
  reward_currency: string;
  auto_approve_rewards: boolean;
  selected_targets: TargetAudienceMember[];
  ask_for_availability: boolean;
  allow_anonymous_participation: boolean;
  recording_type: RecordingType;
  email_subject: string;
  email_body: string;
  email_logo_type: EmailLogoType;
  email_logo_url: string;
}

interface UseOverviewFormProps {
  study: Study;
  onUpdate: () => void;
  autoStart?: boolean;
  autoPublish?: boolean;
  autoInviteAll?: boolean;
  autoInviteNew?: boolean;
  onStartComplete?: (success: boolean) => void;
  onPublishComplete?: (success: boolean) => void;
  onInviteComplete?: (success: boolean) => void;
  onHasChangesChange?: (hasChanges: boolean) => void;
  onHasNewParticipantsChange?: (hasNew: boolean) => void;
  onAnonymousAccessChange?: (isAnonymous: boolean) => void;
}

const DEFAULT_EMAIL_SUBJECT = "{{participant_name}}, you're invited to {{study_name}}";
const DEFAULT_EMAIL_BODY = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; padding: 48px 24px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 520px; background-color: #ffffff; border-radius: 16px; box-shadow: 0 1px 3px rgba(0,0,0,0.05), 0 1px 2px rgba(0,0,0,0.1);">
          <tr>
            <td style="padding: 32px 40px 24px 40px; text-align: center;">
              {{logo_image}}
            </td>
          </tr>
          <tr>
            <td style="padding: 0 40px;">
              <div style="height: 1px; background: linear-gradient(to right, transparent, #e5e7eb, transparent);"></div>
            </td>
          </tr>
          <tr>
            <td style="padding: 32px 40px 40px 40px;">
              <h1 style="margin: 0 0 8px 0; font-size: 22px; font-weight: 600; color: #18181b; letter-spacing: -0.02em; line-height: 1.3;">You're invited to participate</h1>
              <p style="margin: 0 0 28px 0; font-size: 14px; color: #6b7280; line-height: 1.5;">Hi {{participant_name}}, we'd love your feedback.</p>
              <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #fafafa; border-radius: 12px; margin-bottom: 20px;">
                <tr>
                  <td style="padding: 24px;">
                    <p style="margin: 0 0 6px 0; font-size: 11px; font-weight: 600; color: #9ca3af; text-transform: uppercase; letter-spacing: 0.05em;">Research Study</p>
                    <p style="margin: 0 0 12px 0; font-size: 17px; font-weight: 600; color: #18181b; line-height: 1.4;">{{study_name}}</p>
                    <p style="margin: 0; font-size: 14px; color: #6b7280; line-height: 1.6;">{{study_description}}</p>
                  </td>
                </tr>
              </table>
              {{reward_amount}}
              {{end_date}}{{response_goal}}
              <table width="100%" cellpadding="0" cellspacing="0" style="margin-top: 8px;">
                <tr>
                  <td align="center">
                    <a href="{{study_url}}" style="display: inline-block; padding: 14px 32px; background-color: #18181b; color: #ffffff; font-size: 14px; font-weight: 500; text-decoration: none; border-radius: 10px;">Begin Study →</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding: 0 40px;">
              <div style="height: 1px; background-color: #f1f5f9;"></div>
            </td>
          </tr>
          <tr>
            <td style="padding: 24px 40px 32px 40px; text-align: center;">
              <p style="margin: 0; font-size: 13px; color: #9ca3af; line-height: 1.5;">Sent by {{sender_name}} via {{product_name}}</p>
            </td>
          </tr>
        </table>
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 520px;">
          <tr>
            <td style="padding: 24px 40px; text-align: center;">
              <p style="margin: 0; font-size: 12px; color: #9ca3af;">This invitation was sent to {{participant_email}}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

export function useOverviewForm({
  study,
  onUpdate,
  autoStart,
  autoPublish,
  autoInviteAll,
  autoInviteNew,
  onStartComplete,
  onPublishComplete,
  onInviteComplete,
  onHasChangesChange,
  onHasNewParticipantsChange,
  onAnonymousAccessChange,
}: UseOverviewFormProps) {
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const skipNextAutoSaveRef = useRef(true);
  const hasPendingChanges = useRef(false);
  const latestFormDataRef = useRef<ShareFormData | null>(null);
  const hasFetchedData = useRef(false);

  const [groups, setGroups] = useState<ParticipantGroup[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [userSettings, setUserSettings] = useState<UserSettings | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isInviting, setIsInviting] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [invitedParticipantIds, setInvitedParticipantIds] = useState<Set<string>>(new Set());
  const [validationErrors, setValidationErrors] = useState<{
    end_date?: string;
    target_responses?: string;
  }>({});

  const [formData, setFormData] = useState<ShareFormData>({
    target_responses: study.target_responses,
    end_date: parseDateLocal(study.end_date),
    end_condition: deriveEndCondition(study.end_date, study.target_responses),
    reward_amount: study.reward_amount ?? null,
    reward_currency: study.reward_currency || userSettings?.default_reward_currency || "USD",
    auto_approve_rewards: study.auto_approve_rewards ?? false,
    selected_targets: study.target_audience || [],
    ask_for_availability: study.ask_for_availability ?? true,
    allow_anonymous_participation: study.allow_anonymous_participation ?? true,
    recording_type: study.recording_type || "session_replay",
    email_subject: study.email_subject || "",
    email_body: study.email_body || "",
    email_logo_type: study.email_logo_type || "global",
    email_logo_url: study.email_logo_url || "",
  });

  const studyLink =
    typeof window !== "undefined" ? `${window.location.origin}/study/${study.id}` : "";
  const previewLink =
    typeof window !== "undefined" ? `${window.location.origin}/preview/study/${study.id}` : "";

  const fetchData = useCallback(async () => {
    // Prevent duplicate fetches (React StrictMode, etc.)
    if (hasFetchedData.current) {
      setIsLoadingData(false);
      return;
    }
    hasFetchedData.current = true;

    setIsLoadingData(true);
    try {
      const [groupsRes, participantsRes, settingsRes] = await Promise.all([
        api.getParticipantGroupsList(),
        api.getParticipants({ limit: 100 }),
        api.getUserSettings(),
      ]);

      if (groupsRes.success && groupsRes.data) {
        setGroups(groupsRes.data);
      }
      if (participantsRes.success && participantsRes.data) {
        setParticipants(participantsRes.data.items);
      }
      if (settingsRes.success && settingsRes.data) {
        setUserSettings(settingsRes.data);
      }
    } catch {
      // Handle error - allow retry
      hasFetchedData.current = false;
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Track previous study.id to detect actual study changes vs data refreshes
  const previousStudyId = useRef<string | null>(null);

  useEffect(() => {
    const isStudyChanged = previousStudyId.current !== study.id;
    previousStudyId.current = study.id;

    // Don't overwrite local edits when the same study refreshes.
    if (!isStudyChanged && hasPendingChanges.current) {
      return;
    }

    skipNextAutoSaveRef.current = true;
    setFormData({
      target_responses: study.target_responses,
      end_date: parseDateLocal(study.end_date),
      end_condition: deriveEndCondition(study.end_date, study.target_responses),
      reward_amount: study.reward_amount ?? null,
      reward_currency: study.reward_currency || userSettings?.default_reward_currency || "USD",
      auto_approve_rewards: study.auto_approve_rewards ?? false,
      selected_targets: study.target_audience || [],
      ask_for_availability: study.ask_for_availability ?? true,
      allow_anonymous_participation: study.allow_anonymous_participation ?? true,
      recording_type: study.recording_type || "session_replay",
      email_subject: study.email_subject || "",
      email_body: study.email_body || "",
      email_logo_type: study.email_logo_type || "global",
      email_logo_url: study.email_logo_url || "",
    });

    // The form data is now in sync with the server, so no save is needed.
    hasPendingChanges.current = false;
  }, [study, userSettings?.default_reward_currency]);

  const updateFormData = <K extends keyof ShareFormData>(field: K, value: ShareFormData[K]) => {
    // Clear validation error for the field being updated
    if (field === "target_responses" || field === "end_date" || field === "end_condition") {
      setValidationErrors((prev) => {
        const newErrors = { ...prev };
        if (field === "target_responses") delete newErrors.target_responses;
        if (field === "end_date") delete newErrors.end_date;
        if (field === "end_condition") {
          delete newErrors.target_responses;
          delete newErrors.end_date;
        }
        return newErrors;
      });
    }

    // Validate response goal is not less than current responses
    if (field === "target_responses" && value !== null) {
      const newTarget = value as number;
      const currentResponses = study.total_responses || 0;
      if (newTarget > 0 && newTarget < currentResponses) {
        setValidationErrors((prev) => ({
          ...prev,
          target_responses: `Cannot be less than current responses (${currentResponses})`,
        }));
        // Still allow the value to be set so user can see/fix it
      }
    }

    hasPendingChanges.current = true;
    setFormData((prev) => {
      const newData = { ...prev, [field]: value };

      // When end_condition changes, clear irrelevant fields
      if (field === "end_condition") {
        const condition = value as EndCondition;
        if (condition === "none") {
          newData.end_date = undefined;
          newData.target_responses = null;
        } else if (condition === "end_date") {
          newData.target_responses = null;
          if (!newData.end_date) {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            newData.end_date = today;
          }
        } else if (condition === "min_responses") {
          newData.end_date = undefined;
          if (!newData.target_responses) {
            newData.target_responses = 20;
          }
        }
        if (condition === "either") {
          if (!newData.end_date) {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            newData.end_date = today;
          }
          if (!newData.target_responses) {
            newData.target_responses = 20;
          }
        }
      }

      return newData;
    });
  };

  const resetEmailTemplate = async () => {
    // Clear any pending auto-save
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }

    // Reset form data
    skipNextAutoSaveRef.current = true;
    setFormData((prev) => ({
      ...prev,
      email_logo_type: "global",
      email_logo_url: "",
      email_subject: "",
      email_body: "",
    }));

    // Immediately save the reset values (send null to clear fields)
    try {
      await api.updateStudy(study.id, {
        email_logo_type: "global",
        email_logo_url: null,
        email_subject: null,
        email_body: null,
      });
      toast.success("Email template reset to global settings");
      onUpdate();
    } catch {
      toast.error("Failed to reset email template");
    }
  };

  const hasValidationErrors = useCallback(() => {
    if (formData.selected_targets.length === 0) return true;
    return false;
  }, [formData.selected_targets.length]);

  // Keep latest form data in ref for unmount save
  useEffect(() => {
    latestFormDataRef.current = formData;
  }, [formData]);

  // Save function that uses ref (for unmount) or current state
  const saveSettings = useCallback(async (data?: ShareFormData) => {
    const dataToSave = data || latestFormDataRef.current;
    if (!dataToSave) return;

    try {
      await api.updateStudy(study.id, {
        // Use null to clear fields, not undefined (undefined doesn't update the DB field)
        target_responses: dataToSave.target_responses ?? null,
        end_date: dataToSave.end_date ? formatDateLocal(dataToSave.end_date) : null,
        reward_amount: dataToSave.reward_amount ?? null,
        reward_currency: dataToSave.reward_currency,
        auto_approve_rewards: dataToSave.auto_approve_rewards,
        ask_for_availability: dataToSave.ask_for_availability,
        allow_anonymous_participation: dataToSave.allow_anonymous_participation,
        recording_type: dataToSave.recording_type,
        target_audience: dataToSave.selected_targets,
        // Use null for empty strings to clear the field in database
        email_subject: dataToSave.email_subject || null,
        email_body: dataToSave.email_body || null,
        email_logo_type: dataToSave.email_logo_type,
        email_logo_url: dataToSave.email_logo_url || null,
      });
      hasPendingChanges.current = false;
      onUpdate();
    } catch {
      // Handle error silently for auto-save
    }
  }, [study.id]);

  // Debounced auto-save effect
  useEffect(() => {
    if (isLoadingData) return;
    if (skipNextAutoSaveRef.current) {
      skipNextAutoSaveRef.current = false;
      return;
    }

    if (!hasPendingChanges.current) {
      return;
    }

    const endConditionBlocksSave =
      (formData.end_condition === "end_date" && !formData.end_date) ||
      (formData.end_condition === "min_responses" && !formData.target_responses) ||
      (formData.end_condition === "either" && !formData.end_date && !formData.target_responses);

    if (endConditionBlocksSave) {
      return;
    }

    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }

    autoSaveTimeoutRef.current = setTimeout(async () => {
      await saveSettings(formData);
    }, 1000);

    return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
    };
  }, [saveSettings, formData, isLoadingData]);

  // Save immediately on unmount if there are pending changes
  useEffect(() => {
    return () => {
      if (hasPendingChanges.current && latestFormDataRef.current) {
        // Clear any pending debounce
        if (autoSaveTimeoutRef.current) {
          clearTimeout(autoSaveTimeoutRef.current);
        }
        // Fire and forget - save immediately on unmount
        saveSettings();
      }
    };
  }, [saveSettings]);

  // Validate form fields and return errors
  const validateForm = useCallback((isPublishing: boolean = false) => {
    const errors: { end_date?: string; target_responses?: string } = {};
    const currentResponses = study.total_responses || 0;

    // Validate end date is not in the past
    if (formData.end_date) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const endDate = new Date(formData.end_date);
      endDate.setHours(0, 0, 0, 0);

      if (endDate < today) {
        errors.end_date = "End date cannot be in the past";
      }
    }

    // Validate response goal is not less than current responses
    if (formData.target_responses && formData.target_responses > 0) {
      if (formData.target_responses < currentResponses) {
        errors.target_responses = `Cannot be less than current responses (${currentResponses})`;
      }

      // When publishing, check if goal is already met
      if (isPublishing && formData.target_responses <= currentResponses) {
        errors.target_responses = `Response goal already reached (${currentResponses}/${formData.target_responses}). Increase the goal or remove it to publish.`;
      }
    }

    return errors;
  }, [formData.end_date, formData.target_responses, study.total_responses]);

  // Publish only - creates published_data snapshot without sending invitations
  const handlePublish = useCallback(async () => {
    // Run validation with publishing check (prevents publishing if goal already met)
    const errors = validateForm(true);
    setValidationErrors(errors);

    if (Object.keys(errors).length > 0) {
      // Show first error as toast
      const firstError = Object.values(errors)[0];
      toast.error(firstError);
      onPublishComplete?.(false);
      return;
    }

    setIsPublishing(true);
    try {
      // Update study settings and publish (creates published_data snapshot)
      await api.updateStudy(study.id, {
        target_responses: formData.target_responses ?? null,
        end_date: formData.end_date ? formatDateLocal(formData.end_date) : null,
        reward_amount: formData.reward_amount ?? null,
        reward_currency: formData.reward_currency,
        auto_approve_rewards: formData.auto_approve_rewards,
        ask_for_availability: formData.ask_for_availability,
        allow_anonymous_participation: formData.allow_anonymous_participation,
        recording_type: formData.recording_type,
        target_audience: formData.selected_targets,
        publish: true,
      } as Parameters<typeof api.updateStudy>[1] & { publish: boolean });

      toast.success(study.status === "active" ? "Changes published" : "Study published");
      onUpdate();
      onPublishComplete?.(true);
    } catch {
      toast.error("Failed to publish");
      onPublishComplete?.(false);
    } finally {
      setIsPublishing(false);
    }
  }, [study.id, study.status, formData, validateForm, onUpdate, onPublishComplete]);

  // Invite participants only - sends invitations without publishing
  const handleInviteParticipants = useCallback(async (inviteNewOnly: boolean = false) => {
    // Collect participant IDs, group IDs, and emails from selected targets
    const participantIds: string[] = [];
    const groupIds: string[] = [];
    const emails: string[] = [];

    for (const target of formData.selected_targets) {
      if (target.type === "participant") {
        // If inviteNewOnly, skip already invited participants
        if (inviteNewOnly && invitedParticipantIds.has(target.id)) continue;
        participantIds.push(target.id);
      } else if (target.type === "group") {
        groupIds.push(target.id);
      } else if (target.type === "email" && target.email) {
        emails.push(target.email);
      }
    }

    if (participantIds.length === 0 && groupIds.length === 0 && emails.length === 0) {
      toast.info("No participants to invite");
      onInviteComplete?.(true);
      return;
    }

    setIsInviting(true);
    try {
      // Send study invitations
      await api.inviteParticipantsToStudy(study.id, {
        participant_ids: participantIds.length > 0 ? participantIds : undefined,
        group_ids: groupIds.length > 0 ? groupIds : undefined,
        emails: emails.length > 0 ? emails : undefined,
      });

      // Track invited participant IDs
      setInvitedParticipantIds((prev) => {
        const newSet = new Set(prev);
        participantIds.forEach((id) => newSet.add(id));
        return newSet;
      });

      toast.success("Invitations sent");
      onUpdate();
      onInviteComplete?.(true);
    } catch {
      toast.error("Failed to send invitations");
      onInviteComplete?.(false);
    } finally {
      setIsInviting(false);
    }
  }, [study.id, formData.selected_targets, invitedParticipantIds, onUpdate, onInviteComplete]);

  // Legacy handleStartStudy - does both publish and invite (for backward compatibility)
  const handleStartStudy = useCallback(async () => {
    if (hasValidationErrors()) {
      setShowErrors(true);
      onStartComplete?.(false);
      return;
    }

    // Run form validation with publishing check (end_date, target_responses)
    const errors = validateForm(true);
    setValidationErrors(errors);

    if (Object.keys(errors).length > 0) {
      const firstError = Object.values(errors)[0];
      toast.error(firstError);
      onStartComplete?.(false);
      return;
    }

    setIsStarting(true);
    try {
      // Publish first
      await api.updateStudy(study.id, {
        target_responses: formData.target_responses ?? null,
        end_date: formData.end_date ? formatDateLocal(formData.end_date) : null,
        reward_amount: formData.reward_amount ?? null,
        reward_currency: formData.reward_currency,
        auto_approve_rewards: formData.auto_approve_rewards,
        ask_for_availability: formData.ask_for_availability,
        allow_anonymous_participation: formData.allow_anonymous_participation,
        recording_type: formData.recording_type,
        target_audience: formData.selected_targets,
        publish: true,
      } as Parameters<typeof api.updateStudy>[1] & { publish: boolean });

      // Then send invitations
      const participantIds: string[] = [];
      const groupIds: string[] = [];
      const emails: string[] = [];

      for (const target of formData.selected_targets) {
        if (target.type === "participant") {
          participantIds.push(target.id);
        } else if (target.type === "group") {
          groupIds.push(target.id);
        } else if (target.type === "email" && target.email) {
          emails.push(target.email);
        }
      }

      if (participantIds.length > 0 || groupIds.length > 0 || emails.length > 0) {
        await api.inviteParticipantsToStudy(study.id, {
          participant_ids: participantIds.length > 0 ? participantIds : undefined,
          group_ids: groupIds.length > 0 ? groupIds : undefined,
          emails: emails.length > 0 ? emails : undefined,
        });
      }

      onUpdate();
      onStartComplete?.(true);
    } catch {
      onStartComplete?.(false);
    } finally {
      setIsStarting(false);
    }
  }, [
    study.id,
    formData,
    hasValidationErrors,
    validateForm,
    onUpdate,
    onStartComplete,
  ]);

  // Handle autoStart prop (legacy - does both publish and invite)
  useEffect(() => {
    if (autoStart && !isLoadingData && !isStarting) {
      handleStartStudy();
    }
  }, [autoStart, isLoadingData, isStarting, handleStartStudy]);

  // Handle autoPublish prop
  useEffect(() => {
    if (autoPublish && !isLoadingData && !isPublishing) {
      handlePublish();
    }
  }, [autoPublish, isLoadingData, isPublishing, handlePublish]);

  // Handle autoInviteAll prop
  useEffect(() => {
    if (autoInviteAll && !isLoadingData && !isInviting) {
      handleInviteParticipants(false);
    }
  }, [autoInviteAll, isLoadingData, isInviting, handleInviteParticipants]);

  // Handle autoInviteNew prop
  useEffect(() => {
    if (autoInviteNew && !isLoadingData && !isInviting) {
      handleInviteParticipants(true);
    }
  }, [autoInviteNew, isLoadingData, isInviting, handleInviteParticipants]);

  // Track if there are unpublished changes
  useEffect(() => {
    if (!study.published_data) {
      // Not published yet, no changes to track
      onHasChangesChange?.(false);
      return;
    }

    // Compare current form data with published_data
    // For simplicity, compare key fields that affect the published version
    const hasChanges =
      formData.ask_for_availability !== study.ask_for_availability ||
      formData.allow_anonymous_participation !== study.allow_anonymous_participation ||
      formData.recording_type !== study.recording_type;

    onHasChangesChange?.(hasChanges);
  }, [
    formData.ask_for_availability,
    formData.allow_anonymous_participation,
    formData.recording_type,
    study.published_data,
    study.ask_for_availability,
    study.allow_anonymous_participation,
    study.recording_type,
    onHasChangesChange,
  ]);

  // Get selected group IDs for duplicate detection
  const selectedGroupIds = formData.selected_targets
    .filter((t) => t.type === "group")
    .map((t) => t.id);

  // Get individually selected participant IDs
  const individuallySelectedIds = formData.selected_targets
    .filter((t) => t.type === "participant")
    .map((t) => t.id);

  // Find all participants that belong to ANY selected group
  const participantsInSelectedGroups = participants.filter((p) =>
    p.groups?.some((g) => selectedGroupIds.includes(g.id))
  );

  // Build a set of unique participant IDs from all sources
  const uniqueParticipantIds = new Set<string>();

  // Add participants from groups
  participantsInSelectedGroups.forEach((p) => uniqueParticipantIds.add(p.id));

  // Add individually selected participants
  individuallySelectedIds.forEach((id) => uniqueParticipantIds.add(id));

  // Add email targets (count as 1 each since they're new)
  const emailTargetCount = formData.selected_targets.filter((t) => t.type === "email").length;

  // Total unique participants
  const totalParticipants = uniqueParticipantIds.size + emailTargetCount;

  // Find duplicates: individually selected participants that are also in selected groups
  const duplicateParticipantIds = individuallySelectedIds.filter((id) =>
    participantsInSelectedGroups.some((p) => p.id === id)
  );

  // Calculate raw total for comparison (what user selected without deduplication)
  const rawTotalParticipants = formData.selected_targets.reduce((sum, target) => {
    if (target.type === "group") {
      return sum + (target.count || 0);
    }
    return sum + 1;
  }, 0);

  const hasDuplicates = rawTotalParticipants > totalParticipants;

  // Check if there are new (uninvited) participants
  const hasNewParticipants = useMemo(() => {
    // Check if any individually selected participant hasn't been invited yet
    const hasUninvitedIndividuals = individuallySelectedIds.some(
      (id) => !invitedParticipantIds.has(id)
    );

    // Check if any participant in selected groups hasn't been invited yet
    const hasUninvitedGroupMembers = participantsInSelectedGroups.some(
      (p) => !invitedParticipantIds.has(p.id)
    );

    // Email targets are always considered "new" since they're not in the system yet
    const hasEmailTargets = emailTargetCount > 0;

    return hasUninvitedIndividuals || hasUninvitedGroupMembers || hasEmailTargets;
  }, [individuallySelectedIds, participantsInSelectedGroups, emailTargetCount, invitedParticipantIds]);

  // Notify parent about new participants status
  useEffect(() => {
    onHasNewParticipantsChange?.(hasNewParticipants);
  }, [hasNewParticipants, onHasNewParticipantsChange]);

  // Notify parent about anonymous access status
  useEffect(() => {
    onAnonymousAccessChange?.(formData.allow_anonymous_participation);
  }, [formData.allow_anonymous_participation, onAnonymousAccessChange]);

  const estimatedCost =
    formData.reward_amount && formData.reward_amount > 0
      ? totalParticipants * formData.reward_amount
      : 0;

  const addTarget = (target: TargetAudienceMember) => {
    if (
      !formData.selected_targets.find((t) => t.id === target.id && t.type === target.type)
    ) {
      updateFormData("selected_targets", [...formData.selected_targets, target]);
    }
  };

  const removeTarget = (targetId: string, targetType: "group" | "participant" | "email") => {
    updateFormData(
      "selected_targets",
      formData.selected_targets.filter((t) => !(t.id === targetId && t.type === targetType))
    );
  };

  // Computed email template values (study-specific or fallback to global)
  const effectiveEmailSubject = formData.email_subject || userSettings?.email_subject_template || DEFAULT_EMAIL_SUBJECT;
  const effectiveEmailBody = formData.email_body || userSettings?.email_body_template || DEFAULT_EMAIL_BODY;
  const effectiveEmailLogoUrl =
    formData.email_logo_type === "custom" ? formData.email_logo_url :
    formData.email_logo_type === "global" ? (userSettings?.email_logo_url || "") : "";

  return {
    // State
    formData,
    groups,
    participants,
    userSettings,
    isLoadingData,
    isStarting,
    isPublishing,
    isInviting,
    showErrors,
    studyLink,
    previewLink,
    validationErrors,

    // Computed
    totalParticipants,
    estimatedCost,
    hasDuplicates,
    effectiveEmailSubject,
    effectiveEmailBody,
    effectiveEmailLogoUrl,
    defaultEmailSubject: DEFAULT_EMAIL_SUBJECT,
    defaultEmailBody: DEFAULT_EMAIL_BODY,

    // Actions
    updateFormData,
    handleStartStudy,
    handlePublish,
    handleInviteParticipants,
    addTarget,
    removeTarget,
    validateForm,
    resetEmailTemplate,
  };
}
