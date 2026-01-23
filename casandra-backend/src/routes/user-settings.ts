import { Router, Response } from "express";
import { supabaseAdmin } from "../lib/supabase";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth";

const router = Router();

interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
}

interface UserSettings {
  id: string;
  user_id: string;
  email_logo_url: string | null;
  email_subject_template: string;
  email_body_template: string;
  default_reward_currency: string;
  created_at: string;
  updated_at: string;
}

// Get user settings
router.get(
  "/",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<UserSettings>>) => {
    try {
      const userId = req.user!.id;

      const { data, error } = await supabaseAdmin
        .from("user_settings")
        .select("*")
        .eq("user_id", userId)
        .single();

      if (error && error.code !== "PGRST116") {
        // PGRST116 = no rows found
        console.error("Error fetching user settings:", error);
        return res.status(500).json({
          success: false,
          message: "Failed to fetch user settings",
        });
      }

      // If no settings exist, return defaults
      if (!data) {
        return res.json({
          success: true,
          data: {
            id: "",
            user_id: userId,
            email_logo_url: null,
            email_subject_template: "{{participant_name}}, you're invited to {{study_name}}",
            default_reward_currency: "USD",
            email_body_template: `<!DOCTYPE html>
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
</html>`,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        });
      }

      return res.json({
        success: true,
        data,
      });
    } catch (error) {
      console.error("Get user settings error:", error);
      return res.status(500).json({
        success: false,
        message: "Internal server error",
      });
    }
  }
);

// Update or create user settings
router.put(
  "/",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<UserSettings>>) => {
    try {
      const userId = req.user!.id;
      const { email_logo_url, email_subject_template, email_body_template, default_reward_currency } = req.body;

      // Check if settings exist
      const { data: existing } = await supabaseAdmin
        .from("user_settings")
        .select("id")
        .eq("user_id", userId)
        .single();

      let result;

      if (existing) {
        // Update existing settings
        const { data, error } = await supabaseAdmin
          .from("user_settings")
          .update({
            email_logo_url,
            email_subject_template,
            email_body_template,
            default_reward_currency,
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", userId)
          .select()
          .single();

        if (error) {
          console.error("Error updating user settings:", error);
          return res.status(500).json({
            success: false,
            message: "Failed to update user settings",
          });
        }
        result = data;
      } else {
        // Create new settings
        const { data, error } = await supabaseAdmin
          .from("user_settings")
          .insert({
            user_id: userId,
            email_logo_url,
            email_subject_template,
            email_body_template,
            default_reward_currency: default_reward_currency || "USD",
          })
          .select()
          .single();

        if (error) {
          console.error("Error creating user settings:", error);
          return res.status(500).json({
            success: false,
            message: "Failed to create user settings",
          });
        }
        result = data;
      }

      return res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      console.error("Update user settings error:", error);
      return res.status(500).json({
        success: false,
        message: "Internal server error",
      });
    }
  }
);

export default router;
