import { Router, Request, Response } from "express";
import { Resend } from "resend";

const router = Router();

// Initialize Resend only if key is available
const resendKey = process.env.RESEND_API_KEY;
const resend = resendKey ? new Resend(resendKey) : null;

interface SendEmailRequest {
  to: string;
  subject?: string;
  message?: string;
}

interface SendEmailResponse {
  success: boolean;
  message: string;
  data?: {
    id: string;
  };
  error?: string;
}

// Send a sample email
router.post(
  "/send",
  async (
    req: Request<object, SendEmailResponse, SendEmailRequest>,
    res: Response<SendEmailResponse>
  ) => {
    try {
      if (!resend) {
        res.status(503).json({
          success: false,
          message: "Resend is not configured. Please add RESEND_API_KEY to your environment.",
          error: "RESEND_NOT_CONFIGURED",
        });
        return;
      }

      const {
        to,
        subject = "Hello from Casandra!",
        message = "This is a sample email sent from your Casandra application.",
      } = req.body;

      if (!to) {
        res.status(400).json({
          success: false,
          message: "Recipient email is required",
          error: "MISSING_RECIPIENT",
        });
        return;
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(to)) {
        res.status(400).json({
          success: false,
          message: "Invalid email format",
          error: "INVALID_EMAIL",
        });
        return;
      }

      const { data, error } = await resend.emails.send({
        from: process.env.RESEND_FROM_EMAIL || "Casandra <onboarding@resend.dev>",
        to: [to],
        subject,
        html: `
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <title>${subject}</title>
            </head>
            <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f4f4f5; margin: 0; padding: 40px 20px;">
              <div style="max-width: 560px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; padding: 40px; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);">
                <div style="text-align: center; margin-bottom: 32px;">
                  <div style="display: inline-flex; align-items: center; justify-content: center; width: 48px; height: 48px; background-color: #18181b; border-radius: 10px; margin-bottom: 16px;">
                    <span style="color: #ffffff; font-size: 20px; font-weight: 600;">C</span>
                  </div>
                  <h1 style="margin: 0; color: #18181b; font-size: 24px; font-weight: 600;">${subject}</h1>
                </div>
                <div style="color: #52525b; font-size: 16px; line-height: 1.6; margin-bottom: 32px;">
                  <p style="margin: 0 0 16px 0;">${message}</p>
                  <p style="margin: 0;">This email was sent as a test from your Casandra dashboard.</p>
                </div>
                <div style="border-top: 1px solid #e4e4e7; padding-top: 24px; text-align: center;">
                  <p style="margin: 0; color: #a1a1aa; font-size: 14px;">
                    Sent from Casandra
                  </p>
                </div>
              </div>
            </body>
          </html>
        `,
      });

      if (error) {
        console.error("Resend error:", error);
        res.status(500).json({
          success: false,
          message: error.message || "Failed to send email",
          error: "SEND_ERROR",
        });
        return;
      }

      res.json({
        success: true,
        message: "Email sent successfully",
        data: {
          id: data?.id || "",
        },
      });
    } catch (error) {
      console.error("Email send error:", error);
      res.status(500).json({
        success: false,
        message:
          error instanceof Error ? error.message : "Failed to send email",
        error: "SEND_ERROR",
      });
    }
  }
);

export default router;

