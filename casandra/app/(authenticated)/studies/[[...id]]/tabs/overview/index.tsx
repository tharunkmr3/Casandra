"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import { Copy01Icon, Tick02Icon, ArrowReloadHorizontalIcon, PencilEdit01Icon, UserMultiple02Icon, SquareLock02Icon, SquareUnlock02Icon } from "@hugeicons/core-free-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { DatePicker } from "@/components/ui/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CodeEditor } from "@/components/ui/code-editor";
import { cn } from "@/lib/utils";
import { api, type Study, type Participant } from "@/lib/api";
import { useOverviewForm } from "./hooks";
import { ParticipantSearch } from "./components";
import { AddParticipantPanel } from "@/components/participants/add-participant-panel";

import { CURRENCIES, getCurrencySymbol } from "@/lib/currencies";

type EmailLogoType = "global" | "product" | "custom";

const TEMPLATE_VARIABLES = [
  { name: "Logo (auto)", variable: "{{logo_image}}" },
  { name: "Logo URL", variable: "{{logo_url}}" },
  { name: "Product Name", variable: "{{product_name}}" },
  { name: "Study Name", variable: "{{study_name}}" },
  { name: "Study Description", variable: "{{study_description}}" },
  { name: "Study Link", variable: "{{study_url}}" },
  { name: "Participant Name", variable: "{{participant_name}}" },
  { name: "Sender Name", variable: "{{sender_name}}" },
  { name: "Reward Amount", variable: "{{reward_amount}}" },
  { name: "End Date", variable: "{{end_date}}" },
  { name: "Response Goal", variable: "{{response_goal}}" },
];

type EndCondition = "none" | "end_date" | "min_responses" | "either";

interface OverviewTabProps {
  study: Study;
  onUpdate: () => void;
  autoStart?: boolean;
  autoPublish?: boolean;
  autoInviteAll?: boolean;
  autoInviteNew?: boolean;
  onStartComplete?: (success: boolean) => void;
  onPublishComplete?: (success: boolean) => void;
  onInviteComplete?: (success: boolean) => void;
  onSectionChange?: (section: "participants" | "email" | "configuration" | "rewards") => void;
  onEstimatedCostChange?: (cost: number) => void;
  onHasChangesChange?: (hasChanges: boolean) => void;
  onHasNewParticipantsChange?: (hasNew: boolean) => void;
  onAnonymousAccessChange?: (isAnonymous: boolean) => void;
}

