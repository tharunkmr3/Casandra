"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { HugeiconsIcon } from "@hugeicons/react";
import { Copy01Icon, Tick02Icon, ArrowReloadHorizontalIcon, PencilEdit01Icon } from "@hugeicons/core-free-icons";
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
import type { Study } from "@/lib/api";
import { useOverviewForm } from "./hooks";
import { ParticipantSearch } from "./components";

import { CURRENCIES, getCurrencySymbol, formatCurrency } from "@/lib/currencies";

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
];

type EndCondition = "none" | "end_date" | "min_responses" | "either";

interface OverviewTabProps {
  study: Study;
  onUpdate: () => void;
  autoStart?: boolean;
  onStartComplete?: (success: boolean) => void;
  onSectionChange?: (section: "participants" | "email" | "configuration" | "rewards") => void;
}

export function OverviewTab({ study, onUpdate, autoStart, onStartComplete, onSectionChange }: OverviewTabProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const hasAnimated = useRef(false);
  const [emailActiveView, setEmailActiveView] = useState<"preview" | "code">("preview");
  const [copiedVariable, setCopiedVariable] = useState<string | null>(null);

  // Track visible sections with IntersectionObserver
  useEffect(() => {
    if (!onSectionChange || !contentRef.current) return;

    const sections = [
      { id: "section-participants", name: "participants" as const },
      { id: "section-email", name: "email" as const },
      { id: "section-configuration", name: "configuration" as const },
      { id: "section-rewards", name: "rewards" as const },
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

  const {
    formData,
    groups,
    participants,
    userSettings,
    linkCopied,
    showErrors,
    estimatedCost,
    effectiveEmailSubject,
    effectiveEmailBody,
    effectiveEmailLogoUrl,
    defaultEmailSubject,
    defaultEmailBody,
    updateFormData,
    handleCopyLink,
    addTarget,
    removeTarget,
    resetEmailTemplate,
  } = useOverviewForm({
    study,
    onUpdate,
    autoStart,
    onStartComplete,
  });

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

  return (
    <div ref={contentRef} className="p-6 max-w-3xl mx-auto text-[13px]">
      <div className="space-y-16">
        {/* Section 1: Participants */}
        <section id="section-participants" className="animate-item scroll-mt-6">
          <div className="flex items-center justify-between mb-4 pb-3">
            <h2 className="text-base font-semibold">Participants</h2>
          </div>
          <div className="flex items-start justify-between gap-4">
            <ParticipantSearch
              groups={groups}
              participants={participants}
              selectedTargets={formData.selected_targets}
              showErrors={showErrors}
              onAddTarget={addTarget}
              onRemoveTarget={removeTarget}
            />
          </div>
        </section>

        <Separator className="my-10" />

        {/* Section 2: Invitation Template */}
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
                      return effectiveEmailBody
                        .replace(/\{\{logo_image\}\}/gi, logoImageHtml)
                        .replace(/\{\{logo_url\}\}/gi, effectiveEmailLogoUrl || "")
                        .replace(/\{\{study_name\}\}/gi, study.name || "Study Name")
                        .replace(/\{\{study_description\}\}/gi, study.goal || "Study description")
                        .replace(/\{\{study_url\}\}/gi, "#")
                        .replace(/\{\{participant_name\}\}/gi, "Participant")
                        .replace(/\{\{participant_email\}\}/gi, "participant@example.com")
                        .replace(/\{\{sender_name\}\}/gi, "The Research Team")
                        .replace(/\{\{product_name\}\}/gi, study.product?.name || "Product");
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

        <Separator className="my-10" />

        {/* Section 3: Configuration */}
        <section id="section-configuration" className="animate-item scroll-mt-6">
          <div className="flex items-center justify-between mb-4 pb-3">
            <h2 className="text-base font-semibold">Configuration</h2>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-blue-500 hover:text-blue-400 hover:bg-blue-500/10 cursor-pointer gap-1.5"
              onClick={handleCopyLink}
            >
              <HugeiconsIcon
                icon={linkCopied ? Tick02Icon : Copy01Icon}
                size={14}
                strokeWidth={2}
              />
              {linkCopied ? "Copied!" : "Copy link"}
            </Button>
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
              <div className="space-y-0.5">
                <span className={labelClassName}>Automatically end study when it reaches</span>
                <p className="text-[10px] text-muted-foreground">
                  {formData.end_condition === "none"
                    ? "Study will run until manually ended"
                    : "Study will automatically end based on selection"}
                </p>
              </div>
              <Select
                value={formData.end_condition}
                onValueChange={(value) => updateFormData("end_condition", value as EndCondition)}
              >
                <SelectTrigger className={selectTriggerClassName}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Never ends</SelectItem>
                  <SelectItem value="end_date">End Date</SelectItem>
                  <SelectItem value="min_responses">Min Responses</SelectItem>
                  <SelectItem value="either">Either</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Minimum Responses - hidden when never ends */}
            {formData.end_condition !== "none" && (
              <div className="flex items-center justify-between">
                <span className={labelClassName}>Minimum responses needed</span>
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
                  className={inputClassName}
                />
              </div>
            )}

            {/* End Date - hidden when never ends */}
            {formData.end_condition !== "none" && (
              <div className="flex items-center justify-between">
                <span className={labelClassName}>Study end date</span>
                <DatePicker
                  value={formData.end_date}
                  onChange={(date) => updateFormData("end_date", date)}
                  placeholder="Select date"
                  minDate={new Date()}
                  className="w-[160px]"
                />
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

        {/* Section 4: Rewards */}
        <section id="section-rewards" className="animate-item scroll-mt-6">
          <div className="flex items-center justify-between mb-4 pb-3">
            <h2 className="text-base font-semibold">Rewards</h2>
          </div>

          <div className="space-y-3">
            {/* Participant Reward */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <span className={labelClassName}>Participant reward</span>
                <p className="text-[10px] text-muted-foreground">
                  Set to 0 for no reward
                </p>
              </div>
              <div className="flex items-stretch">
                <div className="relative flex">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground z-10">
                    {getCurrencySymbol(formData.reward_currency)}
                  </span>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={formData.reward_amount ?? 0}
                    onChange={(e) =>
                      updateFormData(
                        "reward_amount",
                        e.target.value ? parseFloat(e.target.value) : 0
                      )
                    }
                    className={cn(inputClassName, "w-[80px] pl-6 rounded-r-none border-r-0")}
                    placeholder="0.00"
                  />
                </div>
                <Select
                  value={formData.reward_currency}
                  onValueChange={(value) => updateFormData("reward_currency", value)}
                >
                  <SelectTrigger
                    className="text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 w-[80px] h-8! rounded-l-none"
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
            {formData.reward_amount && formData.reward_amount > 0 && (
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

            {/* Total Estimated Cost */}
            <div className="flex items-center justify-between">
              <span className={labelClassName}>Total estimated cost</span>
              <span className="text-lg text-muted-foreground">
                {!formData.reward_amount || formData.reward_amount === 0
                  ? "—"
                  : formatCurrency(estimatedCost, formData.reward_currency)}
              </span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
