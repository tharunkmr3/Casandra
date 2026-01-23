"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { toast } from "sonner";
import { api, type Study, type ParticipantGroup, type Participant, type TargetAudienceMember, type UserSettings } from "@/lib/api";

type EndCondition = "end_date" | "min_responses" | "either" | "both";
type EmailLogoType = "global" | "product" | "custom";
type RecordingType = "none" | "session_replay" | "screen_recording";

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
  onStartComplete?: (success: boolean) => void;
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
              <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #fafafa; border-radius: 12px; margin-bottom: 28px;">
                <tr>
                  <td style="padding: 24px;">
                    <p style="margin: 0 0 6px 0; font-size: 11px; font-weight: 600; color: #9ca3af; text-transform: uppercase; letter-spacing: 0.05em;">Research Study</p>
                    <p style="margin: 0 0 12px 0; font-size: 17px; font-weight: 600; color: #18181b; line-height: 1.4;">{{study_name}}</p>
                    <p style="margin: 0; font-size: 14px; color: #6b7280; line-height: 1.6;">{{study_description}}</p>
                  </td>
                </tr>
              </table>
              <table width="100%" cellpadding="0" cellspacing="0">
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

export function useOverviewForm({ study, onUpdate, autoStart, onStartComplete }: UseOverviewFormProps) {
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialMount = useRef(true);

  const [groups, setGroups] = useState<ParticipantGroup[]>([]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [userSettings, setUserSettings] = useState<UserSettings | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const [formData, setFormData] = useState<ShareFormData>({
    target_responses: study.target_responses,
    end_date: study.end_date ? new Date(study.end_date) : undefined,
    end_condition: "either",
    reward_amount: study.reward_amount ?? 0,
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
    typeof window !== "undefined" ? `${window.location.origin}/preview/study/${study.id}` : "";

  const fetchData = useCallback(async () => {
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
      // Handle error
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    setFormData({
      target_responses: study.target_responses,
      end_date: study.end_date ? new Date(study.end_date) : undefined,
      end_condition: "either",
      reward_amount: study.reward_amount ?? 0,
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
    isInitialMount.current = true;
  }, [study, userSettings?.default_reward_currency]);

  const updateFormData = <K extends keyof ShareFormData>(field: K, value: ShareFormData[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const resetEmailTemplate = async () => {
    // Clear any pending auto-save
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }

    // Reset form data
    setFormData((prev) => ({
      ...prev,
      email_logo_type: "global",
      email_logo_url: "",
      email_subject: "",
      email_body: "",
    }));

    // Prevent auto-save from triggering
    isInitialMount.current = true;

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

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(studyLink);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      // Handle error
    }
  };

  const hasValidationErrors = useCallback(() => {
    if (formData.selected_targets.length === 0) return true;
    return false;
  }, [formData.selected_targets.length]);

  const autoSaveSettings = useCallback(async () => {
    try {
      await api.updateStudy(study.id, {
        target_responses: formData.target_responses || undefined,
        end_date: formData.end_date ? formData.end_date.toISOString().split("T")[0] : undefined,
        reward_amount: formData.reward_amount || undefined,
        reward_currency: formData.reward_currency,
        auto_approve_rewards: formData.auto_approve_rewards,
        ask_for_availability: formData.ask_for_availability,
        allow_anonymous_participation: formData.allow_anonymous_participation,
        recording_type: formData.recording_type,
        target_audience: formData.selected_targets,
        // Use null for empty strings to clear the field in database
        email_subject: formData.email_subject || null,
        email_body: formData.email_body || null,
        email_logo_type: formData.email_logo_type,
        email_logo_url: formData.email_logo_url || null,
      });
    } catch {
      // Handle error silently for auto-save
    }
  }, [
    study.id,
    formData.target_responses,
    formData.end_date,
    formData.reward_amount,
    formData.reward_currency,
    formData.auto_approve_rewards,
    formData.ask_for_availability,
    formData.allow_anonymous_participation,
    formData.recording_type,
    formData.selected_targets,
    formData.email_subject,
    formData.email_body,
    formData.email_logo_type,
    formData.email_logo_url,
  ]);

  // Debounced auto-save effect
  useEffect(() => {
    if (isLoadingData) return;

    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }

    autoSaveTimeoutRef.current = setTimeout(async () => {
      await autoSaveSettings();
      onUpdate();
    }, 1000);

    return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
    };
  }, [autoSaveSettings, isLoadingData, onUpdate]);

  const handleStartStudy = useCallback(async () => {
    if (hasValidationErrors()) {
      setShowErrors(true);
      onStartComplete?.(false);
      return;
    }

    setIsStarting(true);
    try {
      // Update study settings and set status to active
      await api.updateStudy(study.id, {
        target_responses: formData.target_responses || undefined,
        end_date: formData.end_date ? formData.end_date.toISOString().split("T")[0] : undefined,
        reward_amount: formData.reward_amount || undefined,
        reward_currency: formData.reward_currency,
        auto_approve_rewards: formData.auto_approve_rewards,
        ask_for_availability: formData.ask_for_availability,
        allow_anonymous_participation: formData.allow_anonymous_participation,
        recording_type: formData.recording_type,
        target_audience: formData.selected_targets,
        status: "active",
      });

      // Collect participant IDs, group IDs, and emails from selected targets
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

      // Send study invitations using the new endpoint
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
    onUpdate,
    onStartComplete,
  ]);

  // Handle autoStart prop
  useEffect(() => {
    if (autoStart && !isLoadingData && !isStarting) {
      handleStartStudy();
    }
  }, [autoStart, isLoadingData, isStarting, handleStartStudy]);

  // Calculate totals
  const totalParticipants = formData.selected_targets.reduce((sum, target) => {
    if (target.type === "group") {
      return sum + (target.count || 0);
    }
    return sum + 1;
  }, 0);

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
    linkCopied,
    showErrors,
    studyLink,

    // Computed
    totalParticipants,
    estimatedCost,
    effectiveEmailSubject,
    effectiveEmailBody,
    effectiveEmailLogoUrl,
    defaultEmailSubject: DEFAULT_EMAIL_SUBJECT,
    defaultEmailBody: DEFAULT_EMAIL_BODY,

    // Actions
    updateFormData,
    handleCopyLink,
    handleStartStudy,
    addTarget,
    removeTarget,
    resetEmailTemplate,
  };
}