export function OverviewTab({
  study,
  onUpdate,
  autoStart,
  autoPublish,
  autoInviteAll,
  autoInviteNew,
  onStartComplete,
  onPublishComplete,
  onInviteComplete,
  onSectionChange,
  onEstimatedCostChange,
  onHasChangesChange,
  onHasNewParticipantsChange,
  onAnonymousAccessChange,
}: OverviewTabProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);
  const [emailActiveView, setEmailActiveView] = useState<"preview" | "code">("preview");
  const [copiedVariable, setCopiedVariable] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<"study" | "preview" | null>(null);

  // Add participant panel state
  const [showAddParticipantPanel, setShowAddParticipantPanel] = useState(false);
  const [existingParticipants, setExistingParticipants] = useState<Participant[]>([]);
  const [pendingEmail, setPendingEmail] = useState<string>("");

  // Fetch existing participants when panel opens
  const fetchExistingParticipants = useCallback(async () => {
    try {
      const response = await api.getParticipants({ limit: 500 });
      if (response.success && response.data) {
        setExistingParticipants(response.data.items);
      }
    } catch {
      // Handle error silently
    }
  }, []);

  // Handle adding new email - opens the add participant panel
  const handleAddNewEmail = (email: string) => {
    setPendingEmail(email);
    fetchExistingParticipants();
    setShowAddParticipantPanel(true);
  };

  // Handle successful participant creation
  const handleParticipantSuccess = async () => {
    // Fetch the newly created participant and add to targets
    try {
      const response = await api.getParticipants({ limit: 500 });
      if (response.success && response.data && pendingEmail) {
        const newParticipant = response.data.items.find(
          (p) => p.email.toLowerCase() === pendingEmail.toLowerCase()
        );
        if (newParticipant) {
          addTarget({
            id: newParticipant.id,
            type: "participant",
            name: newParticipant.full_name || newParticipant.email,
            email: newParticipant.email,
          });
        }
      }
    } catch {
      // Handle error silently
    }
    setShowAddParticipantPanel(false);
    setPendingEmail("");
  };

  // Track visible sections with IntersectionObserver
  useEffect(() => {
    if (!onSectionChange || !contentRef.current) return;

    const sections = [
      { id: "section-participants", name: "participants" as const },
      { id: "section-configuration", name: "configuration" as const },
      { id: "section-rewards", name: "rewards" as const },
      { id: "section-email", name: "email" as const },
    ];

    const observerCallback: IntersectionObserverCallback = (entries) => {
      // Find the entry that is most visible
      const visibleEntry = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

      if (visibleEntry) {
        const sectionName = sections.find((s) => s.id === visibleEntry.target.id)?.name;
        if (sectionName) {
          onSectionChange(sectionName);
        }
      }
    };

    const observer = new IntersectionObserver(observerCallback, {
      root: contentRef.current?.parentElement,
      rootMargin: "-20% 0px -60% 0px",
      threshold: [0, 0.25, 0.5, 0.75, 1],
    });

    sections.forEach(({ id }) => {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    });

    return () => observer.disconnect();
  }, [onSectionChange]);

  const handleCopyVariable = async (variable: string) => {
    try {
      await navigator.clipboard.writeText(variable);
      setCopiedVariable(variable);
      setTimeout(() => setCopiedVariable(null), 2000);
    } catch {
      // Silent fail
    }
  };

  const handleCopyUrl = async (url: string, type: "study" | "preview") => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(type);
      setTimeout(() => setCopiedUrl(null), 2000);
    } catch {
      // Silent fail
    }
  };

  const {
    formData,
    groups,
    participants,
    userSettings,
    showErrors,
    studyLink,
    previewLink,
    totalParticipants,
    estimatedCost,
    hasDuplicates,
    effectiveEmailSubject,
    effectiveEmailBody,
    effectiveEmailLogoUrl,
    defaultEmailSubject,
    defaultEmailBody,
    validationErrors,
    updateFormData,
    addTarget,
    removeTarget,
    resetEmailTemplate,
  } = useOverviewForm({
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
  });

  // Report estimated cost to parent
  useEffect(() => {
    onEstimatedCostChange?.(estimatedCost);
  }, [estimatedCost, onEstimatedCostChange]);

  const hasEmailCustomizations = formData.email_logo_type !== "global" || formData.email_logo_url || formData.email_subject || formData.email_body;

  useEffect(() => {
    if (!hasAnimated.current && contentRef.current) {
      hasAnimated.current = true;
      const items = contentRef.current.querySelectorAll(".animate-item");
      gsap.fromTo(
        items,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.4,
          stagger: 0.06,
          ease: "power3.out",
        }
      );
    }
  }, []);

  const inputClassName =
    "h-8 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 w-[160px] text-foreground [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none";
  const selectTriggerClassName =
    "h-8 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 w-[160px]";
  const labelClassName = "text-muted-foreground";

  const isRewardsLocked = !!study.first_published_at;

  return (
    <div ref={contentRef} className="p-6 max-w-3xl mx-auto text-[13px]">
      <div className="space-y-16">
        {/* Section 1: Participants & URLs */}
        <section id="section-participants" className="animate-item scroll-mt-6 relative z-20">
          <div className="flex items-center justify-between mb-4 pb-3">
            <h2 className="text-base font-semibold">Access & Participants</h2>
          </div>

          <div className="space-y-4">
            {/* URLs with Access Controls */}
            <div className="space-y-3">
              {/* Test URL */}
              <div className="p-3 rounded-lg bg-muted/40 dark:bg-white/5 border-[0.5px] border-border space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-orange-500" />
                    <span className="text-xs font-medium">Test URL</span>
                  </div>
                  <span className="text-xs text-muted-foreground">Anyone with URL</span>
                </div>
                <div className="flex items-center gap-2">
                  <p className="flex-1 text-xs font-mono text-muted-foreground truncate">{previewLink}</p>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        onClick={() => handleCopyUrl(previewLink, "preview")}
                        className="w-7 h-7 flex items-center justify-center rounded hover:bg-muted transition-colors cursor-pointer shrink-0"
                      >
                        <HugeiconsIcon
                          icon={copiedUrl === "preview" ? Tick02Icon : Copy01Icon}
                          size={14}
                          className={cn(
                            "transition-colors",
                            copiedUrl === "preview" ? "text-green-500" : "text-muted-foreground"
                          )}
                        />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="left">
                      <p>{copiedUrl === "preview" ? "Copied!" : "Copy URL"}</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
                <p className="text-[10px] text-muted-foreground">Responses from test URL are not included in insights.</p>
              </div>

              {/* Live URL */}
              <div className="p-3 rounded-lg bg-muted/40 dark:bg-white/5 border-[0.5px] border-border space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-green-500" />
                    <span className="text-xs font-medium">Live URL</span>
                  </div>
                  <Select
                    value={formData.allow_anonymous_participation ? "anyone" : "invited"}
                    onValueChange={(value) => updateFormData("allow_anonymous_participation", value === "anyone")}
                  >
                    <SelectTrigger className="w-[140px] h-7 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="anyone">Anyone with URL</SelectItem>
                      <SelectItem value="invited">Only Invited</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2">
                  <p className="flex-1 text-xs font-mono text-muted-foreground truncate">{studyLink}</p>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        onClick={() => handleCopyUrl(studyLink, "study")}
                        className="w-7 h-7 flex items-center justify-center rounded hover:bg-muted transition-colors cursor-pointer shrink-0"
                      >
                        <HugeiconsIcon
                          icon={copiedUrl === "study" ? Tick02Icon : Copy01Icon}
                          size={14}
                          className={cn(
                            "transition-colors",
                            copiedUrl === "study" ? "text-green-500" : "text-muted-foreground"
                          )}
                        />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="left">
                      <p>{copiedUrl === "study" ? "Copied!" : "Copy URL"}</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
              </div>
            </div>

            {/* Participants Section - shown when "Only Invited" is selected */}
            {!formData.allow_anonymous_participation && (
              <div className="pt-3 border-t border-border/50">
                <div className="flex items-center gap-2 mb-3">
                  <HugeiconsIcon icon={UserMultiple02Icon} size={14} className="text-muted-foreground" />
                  <span className="text-xs font-medium">Invited Participants</span>
                </div>
                <ParticipantSearch
                  groups={groups}
                  participants={participants}
                  selectedTargets={formData.selected_targets}
                  showErrors={showErrors}
                  onAddTarget={addTarget}
                  onRemoveTarget={removeTarget}
                  onAddNewEmail={handleAddNewEmail}
                  totalUniqueParticipants={totalParticipants}
                  hasDuplicates={hasDuplicates}
                />
              </div>
            )}
          </div>
        </section>

        <Separator className="my-10" />

        {/* Section 2: Configuration */}
        <section id="section-configuration" className="animate-item scroll-mt-6 relative z-10">
          <div className="flex items-center justify-between mb-4 pb-3">
            <h2 className="text-base font-semibold">Configuration</h2>
          </div>

          <div className="space-y-3">
            {/* Session Recording */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <span className={labelClassName}>Session recording</span>
                <p className="text-[10px] text-muted-foreground">
                  {formData.recording_type === "session_replay"
                    ? "Captures interactions automatically (DOM, clicks, scrolls)"
                    : formData.recording_type === "screen_recording"
                    ? "Records the screen (requires participant permission)"
                    : "No recording"}
                </p>
              </div>
              <Select
                value={formData.recording_type}
                onValueChange={(value) => updateFormData("recording_type", value as "none" | "session_replay" | "screen_recording")}
              >
                <SelectTrigger className={selectTriggerClassName}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="session_replay">Session Replay</SelectItem>
                  <SelectItem value="screen_recording">Screen Recording</SelectItem>
                  <SelectItem value="none">None</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* End Condition */}
            <div className="flex items-center justify-between">
              <span className={labelClassName}>Unpublish the study when</span>
              <Select
                value={formData.end_condition}
                onValueChange={(value) => updateFormData("end_condition", value as EndCondition)}
              >
                <SelectTrigger className={selectTriggerClassName}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Manually</SelectItem>
                  <SelectItem value="end_date">By date</SelectItem>
                  <SelectItem value="min_responses">By response count</SelectItem>
                  <SelectItem value="either">One of the above</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Response Goal - shown for min_responses or either */}
            {(formData.end_condition === "min_responses" || formData.end_condition === "either") && (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className={labelClassName}>Response goal</span>
                  <div className="flex items-center gap-2">
                    {/* Show current progress */}
                    {study.total_responses !== undefined && study.total_responses > 0 && (
                      <span className={cn(
                        "text-xs",
                        formData.target_responses && study.total_responses >= formData.target_responses
                          ? "text-green-600 dark:text-green-400 font-medium"
                          : "text-muted-foreground"
                      )}>
                        {study.total_responses}{formData.target_responses ? `/${formData.target_responses}` : ""} collected
                      </span>
                    )}
                    <Input
                      type="number"
                      min="1"
                      value={formData.target_responses || ""}
                      onChange={(e) =>
                        updateFormData(
                          "target_responses",
                          e.target.value ? parseInt(e.target.value) : null
                        )
                      }
                      placeholder="e.g., 50"
                      className={cn(
                        inputClassName,
                        validationErrors.target_responses && "border-red-500 focus-visible:ring-red-500"
                      )}
                    />
                  </div>
                </div>
                {validationErrors.target_responses && (
                  <p className="text-xs text-red-500 text-right">{validationErrors.target_responses}</p>
                )}
              </div>
            )}

            {/* End Date - shown for end_date or either */}
            {(formData.end_condition === "end_date" || formData.end_condition === "either") && (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className={labelClassName}>End date</span>
                  <DatePicker
                    value={formData.end_date}
                    onChange={(date) => updateFormData("end_date", date)}
                    placeholder="Select date"
                    minDate={new Date()}
                    className={cn(
                      "w-[160px]",
                      validationErrors.end_date && "[&>button]:border-red-500"
                    )}
                  />
                </div>
                {validationErrors.end_date && (
                  <p className="text-xs text-red-500 text-right">{validationErrors.end_date}</p>
                )}
              </div>
            )}

            {/* Ask for Availability */}
            <div className="flex items-center justify-between">
              <span className={labelClassName}>Ask for interview availability</span>
              <Switch
                checked={formData.ask_for_availability}
                onCheckedChange={(checked) => updateFormData("ask_for_availability", checked)}
                className="cursor-pointer"
              />
            </div>

            {/* Allow Anonymous Participation */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <span className={labelClassName}>Allow anonymous participation</span>
                <p className="text-[10px] text-muted-foreground">
                  When enabled, anyone with the link can take this study
                </p>
              </div>
              <Switch
                checked={formData.allow_anonymous_participation}
                onCheckedChange={(checked) => updateFormData("allow_anonymous_participation", checked)}
                className="cursor-pointer"
              />
            </div>
          </div>
        </section>

        <Separator className="my-10" />

        {/* Section 3: Rewards */}
        <section id="section-rewards" className="animate-item scroll-mt-6">
          <div className="flex items-center justify-between mb-4 pb-3">
            <h2 className="text-base font-semibold">Rewards</h2>
          </div>

          <div className="space-y-3">
            {/* Locked rewards notice */}
            {isRewardsLocked && (
              <div className="px-3 py-2 bg-muted/50 border-[0.5px] border-border rounded-md">
                <p className="text-xs text-muted-foreground">
                  Reward amount is locked after first publish. This ensures consistency for all participants.
                </p>
              </div>
            )}

            {/* Participant Reward */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <span className={labelClassName}>Participant reward</span>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="cursor-default">
                        <HugeiconsIcon
                          icon={isRewardsLocked ? SquareLock02Icon : SquareUnlock02Icon}
                          size={14}
                          className={cn(
                            "transition-colors",
                            isRewardsLocked ? "text-orange-500" : "text-muted-foreground/50"
                          )}
                        />
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>
                      <p>{isRewardsLocked ? "Locked after first publish" : "Editable until first publish"}</p>
                    </TooltipContent>
                  </Tooltip>
                </div>
                <p className="text-[10px] text-muted-foreground">
                  Set to 0 for no reward
                </p>
              </div>
              <div className="flex items-stretch">
                <div className="relative flex">
                  <span className={cn(
                    "absolute left-2.5 top-1/2 -translate-y-1/2 text-xs z-10",
                    isRewardsLocked ? "text-muted-foreground/50" : "text-muted-foreground"
                  )}>
                    {getCurrencySymbol(formData.reward_currency)}
                  </span>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.reward_amount && formData.reward_amount > 0 ? formData.reward_amount : ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      const num = val === "" ? 0 : parseFloat(val);
                      updateFormData("reward_amount", num);
                    }}
                    className={cn(inputClassName, "w-[80px] pl-6 rounded-r-none border-r-0")}
                    placeholder="0"
                    disabled={isRewardsLocked}
                  />
                </div>
                <Select
                  value={formData.reward_currency}
                  onValueChange={(value) => updateFormData("reward_currency", value)}
                  disabled={isRewardsLocked}
                >
                  <SelectTrigger
                    className={cn(
                      "text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 w-[80px] h-8! rounded-l-none",
                      isRewardsLocked && "opacity-50 cursor-not-allowed"
                    )}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px]">
                    {CURRENCIES.map((currency) => (
                      <SelectItem key={currency.code} value={currency.code}>
                        {currency.code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Auto-approve Rewards */}
            {formData.reward_amount !== null && formData.reward_amount > 0 && (
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <span className={labelClassName}>Auto-approve rewards</span>
                  <p className="text-[10px] text-muted-foreground">
                    Automatically approve rewards when participant completes the study
                  </p>
                </div>
                <Switch
                  checked={formData.auto_approve_rewards}
                  onCheckedChange={(checked) => updateFormData("auto_approve_rewards", checked)}
                  className="cursor-pointer"
                />
              </div>
            )}
          </div>
        </section>

        <Separator className="my-10" />

        {/* Section 4: Invitation Template */}
        <section id="section-email" className="animate-item scroll-mt-6">
          <div className="flex items-center justify-between mb-4 pb-3">
            <div>
              <h2 className="text-base font-semibold">Invitation Template</h2>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                Customize the invitation email for this study. Leave empty to use your global template.
              </p>
            </div>
            {hasEmailCustomizations && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground shrink-0"
                    onClick={resetEmailTemplate}
                  >
                    <HugeiconsIcon icon={ArrowReloadHorizontalIcon} size={14} className="mr-1.5" />
                    Reset
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Reset to global template</p>
                </TooltipContent>
              </Tooltip>
            )}
          </div>

          <div className="space-y-3">
            {/* Logo Type */}
            <div className="flex items-center justify-between">
              <span className={labelClassName}>Logo source</span>
              <Select
                value={formData.email_logo_type}
                onValueChange={(value) => updateFormData("email_logo_type", value as EmailLogoType)}
              >
                <SelectTrigger className={selectTriggerClassName}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="global">Global (from Settings)</SelectItem>
                  <SelectItem value="product">Product Logo</SelectItem>
                  <SelectItem value="custom">Custom URL</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Custom Logo URL */}
            {formData.email_logo_type === "custom" && (
              <div className="flex items-center justify-between">
                <span className={labelClassName}>Logo URL</span>
                <Input
                  value={formData.email_logo_url}
                  onChange={(e) => updateFormData("email_logo_url", e.target.value)}
                  placeholder="https://example.com/logo.png"
                  className={cn(inputClassName, "w-[240px]")}
                />
              </div>
            )}

            {/* Email Subject */}
            <div className="space-y-1.5">
              <span className={labelClassName}>Subject line</span>
              <Input
                value={formData.email_subject}
                onChange={(e) => updateFormData("email_subject", e.target.value)}
                placeholder={defaultEmailSubject}
                className={cn(inputClassName, "w-full")}
              />
            </div>

            {/* Email Body */}
            <div className="border-[0.5px] border-border rounded-lg overflow-hidden">
              <div className="flex items-center justify-between px-3 py-2 bg-foreground/10 border-b border-border">
                <p className="text-[10px] font-medium text-foreground">Email Body</p>
                <Tabs value={emailActiveView} onValueChange={(v) => setEmailActiveView(v as "preview" | "code")}>
                  <TabsList className="p-0.5">
                    <TabsTrigger value="preview" className="px-2 text-[10px]">Preview</TabsTrigger>
                    <TabsTrigger value="code" className="px-2 text-[10px]">Code</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              {emailActiveView === "preview" ? (
                <div
                  className={cn(
                    "bg-neutral-100 dark:bg-zinc-800 min-h-[300px] max-h-[450px] overflow-auto p-3"
                  )}
                  dangerouslySetInnerHTML={{
                    __html: (() => {
                      const logoImageHtml = effectiveEmailLogoUrl
                        ? `<img src="${effectiveEmailLogoUrl}" alt="${study.product?.name || "Product"}" style="max-height: 40px; max-width: 180px; object-fit: contain;" />`
                        : `<span style="font-size: 15px; font-weight: 600; color: #18181b; letter-spacing: -0.01em;">${study.product?.name || "Product"}</span>`;

                      // Format reward amount as styled HTML block
                      const rewardHtml = formData.reward_amount && formData.reward_amount > 0
                        ? `<table width="100%" cellpadding="0" cellspacing="0" style="background-color: #ecfdf5; border-radius: 12px; margin-bottom: 16px; border: 1px solid #d1fae5;">
                            <tr>
                              <td style="padding: 16px 20px;">
                                <table width="100%" cellpadding="0" cellspacing="0">
                                  <tr>
                                    <td style="vertical-align: middle;">
                                      <p style="margin: 0; font-size: 15px; font-weight: 600; color: #065f46;">🎁 Earn ${getCurrencySymbol(formData.reward_currency)}${formData.reward_amount.toFixed(2)}</p>
                                      <p style="margin: 4px 0 0 0; font-size: 13px; color: #047857;">Complete this study to receive your reward</p>
                                    </td>
                                  </tr>
                                </table>
                              </td>
                            </tr>
                          </table>`
                        : "";

                      // Format end date as urgency message
                      const endDateHtml = formData.end_date
                        ? `<p style="margin: 0 0 8px 0; font-size: 13px; color: #dc2626; text-align: center;">⏰ Study closes on ${formData.end_date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} — participate before it ends!</p>`
                        : "";

                      // Format response goal as scarcity message
                      const responseGoalHtml = formData.target_responses
                        ? `<p style="margin: 0 0 8px 0; font-size: 13px; color: #7c3aed; text-align: center;">📊 Limited to ${formData.target_responses} responses — secure your spot now!</p>`
                        : "";

                      return effectiveEmailBody
                        .replace(/\{\{logo_image\}\}/gi, logoImageHtml)
                        .replace(/\{\{logo_url\}\}/gi, effectiveEmailLogoUrl || "")
                        .replace(/\{\{study_name\}\}/gi, study.name || "Study Name")
                        .replace(/\{\{study_description\}\}/gi, study.goal || "Study description")
                        .replace(/\{\{study_url\}\}/gi, "#")
                        .replace(/\{\{participant_name\}\}/gi, "Participant")
                        .replace(/\{\{participant_email\}\}/gi, "participant@example.com")
                        .replace(/\{\{sender_name\}\}/gi, "The Research Team")
                        .replace(/\{\{product_name\}\}/gi, study.product?.name || "Product")
                        .replace(/\{\{reward_amount\}\}/gi, rewardHtml)
                        .replace(/\{\{end_date\}\}/gi, endDateHtml)
                        .replace(/\{\{response_goal\}\}/gi, responseGoalHtml);
                    })()
                  }}
                />
              ) : (
                <div className="relative">
                  {!formData.email_body && (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#1e1e1e] dark:bg-[#0d0d0d] z-10">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs gap-1.5 cursor-pointer"
                        onClick={() => updateFormData("email_body", effectiveEmailBody)}
                      >
                        <HugeiconsIcon icon={PencilEdit01Icon} size={14} />
                        Copy template to edit
                      </Button>
                    </div>
                  )}
                  <CodeEditor
                    value={formData.email_body || ""}
                    onChange={(value) => updateFormData("email_body", value)}
                    language="markup"
                    placeholder="Click 'Copy template to edit' to customize the email template"
                    minHeight="300px"
                    maxHeight="450px"
                  />
                </div>
              )}
            </div>

            {/* Template Variables */}
            <div className="border-[0.5px] border-border rounded-lg overflow-hidden">
              <div className="px-3 py-2 bg-muted/30 border-b border-border">
                <p className="text-[10px] font-medium text-foreground">Template Variables</p>
              </div>
              <div className="divide-y divide-border">
                {TEMPLATE_VARIABLES.map((item) => (
                  <div
                    key={item.variable}
                    className="flex items-center justify-between px-3 py-1.5 hover:bg-muted/20 transition-colors"
                  >
                    <span className="text-[10px] text-muted-foreground">{item.name}</span>
                    <div className="flex items-center gap-1.5">
                      <code className="text-[10px] bg-muted px-1.5 py-0.5 rounded font-mono text-foreground">
                        {item.variable}
                      </code>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            onClick={() => handleCopyVariable(item.variable)}
                            className="w-6 h-6 flex items-center justify-center rounded hover:bg-muted transition-colors cursor-pointer"
                          >
                            <HugeiconsIcon
                              icon={copiedVariable === item.variable ? Tick02Icon : Copy01Icon}
                              size={12}
                              className={cn(
                                "transition-colors",
                                copiedVariable === item.variable ? "text-green-500" : "text-muted-foreground"
                              )}
                            />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="left">
                          <p>{copiedVariable === item.variable ? "Copied!" : "Copy"}</p>
                        </TooltipContent>
                      </Tooltip>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Add Participant Panel - Fixed position to appear on top of configuration panel */}
      {showAddParticipantPanel && (
        <div className="fixed inset-0 z-[250] flex">
          <div
            className="flex-1 bg-black/50"
            onClick={() => {
              setShowAddParticipantPanel(false);
              setPendingEmail("");
            }}
          />
          <AddParticipantPanel
            isOpen={showAddParticipantPanel}
            onClose={() => {
              setShowAddParticipantPanel(false);
              setPendingEmail("");
            }}
            onSuccess={handleParticipantSuccess}
            groups={groups}
            existingParticipants={existingParticipants}
            initialEmail={pendingEmail}
          />
        </div>
      )}
    </div>
  );
}
