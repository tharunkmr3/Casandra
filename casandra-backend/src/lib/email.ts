import { Resend } from "resend";
import crypto from "crypto";

// Initialize Resend only if key is available
const resendKey = process.env.RESEND_API_KEY;
const resend = resendKey ? new Resend(resendKey) : null;

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || "Casandra <onboarding@resend.dev>";

export interface SendInvitationResult {
  success: boolean;
  error?: string;
  emailId?: string;
}

export interface EmailTemplateOptions {
  subject?: string;
  body?: string;
  logoType?: "global" | "product" | "custom";
  logoUrl?: string;
  senderName?: string;
}

export interface EmailTemplateVariables {
  study_name: string;
  study_description?: string;
  study_url: string;
  participant_name: string;
  participant_email: string;
  sender_name: string;
  product_name: string;
  logo_url?: string;
  reward_amount?: string;
  end_date?: string;
  response_goal?: string;
}

/**
 * Replace template variables in a string
 * Supports {{variable_name}} syntax
 */
export function replaceTemplateVariables(
  template: string,
  variables: EmailTemplateVariables
): string {
  let result = template;

  // Replace all known variables
  result = result.replace(/\{\{study_name\}\}/gi, variables.study_name);
  result = result.replace(/\{\{study_description\}\}/gi, variables.study_description || "");
  result = result.replace(/\{\{study_url\}\}/gi, variables.study_url);
  result = result.replace(/\{\{participant_name\}\}/gi, variables.participant_name);
  result = result.replace(/\{\{participant_email\}\}/gi, variables.participant_email);
  result = result.replace(/\{\{sender_name\}\}/gi, variables.sender_name);
  result = result.replace(/\{\{product_name\}\}/gi, variables.product_name);
  result = result.replace(/\{\{logo_url\}\}/gi, variables.logo_url || "");

  // Replace {{logo_image}} with an img tag or product name fallback
  const logoImageHtml = variables.logo_url
    ? `<img src="${variables.logo_url}" alt="${variables.product_name}" style="max-height: 40px; max-width: 180px; object-fit: contain;" />`
    : `<span style="font-size: 15px; font-weight: 600; color: #18181b; letter-spacing: -0.01em;">${variables.product_name}</span>`;
  result = result.replace(/\{\{logo_image\}\}/gi, logoImageHtml);

  // Replace {{reward_amount}} with styled reward block or empty string
  const rewardHtml = variables.reward_amount
    ? `<table width="100%" cellpadding="0" cellspacing="0" style="background-color: #ecfdf5; border-radius: 12px; margin-bottom: 16px; border: 1px solid #d1fae5;">
        <tr>
          <td style="padding: 16px 20px;">
            <p style="margin: 0; font-size: 15px; font-weight: 600; color: #065f46;">🎁 Earn ${variables.reward_amount}</p>
            <p style="margin: 4px 0 0 0; font-size: 13px; color: #047857;">Complete this study to receive your reward</p>
          </td>
        </tr>
      </table>`
    : "";
  result = result.replace(/\{\{reward_amount\}\}/gi, rewardHtml);

  // Replace {{end_date}} with urgency message or empty string
  const endDateHtml = variables.end_date
    ? `<p style="margin: 0 0 8px 0; font-size: 13px; color: #dc2626; text-align: center;">⏰ Study closes on ${variables.end_date} — participate before it ends!</p>`
    : "";
  result = result.replace(/\{\{end_date\}\}/gi, endDateHtml);

  // Replace {{response_goal}} with scarcity message or empty string
  const responseGoalHtml = variables.response_goal
    ? `<p style="margin: 0 0 8px 0; font-size: 13px; color: #7c3aed; text-align: center;">📊 Limited to ${variables.response_goal} — secure your spot now!</p>`
    : "";
  result = result.replace(/\{\{response_goal\}\}/gi, responseGoalHtml);

  return result;
}

/**
 * Build the email HTML with custom or default template
 */
