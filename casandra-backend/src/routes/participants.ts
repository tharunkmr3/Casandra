import { Router, Response } from "express";
import { supabaseAdmin } from "../lib/supabase";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth";

const router = Router();

interface Tester {
  id: string;
  user_id: string | null;
  email: string;
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
  phone: string | null;
  location: string | null;
  status: "pending" | "active" | "inactive" | "blocked";
  total_tests_completed: number;
  rating: number | null;
  group_id: string | null;
  custom_fields: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

interface TesterWithGroup extends Tester {
  group?: {
    id: string;
    name: string;
    color: string | null;
  } | null;
  total_earnings?: number;
}

interface TesterGroup {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  created_at: string;
  updated_at: string;
  tester_count?: number;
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

// Get all testers/participants with pagination
router.get(
  "/",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<PaginatedResponse<TesterWithGroup>>>) => {
    try {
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
          .select("tester_id")
          .eq("product_id", productId)
          .eq("status", "active");
        productParticipantIds = (productParticipants || []).map((p) => p.tester_id);
      }

      // If filtering to exclude participants already in a product
      let excludeIds: string[] | null = null;
      if (notInProduct) {
        const { data: existingParticipants } = await supabaseAdmin
          .from("product_participants")
          .select("tester_id")
          .eq("product_id", notInProduct);
        excludeIds = (existingParticipants || []).map((p) => p.tester_id);
      }

      let query = supabaseAdmin
        .from("testers")
        .select("*, tester_groups(id, name, color)", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (status) {
        query = query.eq("status", status);
      }

      // Filter by group using tester_group_memberships (many-to-many)
      if (groupId) {
        const { data: groupMembers } = await supabaseAdmin
          .from("tester_group_memberships")
          .select("tester_id")
          .eq("group_id", groupId);
        
        const memberIds = (groupMembers || []).map((m: { tester_id: string }) => m.tester_id);
        
        if (memberIds.length === 0) {
          // No members in this group, return empty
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
          // No participants in this product, return empty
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

      const { data: testers, error, count } = await query;

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      // Get earnings, product links, and group memberships for each tester
      const testersWithDetails = await Promise.all(
        (testers || []).map(async (tester) => {
          const { data: payouts } = await supabaseAdmin
            .from("tester_payouts")
            .select("amount")
            .eq("tester_id", tester.id)
            .eq("status", "completed");

          const totalEarnings = payouts?.reduce((acc, p) => acc + Number(p.amount || 0), 0) || 0;

          // Get linked products count
          const { count: productCount } = await supabaseAdmin
            .from("product_participants")
            .select("*", { count: "exact", head: true })
            .eq("tester_id", tester.id)
            .eq("status", "active");

          // Get group memberships (many-to-many)
          const { data: groupMemberships } = await supabaseAdmin
            .from("tester_group_memberships")
            .select("group:tester_groups(id, name, color)")
            .eq("tester_id", tester.id);

          const groups = (groupMemberships || [])
            .map((m: { group: TesterGroup | null }) => m.group)
            .filter((g: TesterGroup | null): g is TesterGroup => g !== null);

          return {
            ...tester,
            group: tester.tester_groups, // Keep legacy single group for backwards compatibility
            groups, // New array of groups from memberships
            total_earnings: totalEarnings,
            linked_products_count: productCount || 0,
            tester_groups: undefined,
          };
        })
      );

      res.json({
        success: true,
        message: "Participants retrieved successfully",
        data: {
          items: testersWithDetails,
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

// Get single tester
router.get(
  "/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<TesterWithGroup>>) => {
    try {
      const { id } = req.params;

      const { data: tester, error } = await supabaseAdmin
        .from("testers")
        .select("*, tester_groups(id, name, color)")
        .eq("id", id)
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
        .from("tester_payouts")
        .select("amount")
        .eq("tester_id", id)
        .eq("status", "completed");

      const totalEarnings = payouts?.reduce((acc, p) => acc + Number(p.amount || 0), 0) || 0;

      res.json({
        success: true,
        message: "Participant retrieved successfully",
        data: {
          ...tester,
          group: tester.tester_groups,
          total_earnings: totalEarnings,
          tester_groups: undefined,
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

// Create tester/participant
router.post(
  "/",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<Tester>>) => {
    try {
      const { email, full_name, first_name, last_name, phone, location, group_id, custom_fields } = req.body;

      if (!email) {
        res.status(400).json({
          success: false,
          message: "Email is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      const { data: tester, error } = await supabaseAdmin
        .from("testers")
        .insert({
          email,
          full_name: full_name || null,
          first_name: first_name || null,
          last_name: last_name || null,
          phone: phone || null,
          location: location || null,
          group_id: group_id || null,
          custom_fields: custom_fields || {},
          status: "pending",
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
        message: "Participant created successfully",
        data: tester,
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

// Update tester
router.put(
  "/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<Tester>>) => {
    try {
      const { id } = req.params;
      const { email, full_name, first_name, last_name, phone, location, status, group_id, custom_fields } = req.body;

      const { data: tester, error } = await supabaseAdmin
        .from("testers")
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
        data: tester,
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

// Delete tester
router.delete(
  "/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const { id } = req.params;

      const { error } = await supabaseAdmin.from("testers").delete().eq("id", id);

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

// ============ GROUPS ============

// Get all groups
router.get(
  "/groups/all",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<TesterGroup[]>>) => {
    try {
      const { data: groups, error } = await supabaseAdmin
        .from("tester_groups")
        .select("*")
        .order("name", { ascending: true });

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      // Get tester count for each group
      const groupsWithCount = await Promise.all(
        (groups || []).map(async (group) => {
          const { count } = await supabaseAdmin
            .from("testers")
            .select("*", { count: "exact", head: true })
            .eq("group_id", group.id);

          return {
            ...group,
            tester_count: count || 0,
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
  async (req: AuthenticatedRequest, res: Response<ApiResponse<TesterGroup>>) => {
    try {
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
        .from("tester_groups")
        .insert({
          name,
          description: description || null,
          color: color || "#3B82F6",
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
  async (req: AuthenticatedRequest, res: Response<ApiResponse<TesterGroup>>) => {
    try {
      const { id } = req.params;
      const { name, description, color } = req.body;

      const { data: group, error } = await supabaseAdmin
        .from("tester_groups")
        .update({
          name,
          description,
          color,
          updated_at: new Date().toISOString(),
        })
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
      const { id } = req.params;

      // First, remove group_id from all testers in this group
      await supabaseAdmin.from("testers").update({ group_id: null }).eq("group_id", id);

      const { error } = await supabaseAdmin.from("tester_groups").delete().eq("id", id);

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

// Get participant's test history
router.get(
  "/:id/history",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const { id } = req.params;

      const { data: responses, error } = await supabaseAdmin
        .from("study_responses")
        .select("*, studies(id, name, product_id, products(name))")
        .eq("tester_id", id)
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

// ==================== TESTER GROUP MEMBERSHIPS ====================

interface TesterGroupMembership {
  id: string;
  tester_id: string;
  group_id: string;
  created_at: string;
}

// Get groups for a participant
router.get(
  "/:id/groups",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<TesterGroup[]>>) => {
    try {
      const { id } = req.params;

      const { data: memberships, error } = await supabaseAdmin
        .from("tester_group_memberships")
        .select("*, group:tester_groups(*)")
        .eq("tester_id", id);

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      const groups = memberships?.map((m: { group: TesterGroup }) => m.group) || [];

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
      const { tester_ids, group_id } = req.body;

      if (!tester_ids || !Array.isArray(tester_ids) || tester_ids.length === 0) {
        res.status(400).json({
          success: false,
          message: "Tester IDs are required",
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

      // Get existing memberships to avoid duplicates
      const { data: existing } = await supabaseAdmin
        .from("tester_group_memberships")
        .select("tester_id")
        .eq("group_id", group_id)
        .in("tester_id", tester_ids);

      const existingTesterIds = new Set(existing?.map((e: { tester_id: string }) => e.tester_id) || []);
      const newMemberships = tester_ids
        .filter((id: string) => !existingTesterIds.has(id))
        .map((tester_id: string) => ({
          tester_id,
          group_id,
        }));

      if (newMemberships.length > 0) {
        const { error } = await supabaseAdmin
          .from("tester_group_memberships")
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
      const { tester_ids, group_id } = req.body;

      if (!tester_ids || !Array.isArray(tester_ids) || tester_ids.length === 0) {
        res.status(400).json({
          success: false,
          message: "Tester IDs are required",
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

      const { error, count } = await supabaseAdmin
        .from("tester_group_memberships")
        .delete()
        .eq("group_id", group_id)
        .in("tester_id", tester_ids);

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
  async (req: AuthenticatedRequest, res: Response<ApiResponse<Record<string, TesterGroup[]>>>) => {
    try {
      const { tester_ids } = req.body;

      if (!tester_ids || !Array.isArray(tester_ids) || tester_ids.length === 0) {
        res.status(400).json({
          success: false,
          message: "Tester IDs are required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      const { data: memberships, error } = await supabaseAdmin
        .from("tester_group_memberships")
        .select("tester_id, group:tester_groups(*)")
        .in("tester_id", tester_ids);

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      // Group by tester_id
      const groupsByTester: Record<string, TesterGroup[]> = {};
      for (const m of memberships || []) {
        if (!groupsByTester[m.tester_id]) {
          groupsByTester[m.tester_id] = [];
        }
        if (m.group) {
          groupsByTester[m.tester_id].push(m.group as TesterGroup);
        }
      }

      res.json({
        success: true,
        message: "Groups retrieved successfully",
        data: groupsByTester,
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

export default router;

