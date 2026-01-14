import { Router, Request, Response } from "express";
import { supabaseAdmin } from "../lib/supabase";

const router = Router();

interface InvitationInfo {
  id: string;
  email: string;
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
  invite_sent_at: string | null;
  status: string;
}

interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
  linked_researchers?: Array<{ id: string; email: string; name?: string }>;
}

/**
 * Validate an invitation token
 * GET /invitation/validate/:token
 *
 * Returns the participant info if the token is valid and invitation is pending
 */
router.get(
  "/validate/:token",
  async (req: Request, res: Response<ApiResponse<InvitationInfo>>) => {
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

      // Find the participant with this invite token
      const { data: participant, error } = await supabaseAdmin
        .from("participants")
        .select("id, email, full_name, first_name, last_name, invite_sent_at, invite_accepted_at, status")
        .eq("invite_token", token)
        .single();

      if (error || !participant) {
        res.status(404).json({
          success: false,
          message: "Invalid or expired invitation",
          error: "INVALID_TOKEN",
        });
        return;
      }

      // Check if invitation was already accepted
      if (participant.invite_accepted_at) {
        res.status(400).json({
          success: false,
          message: "This invitation has already been accepted",
          error: "ALREADY_ACCEPTED",
        });
        return;
      }

      // Check if the participant is still in pending_invitation status
      if (participant.status !== "pending_invitation") {
        res.status(400).json({
          success: false,
          message: "This invitation is no longer valid",
          error: "INVALID_STATUS",
        });
        return;
      }

      res.json({
        success: true,
        message: "Invitation is valid",
        data: {
          id: participant.id,
          email: participant.email,
          full_name: participant.full_name,
          first_name: participant.first_name,
          last_name: participant.last_name,
          invite_sent_at: participant.invite_sent_at,
          status: participant.status,
        },
      });
    } catch (err) {
      console.error("Validate invitation error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

/**
 * Accept an invitation (called after successful signup)
 * POST /invitation/accept
 *
 * Body: { token: string, user_id: string }
 *
 * Links the new auth user to the participant record and updates status
 */
router.post(
  "/accept",
  async (req: Request, res: Response<ApiResponse>) => {
    try {
      const { token, user_id } = req.body;

      if (!token || !user_id) {
        res.status(400).json({
          success: false,
          message: "Token and user_id are required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      // Find the participant with this invite token
      const { data: participant, error: findError } = await supabaseAdmin
        .from("participants")
        .select("id, email, status, invite_accepted_at")
        .eq("invite_token", token)
        .single();

      if (findError || !participant) {
        res.status(404).json({
          success: false,
          message: "Invalid invitation token",
          error: "INVALID_TOKEN",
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

      // Update the participant record
      const { error: updateError } = await supabaseAdmin
        .from("participants")
        .update({
          user_id: user_id,
          status: "linked",
          invite_accepted_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", participant.id);

      if (updateError) {
        console.error("Update participant error:", updateError);
        res.status(500).json({
          success: false,
          message: "Failed to accept invitation",
          error: "UPDATE_FAILED",
        });
        return;
      }

      res.json({
        success: true,
        message: "Invitation accepted successfully",
      });
    } catch (err) {
      console.error("Accept invitation error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

/**
 * Link user to all pending participant records with matching email
 * This is called after user signup/login to auto-link any existing invitations
 * POST /invitation/link-by-email
 *
 * Body: { user_id: string, email: string }
 */
router.post(
  "/link-by-email",
  async (req: Request, res: Response<ApiResponse<{ linked_count: number }>>) => {
    try {
      const { user_id, email } = req.body;

      if (!user_id || !email) {
        res.status(400).json({
          success: false,
          message: "User ID and email are required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      // Find all participant records for this email that aren't linked yet
      const { data: participants, error: findError } = await supabaseAdmin
        .from("participants")
        .select("id")
        .eq("email", email.toLowerCase())
        .is("user_id", null);

      if (findError) {
        console.error("Find participants error:", findError);
        res.status(500).json({
          success: false,
          message: "Failed to find participants",
          error: "FIND_FAILED",
        });
        return;
      }

      if (!participants || participants.length === 0) {
        res.json({
          success: true,
          message: "No pending invitations found for this email",
          data: { linked_count: 0 },
        });
        return;
      }

      // Update all matching participant records
      const { error: updateError, count } = await supabaseAdmin
        .from("participants")
        .update({
          user_id: user_id,
          status: "linked",
          invite_accepted_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("email", email.toLowerCase())
        .is("user_id", null);

      if (updateError) {
        console.error("Update participants error:", updateError);
        res.status(500).json({
          success: false,
          message: "Failed to link participants",
          error: "UPDATE_FAILED",
        });
        return;
      }

      res.json({
        success: true,
        message: `Successfully linked ${count || 0} participant records`,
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
 * Get studies available for a participant
 * GET /invitation/my-studies
 *
 * Requires Bearer token auth - returns studies for the authenticated participant
 */
router.get(
  "/my-studies",
  async (req: Request, res: Response<ApiResponse>) => {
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

      // Get the user from the token
      const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(accessToken);

      if (authError || !authData.user) {
        res.status(401).json({
          success: false,
          message: "Invalid or expired token",
          error: "INVALID_TOKEN",
        });
        return;
      }

      // Find all participant records for this user (a user can be a participant in multiple researcher accounts)
      const { data: participants } = await supabaseAdmin
        .from("participants")
        .select("id, status, follower_id")
        .eq("user_id", authData.user.id)
        .in("status", ["linked", "pending_invitation"]);

      // If user has no participant records, they haven't been added as a participant anywhere yet
      // Return empty studies but don't error - they can still view the page
      if (!participants || participants.length === 0) {
        res.json({
          success: true,
          message: "No studies available yet",
          data: [],
          linked_researchers: [],
        });
        return;
      }

      const participantIds = participants.map(p => p.id);
      const followerIds = [...new Set(participants.map(p => p.follower_id).filter(Boolean))];

      // Get linked researchers info
      let linkedResearchers: Array<{ id: string; email: string; name?: string }> = [];
      if (followerIds.length > 0) {
        const { data: profiles } = await supabaseAdmin
          .from("profiles")
          .select("id, email, full_name")
          .in("id", followerIds);

        linkedResearchers = (profiles || []).map(profile => ({
          id: profile.id,
          email: profile.email,
          name: profile.full_name || undefined,
        }));
      }

      // Get studies through:
      // 1. Product associations (product_participants table)
      // 2. Group memberships (participant_group_memberships -> studies with matching participant_group_id)
      // 3. Studies that allow anonymous participation

      // Get products the participant is linked to (across all their participant records)
      const { data: productLinks } = await supabaseAdmin
        .from("product_participants")
        .select("product_id")
        .in("participant_id", participantIds)
        .eq("status", "active");

      const productIds = (productLinks || []).map(p => p.product_id);

      // Get groups the participant belongs to (across all their participant records)
      const { data: groupMemberships } = await supabaseAdmin
        .from("participant_group_memberships")
        .select("group_id")
        .in("participant_id", participantIds);

      const groupIds = (groupMemberships || []).map(g => g.group_id);

      // Query for active studies with owner info
      let query = supabaseAdmin
        .from("studies")
        .select("*, products(id, name, logo_url)")
        .eq("status", "active")
        .order("created_at", { ascending: false });

      // Filter by product IDs, group IDs, or anonymous participation
      const conditions = [];
      if (productIds.length > 0) {
        conditions.push(`product_id.in.(${productIds.join(",")})`);
      }
      if (groupIds.length > 0) {
        conditions.push(`participant_group_id.in.(${groupIds.join(",")})`);
      }
      // Include studies that allow anonymous participation
      conditions.push("allow_anonymous_participation.eq.true");

      if (conditions.length > 0) {
        query = query.or(conditions.join(","));
      }

      const { data: studies, error: studiesError } = await query;

      if (studiesError) {
        console.error("Get studies error:", studiesError);
        res.status(500).json({
          success: false,
          message: "Failed to fetch studies",
          error: "FETCH_FAILED",
        });
        return;
      }

      // Get completed responses for these studies (check all participant IDs)
      const studyIds = (studies || []).map(s => s.id);
      const { data: responses } = studyIds.length > 0
        ? await supabaseAdmin
            .from("study_responses")
            .select("study_id, status")
            .in("participant_id", participantIds)
            .in("study_id", studyIds)
        : { data: [] };

      const responseMap = new Map(
        (responses || []).map(r => [r.study_id, r.status])
      );

      // Add completion status to studies
      const studiesWithStatus = (studies || []).map(study => {
        return {
          ...study,
          participant_status: responseMap.get(study.id) || "not_started",
          product: study.products,
          products: undefined,
        };
      });

      res.json({
        success: true,
        message: "Studies retrieved successfully",
        data: studiesWithStatus,
        linked_researchers: linkedResearchers,
      });
    } catch (err) {
      console.error("Get my studies error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

/**
 * Accept an invitation from a researcher (authenticated participant)
 * POST /invitation/accept-invite/:participantId
 */
router.post(
  "/accept-invite/:participantId",
  async (req: Request, res: Response<ApiResponse>) => {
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
      const { participantId } = req.params;

      // Get the user from the token
      const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(accessToken);

      if (authError || !authData.user) {
        res.status(401).json({
          success: false,
          message: "Invalid or expired token",
          error: "INVALID_TOKEN",
        });
        return;
      }

      // Find the participant record for this user
      const { data: participant, error: findError } = await supabaseAdmin
        .from("participants")
        .select("*")
        .eq("id", participantId)
        .eq("user_id", authData.user.id)
        .single();

      if (findError || !participant) {
        res.status(404).json({
          success: false,
          message: "Invitation not found",
          error: "NOT_FOUND",
        });
        return;
      }

      if (participant.status !== "pending_invitation") {
        res.status(400).json({
          success: false,
          message: "This invitation cannot be accepted",
          error: "INVALID_STATUS",
        });
        return;
      }

      // Update status to linked
      const { error: updateError } = await supabaseAdmin
        .from("participants")
        .update({
          status: "linked",
          invite_accepted_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", participantId);

      if (updateError) {
        res.status(500).json({
          success: false,
          message: "Failed to accept invitation",
          error: "UPDATE_FAILED",
        });
        return;
      }

      res.json({
        success: true,
        message: "Invitation accepted successfully",
      });
    } catch (err) {
      console.error("Accept invitation error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

/**
 * Decline an invitation from a researcher
 * POST /invitation/decline/:participantId
 */
router.post(
  "/decline/:participantId",
  async (req: Request, res: Response<ApiResponse>) => {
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
      const { participantId } = req.params;

      // Get the user from the token
      const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(accessToken);

      if (authError || !authData.user) {
        res.status(401).json({
          success: false,
          message: "Invalid or expired token",
          error: "INVALID_TOKEN",
        });
        return;
      }

      // Find and delete the participant record
      const { error } = await supabaseAdmin
        .from("participants")
        .delete()
        .eq("id", participantId)
        .eq("user_id", authData.user.id)
        .eq("status", "pending_invitation");

      if (error) {
        res.status(400).json({
          success: false,
          message: "Failed to decline invitation",
          error: error.code,
        });
        return;
      }

      res.json({
        success: true,
        message: "Invitation declined",
      });
    } catch (err) {
      console.error("Decline invitation error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

/**
 * Unlink from a researcher
 * POST /invitation/unlink/:participantId
 */
router.post(
  "/unlink/:participantId",
  async (req: Request, res: Response<ApiResponse>) => {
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
      const { participantId } = req.params;

      // Get the user from the token
      const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(accessToken);

      if (authError || !authData.user) {
        res.status(401).json({
          success: false,
          message: "Invalid or expired token",
          error: "INVALID_TOKEN",
        });
        return;
      }

      // Update status to unlinked
      const { error } = await supabaseAdmin
        .from("participants")
        .update({
          status: "unlinked",
          updated_at: new Date().toISOString(),
        })
        .eq("id", participantId)
        .eq("user_id", authData.user.id)
        .eq("status", "linked");

      if (error) {
        res.status(400).json({
          success: false,
          message: "Failed to unlink",
          error: error.code,
        });
        return;
      }

      res.json({
        success: true,
        message: "Successfully unlinked from researcher",
      });
    } catch (err) {
      console.error("Unlink error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

/**
 * Block a researcher (sets status to opted_out for this specific researcher)
 * POST /invitation/block/:participantId
 */
router.post(
  "/block/:participantId",
  async (req: Request, res: Response<ApiResponse>) => {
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
      const { participantId } = req.params;

      // Get the user from the token
      const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(accessToken);

      if (authError || !authData.user) {
        res.status(401).json({
          success: false,
          message: "Invalid or expired token",
          error: "INVALID_TOKEN",
        });
        return;
      }

      // Update status to opted_out (blocked)
      const { error } = await supabaseAdmin
        .from("participants")
        .update({
          status: "opted_out",
          updated_at: new Date().toISOString(),
        })
        .eq("id", participantId)
        .eq("user_id", authData.user.id);

      if (error) {
        res.status(400).json({
          success: false,
          message: "Failed to block researcher",
          error: error.code,
        });
        return;
      }

      res.json({
        success: true,
        message: "Researcher blocked successfully",
      });
    } catch (err) {
      console.error("Block error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

/**
 * Get pending invitations count for badge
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

      // Get the user from the token
      const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(accessToken);

      if (authError || !authData.user) {
        res.status(401).json({
          success: false,
          message: "Invalid or expired token",
          error: "INVALID_TOKEN",
        });
        return;
      }

      const { count, error } = await supabaseAdmin
        .from("participants")
        .select("*", { count: "exact", head: true })
        .eq("user_id", authData.user.id)
        .eq("status", "pending_invitation");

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
        message: "Count retrieved successfully",
        data: { count: count || 0 },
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
 * Get linked researchers with their details
 * GET /invitation/linked-researchers
 */
router.get(
  "/linked-researchers",
  async (req: Request, res: Response<ApiResponse<Array<{
    participant_id: string;
    researcher_id: string;
    email: string;
    name?: string;
    status: string;
    linked_at: string;
    study_count?: number;
  }>>>) => {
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

      // Get the user from the token
      const { data: authData, error: authError } = await supabaseAdmin.auth.getUser(accessToken);

      if (authError || !authData.user) {
        res.status(401).json({
          success: false,
          message: "Invalid or expired token",
          error: "INVALID_TOKEN",
        });
        return;
      }

      // Get all participant records for this user with researcher info
      const { data: participants, error } = await supabaseAdmin
        .from("participants")
        .select("id, status, follower_id, created_at")
        .eq("user_id", authData.user.id)
        .in("status", ["linked", "pending_invitation"]);

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      // Get researcher profiles
      const followerIds = [...new Set((participants || []).map(p => p.follower_id).filter(Boolean))];

      let researchers: Array<{
        participant_id: string;
        researcher_id: string;
        email: string;
        name?: string;
        status: string;
        linked_at: string;
        study_count?: number;
      }> = [];

      if (followerIds.length > 0) {
        const { data: profiles } = await supabaseAdmin
          .from("profiles")
          .select("id, email, full_name")
          .in("id", followerIds);

        researchers = (participants || []).map(p => {
          const profile = profiles?.find(pr => pr.id === p.follower_id);
          return {
            participant_id: p.id,
            researcher_id: p.follower_id || "",
            email: profile?.email || "",
            name: profile?.full_name || undefined,
            status: p.status,
            linked_at: p.created_at,
          };
        });
      }

      res.json({
        success: true,
        message: "Linked researchers retrieved successfully",
        data: researchers,
      });
    } catch (err) {
      console.error("Get linked researchers error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

export default router;
