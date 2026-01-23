import { Router, Request, Response } from "express";
import { supabaseAdmin } from "../lib/supabase";
import type { RealtimeChannel } from "@supabase/supabase-js";

// Store active SSE connections by user ID (for study invitation notifications)
const sseConnections = new Map<string, Set<Response>>();
// Store Supabase channels by user ID
const realtimeChannels = new Map<string, RealtimeChannel>();

// Helper to send SSE event to all connections for a user
function sendSSEToUser(userId: string, event: string, data: unknown) {
  const connections = sseConnections.get(userId);
  if (connections) {
    const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    connections.forEach((res) => {
      res.write(message);
    });
  }
}

// Helper to get pending study invitations count for a user
async function getPendingStudyInvitationsCount(userEmail: string): Promise<number> {
  const { count } = await supabaseAdmin
    .from("study_invitations")
    .select("id", { count: "exact", head: true })
    .eq("email", userEmail)
    .eq("status", "invited");
  return count || 0;
}

// Set up Supabase Realtime subscription for a user's study invitations
function setupRealtimeForUser(userId: string, userEmail: string) {
  // Don't create duplicate subscriptions
  if (realtimeChannels.has(userId)) return;

  const channel = supabaseAdmin
    .channel(`study-invitations-${userId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "study_invitations",
        filter: `email=eq.${userEmail}`,
      },
      async () => {
        console.log(`[Realtime] Study invitation change detected for user ${userId}`);
        const count = await getPendingStudyInvitationsCount(userEmail);
        console.log(`[Realtime] Sending notification to user ${userId}, pendingCount: ${count}`);
        sendSSEToUser(userId, "notification", { pendingCount: count });
      }
    )
    .subscribe((status, err) => {
      console.log(`[Realtime] User ${userId} subscription status:`, status);
      if (err) {
        console.error(`[Realtime] User ${userId} subscription error:`, err);
      }
    });

  realtimeChannels.set(userId, channel);
}

// Clean up Realtime subscription when no more connections
function cleanupRealtimeForUser(userId: string) {
  const connections = sseConnections.get(userId);
  if (!connections || connections.size === 0) {
    const channel = realtimeChannels.get(userId);
    if (channel) {
      supabaseAdmin.removeChannel(channel);
      realtimeChannels.delete(userId);
    }
    sseConnections.delete(userId);
  }
}

const router = Router();

interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
}

interface StudyInvitation {
  id: string;
  study_id: string;
  email: string;
  status: "invited" | "viewed" | "started" | "completed" | "ignored";
  invite_token: string | null;
  invited_at: string;
  viewed_at: string | null;
  started_at: string | null;
  completed_at: string | null;
  reward_status: "pending" | "sent" | "claimed" | "none";
  study?: {
    id: string;
    name: string;
    goal: string | null;
    reward_type: string | null;
    reward_amount: number | null;
    product?: {
      id: string;
      name: string;
      logo_url: string | null;
    };
  };
}

// Flat response structure for my-studies endpoints
interface StudyInvitationResponse {
  id: string;
  study_id: string;
  study_name: string;
  study_goal: string | null;
  study_cover_type: string | null;
  study_cover_url: string | null;
  study_background_seed: string | null;
  product_name: string | null;
  product_logo_url: string | null;
  status: "invited" | "viewed" | "started" | "completed" | "ignored";
  study_status: "draft" | "active" | "ended" | "completed" | "archived" | null;
  reward_type: string | null;
  reward_amount: number | null;
  reward_status: "pending" | "sent" | "claimed" | "none";
  invited_at: string;
  viewed_at: string | null;
  started_at: string | null;
  completed_at: string | null;
}

/**
 * Validate a study invitation token
 * GET /invitation/study/validate/:token
 */
router.get(
  "/study/validate/:token",
  async (req: Request, res: Response<ApiResponse<StudyInvitation>>) => {
    try {
      const { token } = req.params;

      if (!token) {
        res.status(400).json({
          success: false,
          message: "Invitation token is required",
          error: "MISSING_TOKEN",
        });
        return;
      }

      const { data: invitation, error } = await supabaseAdmin
        .from("study_invitations")
        .select("*, study:studies(id, name, goal, reward_type, reward_amount, status, product:products(id, name, logo_url))")
        .eq("invite_token", token)
        .single();

      if (error || !invitation) {
        res.status(404).json({
          success: false,
          message: "Invalid or expired invitation",
          error: "INVALID_TOKEN",
        });
        return;
      }

      // Check if already completed
      if (invitation.status === "completed") {
        res.status(400).json({
          success: false,
          message: "You have already completed this study",
          error: "ALREADY_COMPLETED",
        });
        return;
      }

      // Check if study is ended
      if (invitation.study?.status === "ended") {
        res.status(400).json({
          success: false,
          message: "This study has ended",
          error: "STUDY_ENDED",
          data: invitation,
        });
        return;
      }

      // Check if study is archived/expired
      if (invitation.study?.status === "archived" || invitation.study?.status === "completed") {
        res.status(400).json({
          success: false,
          message: "This study has ended",
          error: "STUDY_ENDED",
          data: invitation,
        });
        return;
      }

      res.json({
        success: true,
        message: "Invitation is valid",
        data: invitation,
      });
    } catch (err) {
      console.error("Validate study invitation error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

/**
 * Get studies the user is invited to (Tab 1: Invited)
 * GET /invitation/my-studies/invited
 */
router.get(
  "/my-studies/invited",
  async (req: Request, res: Response<ApiResponse<StudyInvitationResponse[]>>) => {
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
      const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(accessToken);

      if (authError || !authData.user) {
        res.status(401).json({
          success: false,
          message: "Invalid or expired token",
          error: "INVALID_TOKEN",
        });
        return;
      }

      const userEmail = authData.user.email;
      if (!userEmail) {
        res.status(400).json({
          success: false,
          message: "User email not found",
          error: "NO_EMAIL",
        });
        return;
      }

      // Get all invitations for this user
      const { data: invitations, error } = await supabaseAdmin
        .from("study_invitations")
        .select("*, study:studies(id, name, goal, reward_type, reward_amount, status, cover_type, cover_image_url, background_seed, product:products(id, name, logo_url))")
        .ilike("email", userEmail)
        .order("invited_at", { ascending: false });

      if (error) {
        console.error("Get invited studies error:", error);
        res.status(500).json({
          success: false,
          message: "Failed to fetch invitations",
          error: "FETCH_FAILED",
        });
        return;
      }

      // Transform to flat structure for frontend - include all invitations regardless of study status
      const transformedInvitations = (invitations || []).map((inv) => ({
        id: inv.id,
        study_id: inv.study_id,
        study_name: inv.study?.name || "Untitled Study",
        study_goal: inv.study?.goal || null,
        study_cover_type: inv.study?.cover_type || "generated",
        study_cover_url: inv.study?.cover_image_url || null,
        study_background_seed: inv.study?.background_seed || inv.study_id,
        product_name: inv.study?.product?.name || null,
        product_logo_url: inv.study?.product?.logo_url || null,
        status: inv.status,
        study_status: inv.study?.status || null,
        reward_type: inv.study?.reward_type || null,
        reward_amount: inv.study?.reward_amount || null,
        reward_status: inv.reward_status,
        invited_at: inv.invited_at,
        viewed_at: inv.viewed_at,
        started_at: inv.started_at,
        completed_at: inv.completed_at,
      }));

      res.json({
        success: true,
        message: "Invited studies retrieved successfully",
        data: transformedInvitations,
      });
    } catch (err) {
      console.error("Get invited studies error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

/**
 * Get studies the user has participated in (Tab 2: Participated)
 * GET /invitation/my-studies/participated
 *
 * Sub-states:
 * - ignored: Invited but never opened
 * - partial: Started but not completed
 * - completed: Finished with reward status
 */
router.get(
  "/my-studies/participated",
  async (req: Request, res: Response<ApiResponse<StudyInvitationResponse[]>>) => {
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
      const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(accessToken);

      if (authError || !authData.user) {
        res.status(401).json({
          success: false,
          message: "Invalid or expired token",
          error: "INVALID_TOKEN",
        });
        return;
      }

      const userEmail = authData.user.email;
      if (!userEmail) {
        res.status(400).json({
          success: false,
          message: "User email not found",
          error: "NO_EMAIL",
        });
        return;
      }

      // Status filter from query
      const statusFilter = req.query.status as string;

      let query = supabaseAdmin
        .from("study_invitations")
        .select("*, study:studies(id, name, goal, reward_type, reward_amount, cover_type, cover_image_url, background_seed, product:products(id, name, logo_url))")
        .ilike("email", userEmail)
        .order("updated_at", { ascending: false });

      // Apply status filter
      if (statusFilter && statusFilter !== "all") {
        query = query.eq("status", statusFilter);
      } else {
        // Default: show started, completed, and ignored
        query = query.in("status", ["started", "completed", "ignored"]);
      }

      const { data: invitations, error } = await query;

      if (error) {
        console.error("Get participated studies error:", error);
        res.status(500).json({
          success: false,
          message: "Failed to fetch participation history",
          error: "FETCH_FAILED",
        });
        return;
      }

      // Transform to flat structure matching frontend expectations
      const transformedInvitations = (invitations || []).map((inv) => ({
        id: inv.id,
        study_id: inv.study_id,
        study_name: inv.study?.name || "Untitled Study",
        study_goal: inv.study?.goal || null,
        study_cover_type: inv.study?.cover_type || "generated",
        study_cover_url: inv.study?.cover_image_url || null,
        study_background_seed: inv.study?.background_seed || inv.study_id,
        product_name: inv.study?.product?.name || null,
        product_logo_url: inv.study?.product?.logo_url || null,
        status: inv.status,
        study_status: inv.study?.status || null,
        reward_type: inv.study?.reward_type || null,
        reward_amount: inv.study?.reward_amount || null,
        reward_status: inv.reward_status,
        invited_at: inv.invited_at,
        viewed_at: inv.viewed_at,
        started_at: inv.started_at,
        completed_at: inv.completed_at,
      }));

      res.json({
        success: true,
        message: "Participated studies retrieved successfully",
        data: transformedInvitations,
      });
    } catch (err) {
      console.error("Get participated studies error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

/**
 * Mark a study invitation as viewed
 * POST /invitation/study/:invitationId/view
 */
router.post(
  "/study/:invitationId/view",
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      const { invitationId } = req.params;

      const { error } = await supabaseAdmin
        .from("study_invitations")
        .update({
          status: "viewed",
          viewed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", invitationId)
        .eq("status", "invited");

      if (error) {
        res.status(400).json({
          success: false,
          message: "Failed to update invitation",
          error: error.code,
        });
        return;
      }

      res.json({
        success: true,
        message: "Invitation marked as viewed",
      });
    } catch (err) {
      console.error("Mark invitation viewed error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

/**
 * Mark all pending invitations as viewed for the authenticated user
 * POST /invitation/mark-all-viewed
 */
router.post(
  "/mark-all-viewed",
  async (req: Request, res: Response<ApiResponse<{ updated_count: number }>>) => {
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
      const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(accessToken);

      if (authError || !authData.user) {
        res.status(401).json({
          success: false,
          message: "Invalid or expired token",
          error: "INVALID_TOKEN",
        });
        return;
      }

      const userEmail = authData.user.email;
      if (!userEmail) {
        res.status(400).json({
          success: false,
          message: "User email not found",
          error: "NO_EMAIL",
        });
        return;
      }

      const { data, error } = await supabaseAdmin
        .from("study_invitations")
        .update({
          status: "viewed",
          viewed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .ilike("email", userEmail)
        .eq("status", "invited")
        .select("id");

      if (error) {
        res.status(400).json({
          success: false,
          message: "Failed to update invitations",
          error: error.code,
        });
        return;
      }

      res.json({
        success: true,
        message: "All invitations marked as viewed",
        data: { updated_count: data?.length || 0 },
      });
    } catch (err) {
      console.error("Mark all invitations viewed error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

/**
 * Mark a study invitation as started
 * POST /invitation/study/:invitationId/start
 */
router.post(
  "/study/:invitationId/start",
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      const { invitationId } = req.params;

      const { error } = await supabaseAdmin
        .from("study_invitations")
        .update({
          status: "started",
          started_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", invitationId)
        .in("status", ["invited", "viewed"]);

      if (error) {
        res.status(400).json({
          success: false,
          message: "Failed to update invitation",
          error: error.code,
        });
        return;
      }

      res.json({
        success: true,
        message: "Study started",
      });
    } catch (err) {
      console.error("Mark invitation started error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

/**
 * Mark a study invitation as completed
 * POST /invitation/study/:invitationId/complete
 */
router.post(
  "/study/:invitationId/complete",
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      const { invitationId } = req.params;

      const { error } = await supabaseAdmin
        .from("study_invitations")
        .update({
          status: "completed",
          completed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", invitationId)
        .eq("status", "started");

      if (error) {
        res.status(400).json({
          success: false,
          message: "Failed to update invitation",
          error: error.code,
        });
        return;
      }

      res.json({
        success: true,
        message: "Study completed",
      });
    } catch (err) {
      console.error("Mark invitation completed error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

/**
 * Link pending invitations to a user by email (called after login/signup)
 * POST /invitation/link-by-email
 */
router.post(
  "/link-by-email",
  async (req: Request, res: Response<ApiResponse<{ linked_count: number }>>) => {
    try {
      const { user_id, email } = req.body;

      if (!user_id || !email) {
        res.status(400).json({
          success: false,
          message: "user_id and email are required",
          error: "MISSING_PARAMS",
        });
        return;
      }

      // Find pending invitations for this email and update user_id if the column exists
      // For now, just return the count of pending invitations
      const { count, error } = await supabaseAdmin
        .from("study_invitations")
        .select("id", { count: "exact", head: true })
        .ilike("email", email)
        .in("status", ["invited", "viewed"]);

      if (error) {
        console.error("Link by email error:", error);
        res.status(500).json({
          success: false,
          message: "Failed to link invitations",
          error: "LINK_FAILED",
        });
        return;
      }

      res.json({
        success: true,
        message: "Invitations linked successfully",
        data: { linked_count: count || 0 },
      });
    } catch (err) {
      console.error("Link by email error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

/**
 * Get pending study invitations count
 * GET /invitation/pending-count
 */
router.get(
  "/pending-count",
  async (req: Request, res: Response<ApiResponse<{ count: number }>>) => {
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
      const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(accessToken);

      if (authError || !authData.user) {
        res.status(401).json({
          success: false,
          message: "Invalid or expired token",
          error: "INVALID_TOKEN",
        });
        return;
      }

      const userEmail = authData.user.email;
      if (!userEmail) {
        res.json({
          success: true,
          message: "Count retrieved",
          data: { count: 0 },
        });
        return;
      }

      const count = await getPendingStudyInvitationsCount(userEmail);

      res.json({
        success: true,
        message: "Count retrieved successfully",
        data: { count },
      });
    } catch (err) {
      console.error("Get pending count error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

/**
 * Server-Sent Events endpoint for real-time study invitation notifications
 * GET /invitation/notifications/stream
 */
router.get(
  "/notifications/stream",
  async (req: Request, res: Response) => {
    try {
      const authHeader = req.headers.authorization;
      const queryToken = req.query.token as string | undefined;

      let token: string | undefined;
      if (authHeader && authHeader.startsWith("Bearer ")) {
        token = authHeader.split(" ")[1];
      } else if (queryToken) {
        token = queryToken;
      }

      if (!token) {
        res.status(401).json({
          success: false,
          message: "Authorization required",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(token);

      if (authError || !authData.user) {
        res.status(401).json({
          success: false,
          message: "Invalid or expired token",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const userId = authData.user.id;
      const userEmail = authData.user.email;

      if (!userEmail) {
        res.status(400).json({
          success: false,
          message: "User email not found",
          error: "NO_EMAIL",
        });
        return;
      }

      console.log(`[SSE] User ${userId} connecting to notification stream`);

      // Set up SSE headers
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders();

      // Add this connection to the user's connection set
      if (!sseConnections.has(userId)) {
        sseConnections.set(userId, new Set());
      }
      sseConnections.get(userId)!.add(res);
      console.log(`[SSE] User ${userId} connected, total connections: ${sseConnections.get(userId)!.size}`);

      // Set up Supabase Realtime subscription for this user
      setupRealtimeForUser(userId, userEmail);

      // Send initial count
      const initialCount = await getPendingStudyInvitationsCount(userEmail);
      console.log(`[SSE] User ${userId} initial pending count: ${initialCount}`);
      res.write(`event: notification\ndata: ${JSON.stringify({ pendingCount: initialCount })}\n\n`);

      // Send keepalive every 30 seconds
      const keepaliveInterval = setInterval(() => {
        res.write(`: keepalive\n\n`);
      }, 30000);

      // Clean up on client disconnect
      req.on("close", () => {
        clearInterval(keepaliveInterval);
        const connections = sseConnections.get(userId);
        if (connections) {
          connections.delete(res);
          cleanupRealtimeForUser(userId);
        }
      });
    } catch (err) {
      console.error("SSE notification stream error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

export default router;