export function buildEmailHtml(
  body: string,
  logoUrl: string | null,
  recipientEmail: string,
  studyUrl: string
): string {
  const logoHtml = logoUrl
    ? `<img src="${logoUrl}" alt="Logo" style="max-height: 48px; max-width: 200px; object-fit: contain;" />`
    : `<div style="display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; background-color: #18181b; border-radius: 10px;">
        <span style="color: #ffffff; font-size: 20px; font-weight: 600;">C</span>
      </div>`;

  return `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
  </head>
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5; margin: 0; padding: 40px 20px;">
    <div style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; padding: 40px; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);">
      <!-- Logo -->
      <div style="text-align: center; margin-bottom: 32px;">
        ${logoHtml}
      </div>

      <!-- Body Content -->
      <div style="margin-bottom: 24px; color: #18181b; font-size: 16px; line-height: 1.6;">
        ${body}
      </div>

      <!-- Alternative Link -->
      <div style="margin-bottom: 24px;">
        <p style="margin: 0; color: #a1a1aa; font-size: 13px; line-height: 1.5;">
          If any buttons don't work, copy and paste this link into your browser:
        </p>
        <p style="margin: 8px 0 0 0; word-break: break-all;">
          <a href="${studyUrl}" style="color: #3b82f6; font-size: 13px; text-decoration: none;">
            ${studyUrl}
          </a>
        </p>
      </div>

      <!-- Footer -->
      <div style="border-top: 1px solid #e4e4e7; padding-top: 24px;">
        <p style="margin: 0; color: #a1a1aa; font-size: 12px; text-align: center;">
          This invitation was sent to ${recipientEmail}. If you didn't expect this email, you can safely ignore it.
        </p>
      </div>
    </div>

    <!-- Footer branding -->
    <div style="text-align: center; margin-top: 24px;">
      <p style="margin: 0; color: #a1a1aa; font-size: 12px;">
        Sent from Casandra
      </p>
    </div>
  </body>
</html>
  `;
}

/**
 * Generate a unique invite token
 */
export function generateInviteToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

/**
 * Build the invitation URL - links directly to My Studies page
 */
export function buildInviteUrl(token: string): string {
  return `${FRONTEND_URL}/my-studies?invitation=${token}`;
}

/**
 * Send an invitation email to a participant
 */
export async function sendInvitationEmail(
  email: string,
  name: string | null,
  inviteToken: string,
  inviterName?: string,
  organizationName?: string
): Promise<SendInvitationResult> {
  if (!resend) {
    console.warn("Resend is not configured. Skipping invitation email.");
    return {
      success: false,
      error: "Email service not configured",
    };
  }

  const inviteUrl = buildInviteUrl(inviteToken);
  const recipientName = name || email.split("@")[0];
  const inviter = inviterName || "A researcher";
  const org = organizationName || "Casandra";

  const subject = `You've been invited to participate in user research`;

  const html = `
<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${subject}</title>
  </head>
  <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5; margin: 0; padding: 40px 20px;">
    <div style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; padding: 40px; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);">
      <!-- Logo -->
      <div style="text-align: center; margin-bottom: 32px;">
        <div style="display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; background-color: #18181b; border-radius: 10px; margin-bottom: 16px;">
          <span style="color: #ffffff; font-size: 20px; font-weight: 600;">C</span>
        </div>
      </div>

      <!-- Greeting -->
      <div style="margin-bottom: 24px;">
        <h1 style="margin: 0 0 8px 0; color: #18181b; font-size: 24px; font-weight: 600;">
          Hi ${recipientName}!
        </h1>
        <p style="margin: 0; color: #52525b; font-size: 16px; line-height: 1.6;">
          ${inviter} has invited you to participate in user research studies on ${org}.
        </p>
      </div>

      <!-- What is Casandra -->
      <div style="margin-bottom: 24px; padding: 16px; background-color: #f9fafb; border-radius: 8px;">
        <h2 style="margin: 0 0 8px 0; color: #18181b; font-size: 14px; font-weight: 600;">
          What is Casandra?
        </h2>
        <p style="margin: 0; color: #52525b; font-size: 14px; line-height: 1.5;">
          Casandra is a user research platform where you can participate in studies,
          provide feedback on products, and earn rewards for your valuable insights.
        </p>
      </div>

      <!-- CTA Button -->
      <div style="text-align: center; margin-bottom: 24px;">
        <a href="${inviteUrl}"
           style="display: inline-block; padding: 14px 32px; background-color: #18181b; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; border-radius: 8px;">
          View Invitation
        </a>
      </div>

      <!-- Alternative Link -->
      <div style="margin-bottom: 24px;">
        <p style="margin: 0; color: #a1a1aa; font-size: 13px; line-height: 1.5;">
          If the button doesn't work, copy and paste this link into your browser:
        </p>
        <p style="margin: 8px 0 0 0; word-break: break-all;">
          <a href="${inviteUrl}" style="color: #3b82f6; font-size: 13px; text-decoration: none;">
            ${inviteUrl}
          </a>
        </p>
      </div>

      <!-- Footer -->
      <div style="border-top: 1px solid #e4e4e7; padding-top: 24px;">
        <p style="margin: 0; color: #a1a1aa; font-size: 12px; text-align: center;">
          This invitation was sent to ${email}. If you didn't expect this email, you can safely ignore it.
        </p>
      </div>
    </div>

    <!-- Footer branding -->
    <div style="text-align: center; margin-top: 24px;">
      <p style="margin: 0; color: #a1a1aa; font-size: 12px;">
        Sent from Casandra
      </p>
    </div>
  </body>
</html>
  `;

  try {
    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: [email],
      subject,
      html,
    });

    if (error) {
      console.error("Resend error:", error);
      return {
        success: false,
        error: error.message || "Failed to send invitation email",
      };
    }

    return {
      success: true,
      emailId: data?.id,
    };
  } catch (error) {
    console.error("Email send error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to send invitation email",
    };
  }
}

