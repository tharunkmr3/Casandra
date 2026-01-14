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
