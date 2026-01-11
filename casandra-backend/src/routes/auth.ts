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

      res.json({
        success: true,
        message: "Login successful",
        data: {
          user: {
            id: data.user.id,
            email: data.user.email || "",
            name: data.user.user_metadata?.name,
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

      res.json({
        success: true,
        message: "Token refreshed successfully",
        data: {
          user: {
            id: data.user.id,
            email: data.user.email || "",
            name: data.user.user_metadata?.name,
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

    res.json({
      success: true,
      message: "User retrieved successfully",
      data: {
        user: {
          id: data.user.id,
          email: data.user.email || "",
          name: data.user.user_metadata?.name,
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