/**
 * Send a bulk batch of invitation emails
 * Returns results for each email
 */
export async function sendBulkInvitationEmails(
  invitations: Array<{
    email: string;
    name: string | null;
    inviteToken: string;
  }>,
  inviterName?: string,
  organizationName?: string
): Promise<Array<{ email: string; result: SendInvitationResult }>> {
  const results: Array<{ email: string; result: SendInvitationResult }> = [];

  // Send emails in parallel with a concurrency limit
  const BATCH_SIZE = 10;
  for (let i = 0; i < invitations.length; i += BATCH_SIZE) {
    const batch = invitations.slice(i, i + BATCH_SIZE);
    const batchResults = await Promise.all(
      batch.map(async (inv) => {
        const result = await sendInvitationEmail(
          inv.email,
          inv.name,
          inv.inviteToken,
          inviterName,
          organizationName
        );
        return { email: inv.email, result };
      })
    );
    results.push(...batchResults);
  }

  return results;
}

/**
 * Build the study invitation URL
 */
export function buildStudyInviteUrl(token: string): string {
  return `${FRONTEND_URL}/study/invite/${token}`;
}

/**
 * Default email body template
 */
const DEFAULT_EMAIL_BODY = `<p>Hi {{participant_name}},</p>
<p>You've been invited to participate in a user research study: <strong>{{study_name}}</strong>.</p>
<p>{{study_description}}</p>
<p><a href="{{study_url}}" style="display: inline-block; padding: 12px 24px; background-color: #18181b; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 500;">Start Study</a></p>
<p>Best regards,<br>{{sender_name}}</p>`;

const DEFAULT_EMAIL_SUBJECT = "You're invited to participate in {{study_name}}";

export interface StudyEmailDetails {
  description?: string;
  rewardAmount?: string;
  endDate?: string;
  responseGoal?: string;
}

/**
 * Send a study invitation email to a participant with optional custom template
 */
export async function sendStudyInvitationEmail(
  email: string,
  name: string | undefined,
  studyName: string,
  productName: string,
  inviteToken: string,
  templateOptions?: EmailTemplateOptions,
  studyDetails?: StudyEmailDetails
): Promise<SendInvitationResult> {
  if (!resend) {
    console.warn("Resend is not configured. Skipping study invitation email.");
    return {
      success: false,
      error: "Email service not configured",
    };
  }

  const inviteUrl = buildStudyInviteUrl(inviteToken);
  const recipientName = name || email.split("@")[0];
  const senderName = templateOptions?.senderName || "The Research Team";

  // Determine logo URL based on logoType
  let logoUrl: string | undefined = undefined;
  if (templateOptions?.logoType === "custom" && templateOptions?.logoUrl) {
    logoUrl = templateOptions.logoUrl;
  } else if (templateOptions?.logoType === "global" && templateOptions?.logoUrl) {
    logoUrl = templateOptions.logoUrl;
  }
  // For "product" type, logoUrl would come from the product settings if available

  // Prepare template variables
  const variables: EmailTemplateVariables = {
    study_name: studyName,
    study_description: studyDetails?.description || "",
    study_url: inviteUrl,
    participant_name: recipientName,
    participant_email: email,
    sender_name: senderName,
    product_name: productName,
    logo_url: logoUrl,
    reward_amount: studyDetails?.rewardAmount,
    end_date: studyDetails?.endDate,
    response_goal: studyDetails?.responseGoal,
  };

  // Use custom template or default
  const subjectTemplate = templateOptions?.subject || DEFAULT_EMAIL_SUBJECT;
  const bodyTemplate = templateOptions?.body || DEFAULT_EMAIL_BODY;

  // Replace template variables
  const subject = replaceTemplateVariables(subjectTemplate, variables);
  const bodyContent = replaceTemplateVariables(bodyTemplate, variables);

  // Check if template is a complete HTML document (starts with <!DOCTYPE or <html)
  const isCompleteHtml = /^\s*<!DOCTYPE|^\s*<html/i.test(bodyContent.trim());

  // Build final HTML - use template directly if it's complete HTML, otherwise wrap it
  const html = isCompleteHtml ? bodyContent : buildEmailHtml(bodyContent, logoUrl || null, email, inviteUrl);

  try {
    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: [email],
      subject,
      html,
    });

    if (error) {
      console.error("Resend error:", error);
      return {
        success: false,
        error: error.message || "Failed to send study invitation email",
      };
    }

    return {
      success: true,
      emailId: data?.id,
    };
  } catch (error) {
    console.error("Email send error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to send study invitation email",
    };
  }
}
