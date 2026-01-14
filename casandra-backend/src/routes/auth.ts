import { Router, Request, Response } from "express";
import { supabaseAdmin } from "../lib/supabase";
import type {
  SignUpRequest,
  SignInRequest,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  VerifyOtpRequest,
  RefreshTokenRequest,
  AuthResponse,
} from "../types/auth";

const router = Router();

// Sign up with email and password
router.post(
  "/signup",
  async (
    req: Request<object, AuthResponse, SignUpRequest>,
    res: Response<AuthResponse>
  ) => {
    try {
      const { email, password, name } = req.body;

      if (!email || !password) {
        res.status(400).json({
          success: false,
          message: "Email and password are required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      const { data, error } = await supabaseAdmin.auth.signUp({
        email,
        password,
        options: {
          data: {
            name: name || "",
          },
        },
      });

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      res.status(201).json({
        success: true,
        message:
          "Sign up successful. Please check your email to verify your account.",
        data: {
          user: data.user
            ? {
                id: data.user.id,
                email: data.user.email || "",
                name: data.user.user_metadata?.name,
              }
            : undefined,
        },
      });
    } catch (err) {
      console.error("Signup error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Sign in with email and password
router.post(
  "/login",
  async (
    req: Request<object, AuthResponse, SignInRequest>,
    res: Response<AuthResponse>
  ) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        res.status(400).json({
          success: false,
          message: "Email and password are required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      const { data, error } = await supabaseAdmin.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        res.status(401).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      const meta = data.user.user_metadata;
      res.json({
        success: true,
        message: "Login successful",
        data: {
          user: {
            id: data.user.id,
            email: data.user.email || "",
            name: meta?.name,
            first_name: meta?.first_name,
            last_name: meta?.last_name,
            phone: meta?.phone,
            location: meta?.location,
            company: meta?.company,
            job_title: meta?.job_title,
            bio: meta?.bio,
            avatar_url: meta?.avatar_url,
            participation_enabled: meta?.participation_enabled ?? true,
            auto_share_info: meta?.auto_share_info ?? false,
          },
          session: {
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
            expires_at: data.session.expires_at || 0,
          },
        },
      });
    } catch (err) {
      console.error("Login error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Forgot password - send reset email
router.post(
  "/forgot-password",
  async (
    req: Request<object, AuthResponse, ForgotPasswordRequest>,
    res: Response<AuthResponse>
  ) => {
    try {
      const { email } = req.body;

      if (!email) {
        res.status(400).json({
          success: false,
          message: "Email is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      const { error } = await supabaseAdmin.auth.resetPasswordForEmail(email, {
        redirectTo: `${process.env.FRONTEND_URL}/reset-password`,
      });

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      res.json({
        success: true,
        message:
          "If an account exists with this email, you will receive a password reset link.",
      });
    } catch (err) {
      console.error("Forgot password error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Reset password with new password
router.post(
  "/reset-password",
  async (
    req: Request<object, AuthResponse, ResetPasswordRequest>,
    res: Response<AuthResponse>
  ) => {
    try {
      const { password } = req.body;
      const authHeader = req.headers.authorization;

      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        res.status(401).json({
          success: false,
          message: "Access token is required",
          error: "MISSING_TOKEN",
        });
        return;
      }

      if (!password) {
        res.status(400).json({
          success: false,
          message: "New password is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      const accessToken = authHeader.split(" ")[1];

      const { data, error } = await supabaseAdmin.auth.admin.updateUserById(
        (
          await supabaseAdmin.auth.getUser(accessToken)
        ).data.user?.id || "",
        { password }
      );

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      res.json({
        success: true,
        message: "Password reset successful",
        data: {
          user: data.user
            ? {
                id: data.user.id,
                email: data.user.email || "",
                name: data.user.user_metadata?.name,
              }
            : undefined,
        },
      });
    } catch (err) {
      console.error("Reset password error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Verify OTP token
router.post(
  "/verify-otp",
  async (
    req: Request<object, AuthResponse, VerifyOtpRequest>,
    res: Response<AuthResponse>
  ) => {
    try {
      const { email, token, type } = req.body;

      if (!email || !token || !type) {
        res.status(400).json({
          success: false,
          message: "Email, token, and type are required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      const { data, error } = await supabaseAdmin.auth.verifyOtp({
        email,
        token,
        type,
      });

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      res.json({
        success: true,
        message: "Verification successful",
        data: {
          user: data.user
            ? {
                id: data.user.id,
                email: data.user.email || "",
                name: data.user.user_metadata?.name,
              }
            : undefined,
          session: data.session
            ? {
                access_token: data.session.access_token,
                refresh_token: data.session.refresh_token,
                expires_at: data.session.expires_at || 0,
              }
            : undefined,
        },
      });
    } catch (err) {
      console.error("Verify OTP error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Refresh access token
router.post(
  "/refresh",
  async (
    req: Request<object, AuthResponse, RefreshTokenRequest>,
    res: Response<AuthResponse>
  ) => {
    try {
      const { refresh_token } = req.body;

      if (!refresh_token) {
        res.status(400).json({
          success: false,
          message: "Refresh token is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      const { data, error } = await supabaseAdmin.auth.refreshSession({
        refresh_token,
      });

      if (error) {
        res.status(401).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      if (!data.session || !data.user) {
        res.status(401).json({
          success: false,
          message: "Invalid refresh token",
          error: "INVALID_TOKEN",
        });
        return;
      }

      const meta = data.user.user_metadata;
      res.json({
        success: true,
        message: "Token refreshed successfully",
        data: {
          user: {
            id: data.user.id,
            email: data.user.email || "",
            name: meta?.name,
            first_name: meta?.first_name,
            last_name: meta?.last_name,
            phone: meta?.phone,
            location: meta?.location,
            company: meta?.company,
            job_title: meta?.job_title,
            bio: meta?.bio,
            avatar_url: meta?.avatar_url,
            participation_enabled: meta?.participation_enabled ?? true,
            auto_share_info: meta?.auto_share_info ?? false,
          },
          session: {
            access_token: data.session.access_token,
            refresh_token: data.session.refresh_token,
            expires_at: data.session.expires_at || 0,
          },
        },
      });
    } catch (err) {
      console.error("Refresh token error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Logout - sign out user
router.post("/logout", async (req: Request, res: Response<AuthResponse>) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        message: "Access token is required",
        error: "MISSING_TOKEN",
      });
      return;
    }

    const accessToken = authHeader.split(" ")[1];

    const { error } = await supabaseAdmin.auth.admin.signOut(accessToken);

    if (error) {
      res.status(400).json({
        success: false,
        message: error.message,
        error: error.code,
      });
      return;
    }

    res.json({
      success: true,
      message: "Logout successful",
    });
  } catch (err) {
    console.error("Logout error:", err);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: "INTERNAL_ERROR",
    });
  }
});

// Google OAuth - get sign in URL
router.get("/google", async (req: Request, res: Response) => {
  try {
    const platform = req.query.platform as string | undefined;
    
    // For desktop apps, redirect to a page that will redirect to custom protocol
    // For web apps, redirect directly to the callback page
    const redirectTo = platform === "desktop"
      ? `${process.env.FRONTEND_URL}/auth/callback?platform=desktop`
      : `${process.env.FRONTEND_URL}/auth/callback`;

    const { data, error } = await supabaseAdmin.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
      },
    });

    if (error) {
      res.status(400).json({
        success: false,
        message: error.message,
        error: error.code,
      });
      return;
    }

    res.json({
      success: true,
      message: "Google OAuth URL generated",
      data: {
        url: data.url,
      },
    });
  } catch (err) {
    console.error("Google OAuth error:", err);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: "INTERNAL_ERROR",
    });
  }
});

// Get current user
router.get("/me", async (req: Request, res: Response<AuthResponse>) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        message: "Access token is required",
        error: "MISSING_TOKEN",
      });
      return;
    }

    const accessToken = authHeader.split(" ")[1];

    const { data, error } = await supabaseAdmin.auth.getUser(accessToken);

    if (error) {
      res.status(401).json({
        success: false,
        message: error.message,
        error: error.code,
      });
      return;
    }

    const meta = data.user.user_metadata;
    res.json({
      success: true,
      message: "User retrieved successfully",
      data: {
        user: {
          id: data.user.id,
          email: data.user.email || "",
          name: meta?.name,
          first_name: meta?.first_name,
          last_name: meta?.last_name,
          phone: meta?.phone,
          location: meta?.location,
          company: meta?.company,
          job_title: meta?.job_title,
          bio: meta?.bio,
          avatar_url: meta?.avatar_url,
          participation_enabled: meta?.participation_enabled ?? true,
          auto_share_info: meta?.auto_share_info ?? false,
        },
      },
    });
  } catch (err) {
    console.error("Get user error:", err);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: "INTERNAL_ERROR",
    });
  }
});

// Update user profile
router.put(
  "/profile",
  async (
    req: Request<object, AuthResponse, {
      name?: string;
      first_name?: string;
      last_name?: string;
      phone?: string;
      location?: string;
      company?: string;
      job_title?: string;
      bio?: string;
      avatar_url?: string;
      participation_enabled?: boolean;
      auto_share_info?: boolean;
    }>,
    res: Response<AuthResponse>
  ) => {
    try {
      const authHeader = req.headers.authorization;

      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        res.status(401).json({
          success: false,
          message: "Access token is required",
          error: "MISSING_TOKEN",
        });
        return;
      }

      const accessToken = authHeader.split(" ")[1];
      const { name, first_name, last_name, phone, location, company, job_title, bio, avatar_url, participation_enabled, auto_share_info } = req.body;

      // Get current user
      const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(accessToken);

      if (userError || !userData.user) {
        res.status(401).json({
          success: false,
          message: "Invalid or expired token",
          error: "INVALID_TOKEN",
        });
        return;
      }

      // Update user metadata
      const updateData: Record<string, string | boolean | undefined> = {};
      if (name !== undefined) updateData.name = name;
      if (first_name !== undefined) updateData.first_name = first_name;
      if (last_name !== undefined) updateData.last_name = last_name;
      if (phone !== undefined) updateData.phone = phone;
      if (location !== undefined) updateData.location = location;
      if (company !== undefined) updateData.company = company;
      if (job_title !== undefined) updateData.job_title = job_title;
      if (bio !== undefined) updateData.bio = bio;
      if (avatar_url !== undefined) updateData.avatar_url = avatar_url;
      if (participation_enabled !== undefined) updateData.participation_enabled = participation_enabled;
      if (auto_share_info !== undefined) updateData.auto_share_info = auto_share_info;

      const { data, error } = await supabaseAdmin.auth.admin.updateUserById(
        userData.user.id,
        {
          user_metadata: {
            ...userData.user.user_metadata,
            ...updateData,
          },
        }
      );

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      // Handle participation_enabled cascade
      // If participation_enabled was changed to false, update ALL participant records to opted_out
      if (participation_enabled === false) {
        await supabaseAdmin
          .from("participants")
          .update({
            status: "opted_out",
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", userData.user.id)
          .neq("status", "opted_out");
      }

      // If participation_enabled was changed to true, update opted_out records back to unlinked
      // (so they can be re-invited by researchers)
      if (participation_enabled === true) {
        await supabaseAdmin
          .from("participants")
          .update({
            status: "unlinked",
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", userData.user.id)
          .eq("status", "opted_out");
      }

      const meta = data.user?.user_metadata;
      res.json({
        success: true,
        message: "Profile updated successfully",
        data: {
          user: data.user
            ? {
                id: data.user.id,
                email: data.user.email || "",
                name: meta?.name,
                first_name: meta?.first_name,
                last_name: meta?.last_name,
                phone: meta?.phone,
                location: meta?.location,
                company: meta?.company,
                job_title: meta?.job_title,
                bio: meta?.bio,
                avatar_url: meta?.avatar_url,
                participation_enabled: meta?.participation_enabled ?? true,
                auto_share_info: meta?.auto_share_info ?? false,
              }
            : undefined,
        },
      });
    } catch (err) {
      console.error("Update profile error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Change password (requires current password)
router.post(
  "/change-password",
  async (
    req: Request<object, AuthResponse, { current_password: string; new_password: string }>,
    res: Response<AuthResponse>
  ) => {
    try {
      const authHeader = req.headers.authorization;

      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        res.status(401).json({
          success: false,
          message: "Access token is required",
          error: "MISSING_TOKEN",
        });
        return;
      }

      const { current_password, new_password } = req.body;

      if (!current_password || !new_password) {
        res.status(400).json({
          success: false,
          message: "Current password and new password are required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      if (new_password.length < 8) {
        res.status(400).json({
          success: false,
          message: "New password must be at least 8 characters",
          error: "PASSWORD_TOO_SHORT",
        });
        return;
      }

      const accessToken = authHeader.split(" ")[1];

      // Get current user
      const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(accessToken);

      if (userError || !userData.user) {
        res.status(401).json({
          success: false,
          message: "Invalid or expired token",
          error: "INVALID_TOKEN",
        });
        return;
      }

      // Verify current password by trying to sign in
      const { error: signInError } = await supabaseAdmin.auth.signInWithPassword({
        email: userData.user.email || "",
        password: current_password,
      });

      if (signInError) {
        res.status(400).json({
          success: false,
          message: "Current password is incorrect",
          error: "INVALID_PASSWORD",
        });
        return;
      }

      // Update password
      const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
        userData.user.id,
        { password: new_password }
      );

      if (updateError) {
        res.status(400).json({
          success: false,
          message: updateError.message,
          error: updateError.code,
        });
        return;
      }

      res.json({
        success: true,
        message: "Password changed successfully",
      });
    } catch (err) {
      console.error("Change password error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// ============ BANK DETAILS ============

// Save bank details
router.post(
  "/bank-details",
  async (
    req: Request<object, AuthResponse, {
      account_holder_name: string;
      bank_name: string;
      account_number: string;
      routing_number: string;
    }>,
    res: Response<AuthResponse>
  ) => {
    try {
      const authHeader = req.headers.authorization;

      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        res.status(401).json({
          success: false,
          message: "Access token is required",
          error: "MISSING_TOKEN",
        });
        return;
      }

      const accessToken = authHeader.split(" ")[1];
      const { account_holder_name, bank_name, account_number, routing_number } = req.body;

      if (!account_holder_name || !bank_name || !account_number || !routing_number) {
        res.status(400).json({
          success: false,
          message: "All bank details fields are required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      // Get current user
      const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(accessToken);

      if (userError || !userData.user) {
        res.status(401).json({
          success: false,
          message: "Invalid or expired token",
          error: "INVALID_TOKEN",
        });
        return;
      }

      // Store bank details in user metadata (masked for security)
      // In production, you'd want to use a secure vault service
      const maskedAccountNumber = "*".repeat(Math.max(0, account_number.length - 4)) + account_number.slice(-4);
      const maskedRoutingNumber = "*".repeat(Math.max(0, routing_number.length - 4)) + routing_number.slice(-4);

      const { error } = await supabaseAdmin.auth.admin.updateUserById(
        userData.user.id,
        {
          user_metadata: {
            ...userData.user.user_metadata,
            bank_details: {
              account_holder_name,
              bank_name,
              account_number_masked: maskedAccountNumber,
              routing_number_masked: maskedRoutingNumber,
              // In production, store encrypted values in a secure table
              updated_at: new Date().toISOString(),
            },
          },
        }
      );

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      res.json({
        success: true,
        message: "Bank details saved successfully",
      });
    } catch (err) {
      console.error("Save bank details error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Get bank details
router.get(
  "/bank-details",
  async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization;

      if (!authHeader || !authHeader.startsWith("Bearer ")) {
        res.status(401).json({
          success: false,
          message: "Access token is required",
          error: "MISSING_TOKEN",
        });
        return;
      }

      const accessToken = authHeader.split(" ")[1];

      // Get current user
      const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(accessToken);

      if (userError || !userData.user) {
        res.status(401).json({
          success: false,
          message: "Invalid or expired token",
          error: "INVALID_TOKEN",
        });
        return;
      }

      const bankDetails = userData.user.user_metadata?.bank_details;

      res.json({
        success: true,
        message: "Bank details retrieved successfully",
        data: bankDetails || null,
      });
    } catch (err) {
      console.error("Get bank details error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// ============ INVITATION-BASED SIGNUP ============

// Signup with invitation token
router.post(
  "/signup-with-invite",
  async (
    req: Request<object, AuthResponse, { email: string; password: string; name?: string; invite_token: string }>,
    res: Response<AuthResponse>
  ) => {
    try {
      const { email, password, name, invite_token } = req.body;

      if (!email || !password || !invite_token) {
        res.status(400).json({
          success: false,
          message: "Email, password, and invite token are required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      // Validate the invite token first
      const { data: participant, error: participantError } = await supabaseAdmin
        .from("participants")
        .select("id, email, status, invite_accepted_at")
        .eq("invite_token", invite_token)
        .single();

      if (participantError || !participant) {
        res.status(400).json({
          success: false,
          message: "Invalid invitation token",
          error: "INVALID_TOKEN",
        });
        return;
      }

      // Check if the email matches
      if (participant.email.toLowerCase() !== email.toLowerCase()) {
        res.status(400).json({
          success: false,
          message: "Email does not match the invitation",
          error: "EMAIL_MISMATCH",
        });
        return;
      }

      // Check if already accepted
      if (participant.invite_accepted_at) {
        res.status(400).json({
          success: false,
          message: "This invitation has already been accepted",
          error: "ALREADY_ACCEPTED",
        });
        return;
      }

      // Create the user account
      const { data, error } = await supabaseAdmin.auth.signUp({
        email,
        password,
        options: {
          data: {
            name: name || "",
            role: "participant",
          },
          emailRedirectTo: `${process.env.FRONTEND_URL}/my-studies`,
        },
      });

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      // Link the user to the participant record and mark as accepted
      if (data.user) {
        const { error: updateError } = await supabaseAdmin
          .from("participants")
          .update({
            user_id: data.user.id,
            status: "linked",
            invite_accepted_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", participant.id);

        if (updateError) {
          console.error("Failed to link user to participant:", updateError);
          // Don't fail the request, user account is created
        }
      }

      // If session is available (auto-confirmed), return it
      if (data.session) {
        res.status(201).json({
          success: true,
          message: "Account created and invitation accepted",
          data: {
            user: data.user
              ? {
                  id: data.user.id,
                  email: data.user.email || "",
                  name: data.user.user_metadata?.name,
                }
              : undefined,
            session: {
              access_token: data.session.access_token,
              refresh_token: data.session.refresh_token,
              expires_at: data.session.expires_at || 0,
            },
          },
        });
        return;
      }

      res.status(201).json({
        success: true,
        message:
          "Account created. Please check your email to verify your account.",
        data: {
          user: data.user
            ? {
                id: data.user.id,
                email: data.user.email || "",
                name: data.user.user_metadata?.name,
              }
            : undefined,
        },
      });
    } catch (err) {
      console.error("Signup with invite error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Temporary token storage for desktop dev OAuth flow
const pendingDesktopTokens: Map<string, { tokens: { access_token: string; refresh_token: string; expires_at?: string }; timestamp: number }> = new Map();

// Clean up old tokens every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of pendingDesktopTokens.entries()) {
    if (now - value.timestamp > 5 * 60 * 1000) {
      pendingDesktopTokens.delete(key);
    }
  }
}, 60000);

// Store tokens for desktop dev flow
router.post("/desktop-token", async (req: Request, res: Response) => {
  try {
    const { access_token, refresh_token, expires_at, session_id } = req.body;
    
    if (!access_token || !refresh_token || !session_id) {
      res.status(400).json({ success: false, message: "Missing required fields" });
      return;
    }

    pendingDesktopTokens.set(session_id, {
      tokens: { access_token, refresh_token, expires_at },
      timestamp: Date.now()
    });

    res.json({ success: true, message: "Tokens stored" });
  } catch (err) {
    console.error("Desktop token store error:", err);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
});

// Retrieve and delete tokens for desktop dev flow
router.get("/desktop-token/:sessionId", async (req: Request, res: Response) => {
  try {
    const { sessionId } = req.params;
    const stored = pendingDesktopTokens.get(sessionId);

    if (!stored) {
      res.status(404).json({ success: false, message: "No pending tokens" });
      return;
    }

    // Delete after retrieval
    pendingDesktopTokens.delete(sessionId);

    res.json({ success: true, data: stored.tokens });
  } catch (err) {
    console.error("Desktop token retrieve error:", err);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
});

export default router;

