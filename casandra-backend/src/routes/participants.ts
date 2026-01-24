import { Router, Response } from "express";
import { supabaseAdmin } from "../lib/supabase";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth";

const router = Router();

// Simplified participant interface - no invitation status tracking
interface Participant {
  id: string;
  user_id: string | null;
  owner_id: string | null;
  email: string;
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  location: string | null;
  total_tests_completed: number;
  rating: number | null;
  group_id: string | null;
  custom_fields: Record<string, unknown>;
  reward_enabled: boolean;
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

// Get current user's participant record (for logged-in participants)
// Auto-creates a participant record if one doesn't exist
router.get(
  "/me",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<Participant | null>>) => {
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

      // Get participant record for current user
      const { data: existingParticipant, error } = await supabaseAdmin
        .from("participants")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      // If participant exists, return it
      if (existingParticipant) {
        res.json({
          success: true,
          message: "Participant found",
          data: existingParticipant,
        });
        return;
      }

      // No participant record exists - create one
      // First get user's profile info
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("email, name")
        .eq("id", userId)
        .single();

      if (!profile?.email) {
        res.json({
          success: true,
          message: "No participant record and unable to create one",
          data: null,
        });
        return;
      }

      // Create participant record for this user
      // Note: owner_id is null because this is a self-created record for participation purposes
      // It should NOT appear in any researcher's managed participants list
      const { data: newParticipant, error: createError } = await supabaseAdmin
        .from("participants")
        .insert({
          email: profile.email,
          full_name: profile.name || null,
          user_id: userId,
          owner_id: null, // No owner - this is for the user's own participation, not managed by a researcher
          status: "active",
          custom_fields: {},
        })
        .select()
        .single();

      if (createError) {
        // If duplicate error, try to fetch by email (race condition)
        if (createError.code === "23505") {
          const { data: existingByEmail } = await supabaseAdmin
            .from("participants")
            .select("*")
            .eq("user_id", userId)
            .maybeSingle();

          if (existingByEmail) {
            res.json({
              success: true,
              message: "Participant found",
              data: existingByEmail,
            });
            return;
          }
        }

        res.status(400).json({
          success: false,
          message: createError.message,
          error: createError.code,
        });
        return;
      }

      res.json({
        success: true,
        message: "Participant created",
        data: newParticipant,
      });
    } catch (err) {
      console.error("Get my participant error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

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

      // Query participants by owner_id (the researcher who added them)
      let query = supabaseAdmin
        .from("participants")
        .select("*, participant_groups(id, name, color)", { count: "exact" })
        .or(`owner_id.eq.${userId},follower_id.eq.${userId}`)
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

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

      // First, remove group_id from all participants in this group (only for this researcher's participants)
      await supabaseAdmin.from("participants").update({ group_id: null }).eq("group_id", id).or(`owner_id.eq.${userId},follower_id.eq.${userId}`);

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

// Check if email already exists in researcher's participants (must be before /:id to avoid route conflicts)
router.get(
  "/check-email",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<{
    exists: boolean;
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

      // Check if participant already exists for this researcher
      const { data: existingParticipant } = await supabaseAdmin
        .from("participants")
        .select("id")
        .ilike("email", email)
        .or(`owner_id.eq.${userId},follower_id.eq.${userId}`)
        .single();

      if (existingParticipant) {
        res.json({
          success: true,
          message: "Participant already exists",
          data: {
            exists: true,
            participant_id: existingParticipant.id,
          },
        });
        return;
      }

      // Email is available
      res.json({
        success: true,
        message: "Email is available",
        data: {
          exists: false,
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
        .or(`owner_id.eq.${userId},follower_id.eq.${userId}`)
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

// Create participant (simple contact - no invitation logic)
router.post(
  "/",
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

      const { email, full_name, first_name, last_name, phone, location, group_id, custom_fields } = req.body;

      if (!email) {
        res.status(400).json({
          success: false,
          message: "Email is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      // Check if participant already exists for this researcher
      const { data: existing } = await supabaseAdmin
        .from("participants")
        .select("id")
        .ilike("email", email)
        .or(`owner_id.eq.${userId},follower_id.eq.${userId}`)
        .single();

      if (existing) {
        res.status(400).json({
          success: false,
          message: "A participant with this email already exists",
          error: "DUPLICATE_EMAIL",
        });
        return;
      }

      // Check if this email belongs to an existing Casandra user
      const { data: existingProfile } = await supabaseAdmin
        .from("profiles")
        .select("id")
        .ilike("email", email)
        .single();

      // Create the participant as a simple contact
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
          status: "active",
          owner_id: userId,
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

      res.status(201).json({
        success: true,
        message: "Participant added successfully",
        data: participant,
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
      const { email, full_name, first_name, last_name, phone, location, group_id, custom_fields, reward_enabled } = req.body;

      // First verify the participant belongs to this researcher
      const { data: existing } = await supabaseAdmin
        .from("participants")
        .select("id")
        .eq("id", id)
        .or(`owner_id.eq.${userId},follower_id.eq.${userId}`)
        .single();

      if (!existing) {
        res.status(404).json({
          success: false,
          message: "Participant not found",
          error: "NOT_FOUND",
        });
        return;
      }

      // Build update object, only including defined fields
      const updateData: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (email !== undefined) updateData.email = email;
      if (full_name !== undefined) updateData.full_name = full_name;
      if (first_name !== undefined) updateData.first_name = first_name;
      if (last_name !== undefined) updateData.last_name = last_name;
      if (phone !== undefined) updateData.phone = phone;
      if (location !== undefined) updateData.location = location;
      if (group_id !== undefined) updateData.group_id = group_id;
      if (custom_fields !== undefined) updateData.custom_fields = custom_fields;
      if (reward_enabled !== undefined) updateData.reward_enabled = reward_enabled;

      const { data: participant, error } = await supabaseAdmin
        .from("participants")
        .update(updateData)
        .eq("id", id)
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

      // First verify the participant belongs to this researcher
      const { data: existing } = await supabaseAdmin
        .from("participants")
        .select("id")
        .eq("id", id)
        .or(`owner_id.eq.${userId},follower_id.eq.${userId}`)
        .single();

      if (!existing) {
        res.status(404).json({
          success: false,
          message: "Participant not found",
          error: "NOT_FOUND",
        });
        return;
      }

      const { error } = await supabaseAdmin.from("participants").delete().eq("id", id);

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

// ============ BULK OPERATIONS ============

// Bulk add participants (simple contact creation - no invitations)
router.post(
  "/bulk/add",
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

        // Check if email already exists for this researcher
        const { data: existing } = await supabaseAdmin
          .from("participants")
          .select("id")
          .ilike("email", email)
          .or(`owner_id.eq.${userId},follower_id.eq.${userId}`)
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

        // Check if this email belongs to an existing Casandra user
        const { data: existingProfile } = await supabaseAdmin
          .from("profiles")
          .select("id")
          .ilike("email", email)
          .single();

        // Create the participant as a simple contact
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
            status: "active",
            owner_id: userId,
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
      }

      const successCount = results.filter(r => r.success).length;
      const failCount = results.filter(r => !r.success).length;

      res.json({
        success: true,
        message: `Added ${successCount} participants. ${failCount > 0 ? `${failCount} failed.` : ""}`,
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
      console.error("Bulk add error:", err);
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

      // Verify the participant belongs to this researcher
      const { data: participant, error: participantError } = await supabaseAdmin
        .from("participants")
        .select("id")
        .eq("id", id)
        .or(`owner_id.eq.${userId},follower_id.eq.${userId}`)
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

      // Verify the participant belongs to this researcher
      const { data: participant, error: participantError } = await supabaseAdmin
        .from("participants")
        .select("id")
        .eq("id", id)
        .or(`owner_id.eq.${userId},follower_id.eq.${userId}`)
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

      // Verify all participants belong to this researcher
      const { data: validParticipants } = await supabaseAdmin
        .from("participants")
        .select("id")
        .or(`owner_id.eq.${userId},follower_id.eq.${userId}`)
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

      // Verify all participants belong to this researcher and only delete for valid participants
      const { data: validParticipants } = await supabaseAdmin
        .from("participants")
        .select("id")
        .or(`owner_id.eq.${userId},follower_id.eq.${userId}`)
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

      // Verify all participants belong to this researcher
      const { data: validParticipants } = await supabaseAdmin
        .from("participants")
        .select("id")
        .or(`owner_id.eq.${userId},follower_id.eq.${userId}`)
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
