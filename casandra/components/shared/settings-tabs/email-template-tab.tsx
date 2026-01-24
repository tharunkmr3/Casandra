"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Image02Icon,
  Delete02Icon,
  Loading03Icon,
  Copy01Icon,
  Tick02Icon,
  ArrowReloadHorizontalIcon
} from "@hugeicons/core-free-icons";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { CodeEditor } from "@/components/ui/code-editor";

interface EmailTemplateTabProps {
  isOpen: boolean;
}

const inputClassName = "h-9 text-xs border-[0.5px] border-border bg-muted/40 dark:bg-white/5 w-full text-foreground";
const labelClassName = "text-xs text-muted-foreground mb-1.5 block";

const DEFAULT_SUBJECT = "{{participant_name}}, you're invited to {{study_name}}";
const DEFAULT_BODY = `<!DOCTYPE html>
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
          <!-- Header -->
          <tr>
            <td style="padding: 32px 40px 24px 40px; text-align: center;">
              {{logo_image}}
            </td>
          </tr>

          <!-- Divider -->
          <tr>
            <td style="padding: 0 40px;">
              <div style="height: 1px; background: linear-gradient(to right, transparent, #e5e7eb, transparent);"></div>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 32px 40px 40px 40px;">
              <h1 style="margin: 0 0 8px 0; font-size: 22px; font-weight: 600; color: #18181b; letter-spacing: -0.02em; line-height: 1.3;">
                You're invited to participate
              </h1>
              <p style="margin: 0 0 28px 0; font-size: 14px; color: #6b7280; line-height: 1.5;">
                Hi {{participant_name}}, we'd love your feedback.
              </p>

              <!-- Study Card -->
              <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #fafafa; border-radius: 12px; margin-bottom: 28px;">
                <tr>
                  <td style="padding: 24px;">
                    <p style="margin: 0 0 6px 0; font-size: 11px; font-weight: 600; color: #9ca3af; text-transform: uppercase; letter-spacing: 0.05em;">
                      Research Study
                    </p>
                    <p style="margin: 0 0 12px 0; font-size: 17px; font-weight: 600; color: #18181b; line-height: 1.4;">
                      {{study_name}}
                    </p>
                    <p style="margin: 0 0 16px 0; font-size: 14px; color: #6b7280; line-height: 1.6;">
                      {{study_description}}
                    </p>
                    {{reward_amount}}
                    {{end_date}}
                  </td>
                </tr>
              </table>

              <!-- CTA Button -->
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center">
                    <a href="{{study_url}}" style="display: inline-block; padding: 14px 32px; background-color: #18181b; color: #ffffff; font-size: 14px; font-weight: 500; text-decoration: none; border-radius: 10px; transition: background-color 0.2s;">
                      Begin Study →
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding: 0 40px;">
              <div style="height: 1px; background-color: #f1f5f9;"></div>
            </td>
          </tr>
          <tr>
            <td style="padding: 24px 40px 32px 40px; text-align: center;">
              <p style="margin: 0; font-size: 13px; color: #9ca3af; line-height: 1.5;">
                Sent by {{sender_name}} via {{product_name}}
              </p>
            </td>
          </tr>
        </table>

        <!-- Bottom text -->
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 520px;">
          <tr>
            <td style="padding: 24px 40px; text-align: center;">
              <p style="margin: 0; font-size: 12px; color: #9ca3af;">
                This invitation was sent to {{participant_email}}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

const TEMPLATE_VARIABLES = [
  { name: "Logo (auto)", variable: "{{logo_image}}", description: "Shows uploaded logo or product name" },
  { name: "Logo URL", variable: "{{logo_url}}" },
  { name: "Product Name", variable: "{{product_name}}" },
  { name: "Study Name", variable: "{{study_name}}" },
  { name: "Study Description", variable: "{{study_description}}" },
  { name: "Study Link", variable: "{{study_url}}" },
  { name: "Participant Name", variable: "{{participant_name}}" },
  { name: "Participant Email", variable: "{{participant_email}}" },
  { name: "Sender Name", variable: "{{sender_name}}" },
  { name: "Reward Amount", variable: "{{reward_amount}}" },
  { name: "End Date", variable: "{{end_date}}" },
  { name: "Response Goal", variable: "{{response_goal}}" },
];

export function EmailTemplateTab({ isOpen }: EmailTemplateTabProps) {
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isInitialMount = useRef(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [emailLogoUrl, setEmailLogoUrl] = useState("");
  const [emailSubject, setEmailSubject] = useState(DEFAULT_SUBJECT);
  const [emailBody, setEmailBody] = useState(DEFAULT_BODY);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [activeView, setActiveView] = useState<"preview" | "code">("preview");
  const [copiedVariable, setCopiedVariable] = useState<string | null>(null);

  useEffect(() => {
    async function loadSettings() {
      try {
        const response = await api.getUserSettings();
        if (response.success && response.data) {
          setEmailLogoUrl(response.data.email_logo_url || "");
          setEmailSubject(response.data.email_subject_template || DEFAULT_SUBJECT);
          setEmailBody(response.data.email_body_template || DEFAULT_BODY);
        }
      } catch {
        // Silently fail - show defaults
      } finally {
        setIsLoading(false);
      }
    }
    if (isOpen) {
      loadSettings();
    }
  }, [isOpen]);

  const autoSaveSettings = useCallback(async () => {
    try {
      await api.updateUserSettings({
        email_logo_url: emailLogoUrl || null,
        email_subject_template: emailSubject,
        email_body_template: emailBody,
      });
    } catch {
      // Silent fail for auto-save
    }
  }, [emailLogoUrl, emailSubject, emailBody]);

  useEffect(() => {
    if (isLoading) return;

    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }

    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }

    autoSaveTimeoutRef.current = setTimeout(() => {
      autoSaveSettings();
    }, 1000);

    return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
    };
  }, [emailLogoUrl, emailSubject, emailBody, isLoading, autoSaveSettings]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be less than 5MB");
      return;
    }

    setIsUploading(true);
    try {
      const response = await api.uploadEmailLogo(file);
      if (response.success && response.data?.url) {
        setEmailLogoUrl(response.data.url);
        toast.success("Logo uploaded successfully");
      } else {
        toast.error("Failed to upload logo");
      }
    } catch {
      toast.error("Failed to upload logo");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const handleRemoveLogo = () => {
    setEmailLogoUrl("");
  };

  const handleCopyVariable = async (variable: string) => {
    try {
      await navigator.clipboard.writeText(variable);
      setCopiedVariable(variable);
      setTimeout(() => setCopiedVariable(null), 2000);
    } catch {
      toast.error("Failed to copy");
    }
  };

  const handleResetToDefault = () => {
    setEmailLogoUrl("");
    setEmailSubject(DEFAULT_SUBJECT);
    setEmailBody(DEFAULT_BODY);
    toast.success("Template reset to default");
  };

  const renderPreviewContent = () => {
    // Generate logo_image replacement
    const logoImageHtml = emailLogoUrl
      ? `<img src="${emailLogoUrl}" alt="Acme Inc" style="max-height: 40px; max-width: 180px; object-fit: contain;" />`
      : `<span style="font-size: 15px; font-weight: 600; color: #18181b; letter-spacing: -0.01em;">Acme Inc</span>`;

    // Generate styled HTML for reward amount
    const rewardHtml = `<div style="display: inline-block; background-color: #dcfce7; color: #166534; padding: 8px 14px; border-radius: 8px; font-size: 14px; font-weight: 600; margin-bottom: 12px;">
      💰 Earn $25 for participating
    </div>`;

    // Generate styled HTML for end date
    const endDateHtml = `<p style="margin: 0; font-size: 13px; color: #ea580c; font-weight: 500;">
      ⏰ Study closes Jan 31, 2025 — participate now!
    </p>`;

    // Generate styled HTML for response goal
    const responseGoalHtml = `<p style="margin: 0; font-size: 13px; color: #6b7280;">
      Limited to 100 participants
    </p>`;

    let previewBody = emailBody
      .replace(/\{\{logo_image\}\}/gi, logoImageHtml)
      .replace(/\{\{logo_url\}\}/gi, emailLogoUrl || "")
      .replace(/\{\{study_name\}\}/gi, "Product Feedback Survey")
      .replace(/\{\{study_description\}\}/gi, "We'd love to hear your thoughts on our latest features and how we can improve your experience.")
      .replace(/\{\{study_url\}\}/gi, "#")
      .replace(/\{\{participant_name\}\}/gi, "Alex")
      .replace(/\{\{participant_email\}\}/gi, "alex@example.com")
      .replace(/\{\{sender_name\}\}/gi, "The Research Team")
      .replace(/\{\{product_name\}\}/gi, "Acme Inc")
      .replace(/\{\{reward_amount\}\}/gi, rewardHtml)
      .replace(/\{\{end_date\}\}/gi, endDateHtml)
      .replace(/\{\{response_goal\}\}/gi, responseGoalHtml);

    return previewBody;
  };

  const hasCustomizations = emailLogoUrl !== "" || emailSubject !== DEFAULT_SUBJECT || emailBody !== DEFAULT_BODY;

  return (
    <div className="space-y-6 w-full max-w-full">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-sm font-medium mb-1">Email Template</h3>
          <p className="text-xs text-muted-foreground">
            Customize the default email template sent to participants when they are invited to studies.
          </p>
        </div>
        {hasCustomizations && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground shrink-0"
                onClick={handleResetToDefault}
              >
                <HugeiconsIcon icon={ArrowReloadHorizontalIcon} size={14} className="mr-1.5" />
                Reset
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Reset to default template</p>
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      {/* Logo Upload Section */}
      <div>
        <label className={labelClassName}>Email Logo</label>
        <div className="flex items-center gap-3">
          {emailLogoUrl ? (
            <div className="relative group">
              <div className="w-16 h-16 rounded-lg border-[0.5px] border-border bg-white dark:bg-zinc-900 flex items-center justify-center overflow-hidden">
                <img
                  src={emailLogoUrl}
                  alt="Email logo"
                  className="max-w-full max-h-full object-contain"
                />
              </div>
              <button
                onClick={handleRemoveLogo}
                className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
              >
                <HugeiconsIcon icon={Delete02Icon} size={12} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className={cn(
                "w-16 h-16 rounded-lg border-[0.5px] border-dashed border-border",
                "bg-muted/40 dark:bg-white/5 flex items-center justify-center",
                "hover:bg-muted/60 dark:hover:bg-white/10 transition-colors cursor-pointer",
                "disabled:opacity-50 disabled:cursor-not-allowed"
              )}
            >
              {isUploading ? (
                <HugeiconsIcon icon={Loading03Icon} size={20} className="text-muted-foreground animate-spin" />
              ) : (
                <HugeiconsIcon icon={Image02Icon} size={20} className="text-muted-foreground" />
              )}
            </button>
          )}
          <div className="flex-1">
            <p className="text-xs text-foreground">
              {emailLogoUrl ? "Logo uploaded" : "Upload a logo"}
            </p>
            <p className="text-[10px] text-muted-foreground mt-0.5">
              Recommended: 200×50px, PNG or SVG
            </p>
          </div>
          {emailLogoUrl && (
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
            >
              Replace
            </Button>
          )}
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleLogoUpload}
          className="hidden"
        />
      </div>

      {/* Email Subject */}
      <div>
        <label className={labelClassName}>Email Subject</label>
        <Input
          value={emailSubject}
          onChange={(e) => setEmailSubject(e.target.value)}
          placeholder="Enter email subject"
          className={inputClassName}
        />
      </div>

      {/* Email Body */}
      <div className="w-full overflow-hidden border-[0.5px] border-border rounded-lg">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 bg-foreground/5 border-b border-border">
          <p className="text-xs font-medium text-foreground">Email Body</p>
          <Tabs value={activeView} onValueChange={(v) => setActiveView(v as "preview" | "code")}>
            <TabsList className="p-0.5">
              <TabsTrigger value="preview" className=" px-2 text-[10px]">Preview</TabsTrigger>
              <TabsTrigger value="code" className="px-2 text-[10px]">Code</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {activeView === "preview" ? (
          <div
            className={cn(
              "bg-neutral-100 dark:bg-zinc-800 min-h-[350px] max-h-[500px] overflow-auto p-4"
            )}
          >
            <div dangerouslySetInnerHTML={{ __html: renderPreviewContent() }} />
          </div>
        ) : (
          <div className="w-full overflow-hidden">
            <CodeEditor
              value={emailBody}
              onChange={setEmailBody}
              language="markup"
              placeholder="Enter HTML email body"
              minHeight="350px"
              maxHeight="500px"
            />
          </div>
        )}
      </div>

      {/* Template Variables */}
      <div className="border-[0.5px] border-border rounded-lg overflow-hidden">
        <div className="px-3 py-2 bg-muted/30 border-b border-border">
          <p className="text-xs font-medium text-foreground">Template Variables</p>
        </div>
        <div className="divide-y divide-border">
          {TEMPLATE_VARIABLES.map((item) => (
            <div
              key={item.variable}
              className="flex items-center justify-between px-3 py-2 hover:bg-muted/20 transition-colors"
            >
              <span className="text-xs text-muted-foreground">{item.name}</span>
              <div className="flex items-center gap-2">
                <code className="text-[11px] bg-muted px-2 py-1 rounded font-mono text-foreground">
                  {item.variable}
                </code>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => handleCopyVariable(item.variable)}
                      className="w-7 h-7 flex items-center justify-center rounded hover:bg-muted transition-colors cursor-pointer"
                    >
                      <HugeiconsIcon
                        icon={copiedVariable === item.variable ? Tick02Icon : Copy01Icon}
                        size={14}
                        className={cn(
                          "transition-colors",
                          copiedVariable === item.variable ? "text-green-500" : "text-muted-foreground"
                        )}
                      />
                    </button>
                  </TooltipTrigger>
                  <TooltipContent side="left">
                    <p>{copiedVariable === item.variable ? "Copied!" : "Copy variable"}</p>
                  </TooltipContent>
                </Tooltip>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
