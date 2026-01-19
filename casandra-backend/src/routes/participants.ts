import { Router, Response } from "express";
import { supabaseAdmin } from "../lib/supabase";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth";
import { generateInviteToken, sendInvitationEmail, sendBulkInvitationEmails } from "../lib/email";

const router = Router();

interface Participant {
  id: string;
  user_id: string | null;
  follower_id: string | null;
  email: string;
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  location: string | null;
  status: "pending_invitation" | "linked" | "unlinked" | "opted_out";
  total_tests_completed: number;
  rating: number | null;
  group_id: string | null;
  custom_fields: Record<string, unknown>;
  invite_token: string | null;
  invite_sent_at: string | null;
  invite_accepted_at: string | null;
  created_at: string;
  updated_at: string;
}

interface ParticipantWithGroup extends Participant {
  group?: {
    id: string;
    name: string;
    color: string | null;
  } | null;
  total_earnings?: number;
}

interface ParticipantGroup {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
  participant_count?: number;
}

interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
}

interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// Get all participants with pagination
router.get(
  "/",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<PaginatedResponse<ParticipantWithGroup>>>) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          success: false,
          message: "User not authenticated",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const status = req.query.status as string;
      const groupId = req.query.group_id as string;
      const productId = req.query.product_id as string;
      const notInProduct = req.query.not_in_product as string;
      const search = req.query.search as string;
      const offset = (page - 1) * limit;

      // If filtering by product, get participant IDs first
      let productParticipantIds: string[] | null = null;
      if (productId) {
        const { data: productParticipants } = await supabaseAdmin
          .from("product_participants")
          .select("participant_id")
          .eq("product_id", productId)
          .eq("status", "active");
        productParticipantIds = (productParticipants || []).map((p) => p.participant_id);
      }

      // If filtering to exclude participants already in a product
      let excludeIds: string[] | null = null;
      if (notInProduct) {
        const { data: existingParticipants } = await supabaseAdmin
          .from("product_participants")
          .select("participant_id")
          .eq("product_id", notInProduct);
        excludeIds = (existingParticipants || []).map((p) => p.participant_id);
      }

      let query = supabaseAdmin
        .from("participants")
        .select("*, participant_groups(id, name, color)", { count: "exact" })
        .eq("follower_id", userId)
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (status) {
        query = query.eq("status", status);
      }

      // Filter by group using participant_group_memberships (many-to-many)
      if (groupId) {
        const { data: groupMembers } = await supabaseAdmin
          .from("participant_group_memberships")
          .select("participant_id")
          .eq("group_id", groupId);
        
        const memberIds = (groupMembers || []).map((m: { participant_id: string }) => m.participant_id);
        
        if (memberIds.length === 0) {
          res.json({
            success: true,
            message: "Participants retrieved successfully",
            data: {
              items: [],
              total: 0,
              page,
              limit,
              totalPages: 0,
            },
          });
          return;
        }
        
        query = query.in("id", memberIds);
      }

      if (productParticipantIds !== null) {
        if (productParticipantIds.length === 0) {
          res.json({
            success: true,
            message: "Participants retrieved successfully",
            data: {
              items: [],
              total: 0,
              page,
              limit,
              totalPages: 0,
            },
          });
          return;
        }
        query = query.in("id", productParticipantIds);
      }

      if (excludeIds !== null && excludeIds.length > 0) {
        query = query.not("id", "in", `(${excludeIds.join(",")})`);
      }

      if (search) {
        query = query.or(`email.ilike.%${search}%,full_name.ilike.%${search}%,first_name.ilike.%${search}%,last_name.ilike.%${search}%`);
      }

      const { data: participants, error, count } = await query;

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      // Get earnings, product links, and group memberships for each participant
      const participantsWithDetails = await Promise.all(
        (participants || []).map(async (participant) => {
          const { data: payouts } = await supabaseAdmin
            .from("participant_payouts")
            .select("amount")
            .eq("participant_id", participant.id)
            .eq("status", "completed");

          const totalEarnings = payouts?.reduce((acc, p) => acc + Number(p.amount || 0), 0) || 0;

          // Get linked products count
          const { count: productCount } = await supabaseAdmin
            .from("product_participants")
            .select("*", { count: "exact", head: true })
            .eq("participant_id", participant.id)
            .eq("status", "active");

          // Get group memberships (many-to-many)
          const { data: groupMemberships } = await supabaseAdmin
            .from("participant_group_memberships")
            .select("group:participant_groups(id, name, color)")
            .eq("participant_id", participant.id);

          const groups = (groupMemberships || [])
            .map((m) => Array.isArray(m.group) ? m.group[0] : m.group)
            .filter((g): g is ParticipantGroup => g !== null && g !== undefined);

          return {
            ...participant,
            group: participant.participant_groups,
            groups,
            total_earnings: totalEarnings,
            linked_products_count: productCount || 0,
            participant_groups: undefined,
          };
        })
      );

      res.json({
        success: true,
        message: "Participants retrieved successfully",
        data: {
          items: participantsWithDetails,
          total: count || 0,
          page,
          limit,
          totalPages: Math.ceil((count || 0) / limit),
        },
      });
    } catch (err) {
      console.error("Get participants error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// ============ GROUPS (must be before /:id to avoid route conflicts) ============

// Get all groups
router.get(
  "/groups/all",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<ParticipantGroup[]>>) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          success: false,
          message: "User not authenticated",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const { data: groups, error } = await supabaseAdmin
        .from("participant_groups")
        .select("*")
        .eq("owner_id", userId)
        .order("name", { ascending: true });

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      // Get participant count for each group using memberships
      const groupsWithCount = await Promise.all(
        (groups || []).map(async (group) => {
          const { count } = await supabaseAdmin
            .from("participant_group_memberships")
            .select("*", { count: "exact", head: true })
            .eq("group_id", group.id);

          return {
            ...group,
            participant_count: count || 0,
          };
        })
      );

      res.json({
        success: true,
        message: "Groups retrieved successfully",
        data: groupsWithCount,
      });
    } catch (err) {
      console.error("Get groups error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Create group
router.post(
  "/groups",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<ParticipantGroup>>) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          success: false,
          message: "User not authenticated",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const { name, description, color } = req.body;

      if (!name) {
        res.status(400).json({
          success: false,
          message: "Group name is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      const { data: group, error } = await supabaseAdmin
        .from("participant_groups")
        .insert({
          name,
          description: description || null,
          color: color || "#3B82F6",
          owner_id: userId,
        })
        .select()
        .single();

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
        message: "Group created successfully",
        data: group,
      });
    } catch (err) {
      console.error("Create group error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Update group
router.put(
  "/groups/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<ParticipantGroup>>) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          success: false,
          message: "User not authenticated",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const { id } = req.params;
      const { name, description, color } = req.body;

      const { data: group, error } = await supabaseAdmin
        .from("participant_groups")
        .update({
          name,
          description,
          color,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("owner_id", userId)
        .select()
        .single();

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
        message: "Group updated successfully",
        data: group,
      });
    } catch (err) {
      console.error("Update group error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Delete group
router.delete(
  "/groups/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          success: false,
          message: "User not authenticated",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const { id } = req.params;

      // First, remove group_id from all participants in this group (only for this follower's participants)
      await supabaseAdmin.from("participants").update({ group_id: null }).eq("group_id", id).eq("follower_id", userId);

      const { error } = await supabaseAdmin.from("participant_groups").delete().eq("id", id).eq("owner_id", userId);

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
        message: "Group deleted successfully",
      });
    } catch (err) {
      console.error("Delete group error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Check if email exists in participants or Casandra (must be before /:id to avoid route conflicts)
router.get(
  "/check-email",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<{
    exists: boolean;
    status?: string;
    in_casandra?: boolean;
    participant_id?: string;
  }>>) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          success: false,
          message: "User not authenticated",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const email = req.query.email as string;
      if (!email) {
        res.status(400).json({
          success: false,
          message: "Email is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      // First check if participant already exists for this researcher
      const { data: existingParticipant } = await supabaseAdmin
        .from("participants")
        .select("id, status, user_id")
        .ilike("email", email)
        .eq("follower_id", userId)
        .single();

      if (existingParticipant) {
        res.json({
          success: true,
          message: "Participant found",
          data: {
            exists: true,
            status: existingParticipant.status,
            in_casandra: !!existingParticipant.user_id,
            participant_id: existingParticipant.id,
          },
        });
        return;
      }

      // Check if email belongs to an existing Casandra user (in profiles table)
      const { data: existingProfile } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .ilike("email", email)
        .single();

      if (existingProfile) {
        res.json({
          success: true,
          message: "User exists in Casandra",
          data: {
            exists: false,
            in_casandra: true,
          },
        });
        return;
      }

      // Email is completely new
      res.json({
        success: true,
        message: "New user",
        data: {
          exists: false,
          in_casandra: false,
        },
      });
    } catch (err) {
      console.error("Check email error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Get single participant
router.get(
  "/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<ParticipantWithGroup>>) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          success: false,
          message: "User not authenticated",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const { id } = req.params;

      const { data: participant, error } = await supabaseAdmin
        .from("participants")
        .select("*, participant_groups(id, name, color)")
        .eq("id", id)
        .eq("follower_id", userId)
        .single();

      if (error) {
        res.status(404).json({
          success: false,
          message: "Participant not found",
          error: "NOT_FOUND",
        });
        return;
      }

      // Get earnings
      const { data: payouts } = await supabaseAdmin
        .from("participant_payouts")
        .select("amount")
        .eq("participant_id", id)
        .eq("status", "completed");

      const totalEarnings = payouts?.reduce((acc, p) => acc + Number(p.amount || 0), 0) || 0;

      res.json({
        success: true,
        message: "Participant retrieved successfully",
        data: {
          ...participant,
          group: participant.participant_groups,
          total_earnings: totalEarnings,
          participant_groups: undefined,
        },
      });
    } catch (err) {
      console.error("Get participant error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Create participant and send invitation
router.post(
  "/",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<Participant & { invite_email_sent?: boolean }>>) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          success: false,
          message: "User not authenticated",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const { email, full_name, first_name, last_name, phone, location, group_id, custom_fields, send_invite = true } = req.body;

      if (!email) {
        res.status(400).json({
          success: false,
          message: "Email is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      // Check if participant already exists for this follower
      const { data: existing } = await supabaseAdmin
        .from("participants")
        .select("id")
        .eq("email", email)
        .eq("follower_id", userId)
        .single();

      if (existing) {
        res.status(400).json({
          success: false,
          message: "A participant with this email already exists",
          error: "DUPLICATE_EMAIL",
        });
        return;
      }

      // Check if this email belongs to an existing user (auto-link)
      // Use ilike for case-insensitive email matching
      const { data: existingProfile } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .ilike("email", email)
        .single();

      // Check if the target user has participation enabled
      let canSendInvitation = true;
      let participationOptedOut = false;
      if (existingProfile?.id) {
        const { data: userData } = await supabaseAdmin.auth.admin.getUserById(existingProfile.id);
        const participationEnabled = userData?.user?.user_metadata?.participation_enabled;
        if (participationEnabled === false) {
          canSendInvitation = false;
          participationOptedOut = true;
        }
      }

      // Always start with pending_invitation - participant must accept the invite
      // Only exception is if they've opted out of participation entirely
      const participantStatus: "pending_invitation" | "opted_out" = participationOptedOut
        ? "opted_out"
        : "pending_invitation";

      // Generate invite token
      const inviteToken = generateInviteToken();

      const { data: participant, error } = await supabaseAdmin
        .from("participants")
        .insert({
          email,
          full_name: full_name || null,
          first_name: first_name || null,
          last_name: last_name || null,
          phone: phone || null,
          location: location || null,
          group_id: group_id || null,
          custom_fields: custom_fields || {},
          status: participantStatus,
          invite_token: inviteToken,
          invite_sent_at: send_invite && canSendInvitation ? new Date().toISOString() : null,
          follower_id: userId,
          user_id: existingProfile?.id || null,
        })
        .select()
        .single();

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      // Send invitation email if requested and participation is enabled
      // For new users: send signup invitation email
      // For existing users: they'll see the invitation in their dashboard (no email needed for now)
      let emailSent = false;
      if (send_invite && !existingProfile && canSendInvitation) {
        const emailResult = await sendInvitationEmail(
          email,
          full_name || first_name,
          inviteToken
        );
        emailSent = emailResult.success;
      }

      res.status(201).json({
        success: true,
        message: participationOptedOut
          ? "Participant added but has opted out of participation"
          : existingProfile
            ? "Invitation sent to existing Casandra user"
            : emailSent
              ? "Participant invited successfully"
              : "Participant created (invitation email not sent)",
        data: {
          ...participant,
          invite_email_sent: emailSent,
          is_existing_user: !!existingProfile,
        },
      });
    } catch (err) {
      console.error("Create participant error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Update participant
router.put(
  "/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<Participant>>) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          success: false,
          message: "User not authenticated",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const { id } = req.params;
      const { email, full_name, first_name, last_name, phone, location, status, group_id, custom_fields } = req.body;

      const { data: participant, error } = await supabaseAdmin
        .from("participants")
        .update({
          email,
          full_name,
          first_name,
          last_name,
          phone,
          location,
          status,
          group_id,
          custom_fields,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("follower_id", userId)
        .select()
        .single();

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
        message: "Participant updated successfully",
        data: participant,
      });
    } catch (err) {
      console.error("Update participant error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Delete participant
router.delete(
  "/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          success: false,
          message: "User not authenticated",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const { id } = req.params;

      const { error } = await supabaseAdmin.from("participants").delete().eq("id", id).eq("follower_id", userId);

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
        message: "Participant deleted successfully",
      });
    } catch (err) {
      console.error("Delete participant error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// ============ INVITATIONS ============

// Resend invitation email
router.post(
  "/:id/resend-invite",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          success: false,
          message: "User not authenticated",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const { id } = req.params;

      // Get the participant (only if owned by current user)
      const { data: participant, error: fetchError } = await supabaseAdmin
        .from("participants")
        .select("*")
        .eq("id", id)
        .eq("follower_id", userId)
        .single();

      if (fetchError || !participant) {
        res.status(404).json({
          success: false,
          message: "Participant not found",
          error: "NOT_FOUND",
        });
        return;
      }

      // Check if opted out - cannot resend
      if (participant.status === "opted_out") {
        res.status(400).json({
          success: false,
          message: "This participant has opted out of receiving invitations",
          error: "OPTED_OUT",
        });
        return;
      }

      // Check if already linked
      if (participant.status === "linked") {
        res.status(400).json({
          success: false,
          message: "This participant is already linked",
          error: "ALREADY_LINKED",
        });
        return;
      }

      // Only allow resend for pending_invitation or unlinked statuses
      if (participant.status !== "pending_invitation" && participant.status !== "unlinked") {
        res.status(400).json({
          success: false,
          message: "Can only resend invitations to pending or unlinked participants",
          error: "INVALID_STATUS",
        });
        return;
      }

      // Check if target user has participation enabled (if user_id exists)
      if (participant.user_id) {
        const { data: userData } = await supabaseAdmin.auth.admin.getUserById(participant.user_id);
        if (userData?.user?.user_metadata?.participation_enabled === false) {
          res.status(400).json({
            success: false,
            message: "This participant has disabled participation",
            error: "PARTICIPATION_DISABLED",
          });
          return;
        }
      }

      // Generate a new invite token if not exists
      let inviteToken = participant.invite_token;
      if (!inviteToken) {
        inviteToken = generateInviteToken();
      }

      // Update the invite_sent_at timestamp and token
      const { error: updateError } = await supabaseAdmin
        .from("participants")
        .update({
          invite_token: inviteToken,
          invite_sent_at: new Date().toISOString(),
          status: "pending_invitation",
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);

      if (updateError) {
        res.status(500).json({
          success: false,
          message: "Failed to update participant",
          error: "UPDATE_FAILED",
        });
        return;
      }

      // Send the email (don't block on failure - participant record is already updated)
      const emailResult = await sendInvitationEmail(
        participant.email,
        participant.full_name || participant.first_name,
        inviteToken
      );

      if (!emailResult.success) {
        // Return success but with a warning that email failed
        res.json({
          success: true,
          message: `Invitation updated but email failed to send: ${emailResult.error || "Unknown error"}`,
          data: { email_sent: false },
        });
        return;
      }

      res.json({
        success: true,
        message: "Invitation resent successfully",
        data: { email_sent: true },
      });
    } catch (err) {
      console.error("Resend invite error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Bulk invite participants
router.post(
  "/bulk/invite",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          success: false,
          message: "User not authenticated",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const { participants } = req.body;

      if (!participants || !Array.isArray(participants) || participants.length === 0) {
        res.status(400).json({
          success: false,
          message: "Participants array is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      const results: Array<{
        email: string;
        success: boolean;
        error?: string;
        id?: string;
      }> = [];

      // Process each participant
      const invitations: Array<{
        email: string;
        name: string | null;
        inviteToken: string;
      }> = [];

      for (const participantData of participants) {
        const { email, full_name, first_name, last_name, phone, location, group_id, custom_fields } = participantData;

        if (!email) {
          results.push({
            email: email || "unknown",
            success: false,
            error: "Email is required",
          });
          continue;
        }

        // Check if email already exists for this follower
        const { data: existing } = await supabaseAdmin
          .from("participants")
          .select("id")
          .eq("email", email)
          .eq("follower_id", userId)
          .single();

        if (existing) {
          results.push({
            email,
            success: false,
            error: "Participant with this email already exists",
            id: existing.id,
          });
          continue;
        }

        // Check if this email belongs to an existing user (auto-link)
        // Use ilike for case-insensitive email matching
        const { data: existingProfile } = await supabaseAdmin
          .from("profiles")
          .select("id")
          .ilike("email", email)
          .single();

        // Check if the target user has participation enabled
        let canSendInvitation = true;
        let participationOptedOut = false;
        if (existingProfile?.id) {
          const { data: userData } = await supabaseAdmin.auth.admin.getUserById(existingProfile.id);
          const participationEnabled = userData?.user?.user_metadata?.participation_enabled;
          if (participationEnabled === false) {
            canSendInvitation = false;
            participationOptedOut = true;
          }
        }

        // Always start with pending_invitation - participant must accept the invite
        // Only exception is if they've opted out of participation entirely
        const participantStatus: "pending_invitation" | "opted_out" = participationOptedOut
          ? "opted_out"
          : "pending_invitation";

        // Generate invite token
        const inviteToken = generateInviteToken();

        // Create the participant
        const { data: participant, error } = await supabaseAdmin
          .from("participants")
          .insert({
            email,
            full_name: full_name || null,
            first_name: first_name || null,
            last_name: last_name || null,
            phone: phone || null,
            location: location || null,
            group_id: group_id || null,
            custom_fields: custom_fields || {},
            status: participantStatus,
            invite_token: inviteToken,
            invite_sent_at: canSendInvitation ? new Date().toISOString() : null,
            follower_id: userId,
            user_id: existingProfile?.id || null,
          })
          .select()
          .single();

        if (error) {
          results.push({
            email,
            success: false,
            error: error.message,
          });
          continue;
        }

        results.push({
          email,
          success: true,
          id: participant.id,
        });

        // Add to invitations list for bulk email (only if user doesn't exist and not opted out)
        if (!existingProfile && canSendInvitation) {
          invitations.push({
            email,
            name: full_name || first_name || null,
            inviteToken,
          });
        }
      }

      // Send bulk invitation emails
      if (invitations.length > 0) {
        const emailResults = await sendBulkInvitationEmails(invitations);

        // Update results with email status
        for (const emailResult of emailResults) {
          const resultIndex = results.findIndex(r => r.email === emailResult.email && r.success);
          if (resultIndex !== -1 && !emailResult.result.success) {
            results[resultIndex] = {
              ...results[resultIndex],
              error: "Created but email failed: " + emailResult.result.error,
            };
          }
        }
      }

      const successCount = results.filter(r => r.success).length;
      const failCount = results.filter(r => !r.success).length;

      res.json({
        success: true,
        message: `Invited ${successCount} participants. ${failCount > 0 ? `${failCount} failed.` : ""}`,
        data: {
          results,
          summary: {
            total: participants.length,
            success: successCount,
            failed: failCount,
          },
        },
      });
    } catch (err) {
      console.error("Bulk invite error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);


// Get participant's test history
router.get(
  "/:id/history",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          success: false,
          message: "User not authenticated",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const { id } = req.params;

      // Verify the participant belongs to this user
      const { data: participant, error: participantError } = await supabaseAdmin
        .from("participants")
        .select("id")
        .eq("id", id)
        .eq("follower_id", userId)
        .single();

      if (participantError || !participant) {
        res.status(404).json({
          success: false,
          message: "Participant not found",
          error: "NOT_FOUND",
        });
        return;
      }

      const { data: responses, error } = await supabaseAdmin
        .from("study_responses")
        .select("*, studies(id, name, product_id, products(name))")
        .eq("participant_id", id)
        .order("created_at", { ascending: false });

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
        message: "History retrieved successfully",
        data: responses || [],
      });
    } catch (err) {
      console.error("Get history error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// ==================== PARTICIPANT GROUP MEMBERSHIPS ====================

interface ParticipantGroupMembership {
  id: string;
  participant_id: string;
  group_id: string;
  created_at: string;
}

// Get groups for a participant
router.get(
  "/:id/groups",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<ParticipantGroup[]>>) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          success: false,
          message: "User not authenticated",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const { id } = req.params;

      // Verify the participant belongs to this user
      const { data: participant, error: participantError } = await supabaseAdmin
        .from("participants")
        .select("id")
        .eq("id", id)
        .eq("follower_id", userId)
        .single();

      if (participantError || !participant) {
        res.status(404).json({
          success: false,
          message: "Participant not found",
          error: "NOT_FOUND",
        });
        return;
      }

      const { data: memberships, error } = await supabaseAdmin
        .from("participant_group_memberships")
        .select("*, group:participant_groups(*)")
        .eq("participant_id", id);

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      const groups = memberships?.map((m: { group: ParticipantGroup }) => m.group) || [];

      res.json({
        success: true,
        message: "Groups retrieved successfully",
        data: groups,
      });
    } catch (err) {
      console.error("Get participant groups error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Bulk add participants to a group
router.post(
  "/bulk/add-to-group",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          success: false,
          message: "User not authenticated",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const { participant_ids, group_id } = req.body;

      if (!participant_ids || !Array.isArray(participant_ids) || participant_ids.length === 0) {
        res.status(400).json({
          success: false,
          message: "Participant IDs are required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      if (!group_id) {
        res.status(400).json({
          success: false,
          message: "Group ID is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      // Verify the group belongs to this user
      const { data: group, error: groupError } = await supabaseAdmin
        .from("participant_groups")
        .select("id")
        .eq("id", group_id)
        .eq("owner_id", userId)
        .single();

      if (groupError || !group) {
        res.status(404).json({
          success: false,
          message: "Group not found",
          error: "NOT_FOUND",
        });
        return;
      }

      // Verify all participants belong to this user
      const { data: validParticipants } = await supabaseAdmin
        .from("participants")
        .select("id")
        .eq("follower_id", userId)
        .in("id", participant_ids);

      const validParticipantIds = validParticipants?.map((p: { id: string }) => p.id) || [];

      // Get existing memberships to avoid duplicates
      const { data: existing } = await supabaseAdmin
        .from("participant_group_memberships")
        .select("participant_id")
        .eq("group_id", group_id)
        .in("participant_id", validParticipantIds);

      const existingParticipantIds = new Set(existing?.map((e: { participant_id: string }) => e.participant_id) || []);
      const newMemberships = validParticipantIds
        .filter((id: string) => !existingParticipantIds.has(id))
        .map((participant_id: string) => ({
          participant_id,
          group_id,
        }));

      if (newMemberships.length > 0) {
        const { error } = await supabaseAdmin
          .from("participant_group_memberships")
          .insert(newMemberships);

        if (error) {
          res.status(400).json({
            success: false,
            message: error.message,
            error: error.code,
          });
          return;
        }
      }

      res.json({
        success: true,
        message: `Added ${newMemberships.length} participants to group`,
      });
    } catch (err) {
      console.error("Bulk add to group error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Bulk remove participants from a group
router.post(
  "/bulk/remove-from-group",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          success: false,
          message: "User not authenticated",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const { participant_ids, group_id } = req.body;

      if (!participant_ids || !Array.isArray(participant_ids) || participant_ids.length === 0) {
        res.status(400).json({
          success: false,
          message: "Participant IDs are required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      if (!group_id) {
        res.status(400).json({
          success: false,
          message: "Group ID is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      // Verify the group belongs to this user
      const { data: group, error: groupError } = await supabaseAdmin
        .from("participant_groups")
        .select("id")
        .eq("id", group_id)
        .eq("owner_id", userId)
        .single();

      if (groupError || !group) {
        res.status(404).json({
          success: false,
          message: "Group not found",
          error: "NOT_FOUND",
        });
        return;
      }

      // Verify all participants belong to this user and only delete for valid participants
      const { data: validParticipants } = await supabaseAdmin
        .from("participants")
        .select("id")
        .eq("follower_id", userId)
        .in("id", participant_ids);

      const validParticipantIds = validParticipants?.map((p: { id: string }) => p.id) || [];

      if (validParticipantIds.length === 0) {
        res.json({
          success: true,
          message: "No participants to remove",
        });
        return;
      }

      const { error, count } = await supabaseAdmin
        .from("participant_group_memberships")
        .delete()
        .eq("group_id", group_id)
        .in("participant_id", validParticipantIds);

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
        message: `Removed ${count || 0} participants from group`,
      });
    } catch (err) {
      console.error("Bulk remove from group error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Get all memberships for multiple participants (for display)
router.post(
  "/bulk/get-groups",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<Record<string, ParticipantGroup[]>>>) => {
    try {
      const userId = req.user?.id;
      if (!userId) {
        res.status(401).json({
          success: false,
          message: "User not authenticated",
          error: "UNAUTHORIZED",
        });
        return;
      }

      const { participant_ids } = req.body;

      if (!participant_ids || !Array.isArray(participant_ids) || participant_ids.length === 0) {
        res.status(400).json({
          success: false,
          message: "Participant IDs are required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      // Verify all participants belong to this user
      const { data: validParticipants } = await supabaseAdmin
        .from("participants")
        .select("id")
        .eq("follower_id", userId)
        .in("id", participant_ids);

      const validParticipantIds = validParticipants?.map((p: { id: string }) => p.id) || [];

      if (validParticipantIds.length === 0) {
        res.json({
          success: true,
          message: "Groups retrieved successfully",
          data: {},
        });
        return;
      }

      const { data: memberships, error } = await supabaseAdmin
        .from("participant_group_memberships")
        .select("participant_id, group:participant_groups(*)")
        .in("participant_id", validParticipantIds);

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      // Group by participant_id
      const groupsByParticipant: Record<string, ParticipantGroup[]> = {};
      for (const m of memberships || []) {
        if (!groupsByParticipant[m.participant_id]) {
          groupsByParticipant[m.participant_id] = [];
        }
        if (m.group) {
          const group = Array.isArray(m.group) ? m.group[0] : m.group;
          if (group) {
            groupsByParticipant[m.participant_id].push(group as ParticipantGroup);
          }
        }
      }

      res.json({
        success: true,
        message: "Groups retrieved successfully",
        data: groupsByParticipant,
      });
    } catch (err) {
      console.error("Bulk get groups error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Suppress unused variable warning
void ({} as ParticipantGroupMembership);

export default router;
