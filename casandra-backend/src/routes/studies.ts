import { Router, Response } from "express";
import { supabaseAdmin } from "../lib/supabase";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth";

const router = Router();

interface TargetAudienceMember {
  id: string;
  type: "group" | "participant";
  name: string;
  email?: string;
  color?: string;
  count?: number; // Number of members in a group
}

interface Study {
  id: string;
  product_id: string;
  name: string;
  goal: string | null;
  instructions: string | null;
  welcome_message: string | null;
  background_seed: string | null;
  cover_type: "generative" | "media" | null;
  cover_image_url: string | null;
  intro_layout: "split" | "single" | null;
  status: "draft" | "active" | "paused" | "completed" | "archived";
  study_type: "survey" | "prototype" | "ab_test" | "media" | "combined";
  target_responses: number | null;
  end_date: string | null;
  reward_type: "cash" | "giftcard" | "none";
  reward_amount: number | null;
  reward_vendor_id: string | null;
  participant_group_id: string | null;
  target_audience: TargetAudienceMember[] | null;
  ask_for_availability: boolean;
  created_by: string;
  total_responses: number;
  average_completion_time: number | null;
  created_at: string;
  updated_at: string;
}

interface StudyContent {
  id: string;
  study_id: string;
  content_type: "image" | "video" | "prototype" | "question" | "ab_variant_a" | "ab_variant_b";
  title: string | null;
  description: string | null;
  media_url: string | null;
  prototype_url: string | null;
  question_type: "text" | "rating" | "multiple_choice" | "single_choice" | "scale" | "boolean" | null;
  question_options: unknown;
  is_required: boolean;
  order_index: number;
  created_at: string;
  updated_at: string;
}

interface StudyWithDetails extends Study {
  product?: {
    id: string;
    name: string;
    logo_url: string | null;
  };
  content?: StudyContent[];
  completion_rate?: number;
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

// Get all studies with pagination (excludes trashed by default)
router.get(
  "/",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<PaginatedResponse<StudyWithDetails>>>) => {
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
      const productId = req.query.product_id as string;
      const search = req.query.search as string;
      const includeDeleted = req.query.include_deleted === "true";
      const offset = (page - 1) * limit;

      let query = supabaseAdmin
        .from("studies")
        .select("*, products!inner(id, name, logo_url)", { count: "exact" })
        .eq("created_by", userId) // Filter by owner
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      // Exclude deleted studies by default
      if (!includeDeleted) {
        query = query.is("deleted_at", null);
      }

      if (status) {
        query = query.eq("status", status);
      }

      if (productId) {
        query = query.eq("product_id", productId);
      }

      if (search) {
        query = query.ilike("name", `%${search}%`);
      }

      const { data: studies, error, count } = await query;

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      // Calculate completion rate for each study
      const studiesWithDetails = (studies || []).map((study) => {
        const completionRate =
          study.target_responses && study.target_responses > 0
            ? Math.round((study.total_responses / study.target_responses) * 100)
            : 0;

        return {
          ...study,
          product: study.products,
          completion_rate: completionRate,
          products: undefined,
        };
      });

      res.json({
        success: true,
        message: "Studies retrieved successfully",
        data: {
          items: studiesWithDetails,
          total: count || 0,
          page,
          limit,
          totalPages: Math.ceil((count || 0) / limit),
        },
      });
    } catch (err) {
      console.error("Get studies error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Get single study with content
router.get(
  "/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<StudyWithDetails>>) => {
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

      const { data: study, error } = await supabaseAdmin
        .from("studies")
        .select("*, products!inner(id, name, logo_url)")
        .eq("id", id)
        .eq("created_by", userId) // Filter by owner
        .single();

      if (error) {
        res.status(404).json({
          success: false,
          message: "Study not found",
          error: "NOT_FOUND",
        });
        return;
      }

      // Get study content
      const { data: content } = await supabaseAdmin
        .from("study_content")
        .select("*")
        .eq("study_id", id)
        .order("order_index", { ascending: true });

      const completionRate =
        study.target_responses && study.target_responses > 0
          ? Math.round((study.total_responses / study.target_responses) * 100)
          : 0;

      res.json({
        success: true,
        message: "Study retrieved successfully",
        data: {
          ...study,
          product: study.products,
          content: content || [],
          completion_rate: completionRate,
          products: undefined,
        },
      });
    } catch (err) {
      console.error("Get study error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Create study
router.post(
  "/",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<Study>>) => {
    try {
      const {
        product_id,
        name,
        goal,
        instructions,
        study_type,
        target_responses,
        end_date,
        reward_type,
        reward_amount,
        reward_vendor_id,
        participant_group_id,
      } = req.body;
      const userId = req.user!.id;

      if (!product_id || !name) {
        res.status(400).json({
          success: false,
          message: "Product ID and study name are required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      const { data: study, error } = await supabaseAdmin
        .from("studies")
        .insert({
          product_id,
          name,
          goal: goal || null,
          instructions: instructions || null,
          study_type: study_type || "survey",
          target_responses: target_responses || null,
          end_date: end_date || null,
          reward_type: reward_type || "none",
          reward_amount: reward_amount || null,
          reward_vendor_id: reward_vendor_id || null,
          participant_group_id: participant_group_id || null,
          created_by: userId,
          status: "draft",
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
        message: "Study created successfully",
        data: study,
      });
    } catch (err) {
      console.error("Create study error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Update study
router.put(
  "/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<Study>>) => {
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
      const {
        name,
        goal,
        instructions,
        welcome_message,
        background_seed,
        cover_type,
        cover_image_url,
        intro_layout,
        status,
        study_type,
        target_responses,
        end_date,
        reward_type,
        reward_amount,
        reward_vendor_id,
        participant_group_id,
        ask_for_availability,
        target_audience,
      } = req.body;

      const { data: study, error } = await supabaseAdmin
        .from("studies")
        .update({
          name,
          goal,
          instructions,
          welcome_message,
          background_seed,
          cover_type,
          cover_image_url,
          intro_layout,
          status,
          study_type,
          target_responses,
          end_date,
          reward_type,
          reward_amount,
          reward_vendor_id,
          participant_group_id,
          ask_for_availability,
          target_audience,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("created_by", userId) // Filter by owner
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
        message: "Study updated successfully",
        data: study,
      });
    } catch (err) {
      console.error("Update study error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Soft delete study (move to trash)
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
      const permanent = req.query.permanent === "true";

      if (permanent) {
        // Permanent delete
        const { error } = await supabaseAdmin.from("studies").delete().eq("id", id).eq("created_by", userId);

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
          message: "Study permanently deleted",
        });
      } else {
        // Soft delete - move to trash
        const { error } = await supabaseAdmin
          .from("studies")
          .update({ deleted_at: new Date().toISOString() })
          .eq("id", id)
          .eq("created_by", userId);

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
          message: "Study moved to trash",
        });
      }
    } catch (err) {
      console.error("Delete study error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Get trashed studies
router.get(
  "/trash/list",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<PaginatedResponse<StudyWithDetails>>>) => {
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
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = (page - 1) * limit;

      const { data: studies, error, count } = await supabaseAdmin
        .from("studies")
        .select("*, products!inner(id, name, logo_url)", { count: "exact" })
        .eq("created_by", userId) // Filter by owner
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      // Calculate days until permanent deletion
      const studiesWithDetails = (studies || []).map((study) => {
        const deletedAt = new Date(study.deleted_at);
        const thirtyDaysLater = new Date(deletedAt.getTime() + 30 * 24 * 60 * 60 * 1000);
        const now = new Date();
        const daysRemaining = Math.max(0, Math.ceil((thirtyDaysLater.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)));

        return {
          ...study,
          product: study.products,
          products: undefined,
          days_until_deletion: daysRemaining,
        };
      });

      res.json({
        success: true,
        message: "Trashed studies retrieved successfully",
        data: {
          items: studiesWithDetails,
          total: count || 0,
          page,
          limit,
          totalPages: Math.ceil((count || 0) / limit),
        },
      });
    } catch (err) {
      console.error("Get trashed studies error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Restore study from trash
router.post(
  "/:id/restore",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<Study>>) => {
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

      const { data: study, error } = await supabaseAdmin
        .from("studies")
        .update({ deleted_at: null })
        .eq("id", id)
        .eq("created_by", userId) // Filter by owner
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
        message: "Study restored successfully",
        data: study,
      });
    } catch (err) {
      console.error("Restore study error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Empty trash (permanently delete all trashed studies)
router.delete(
  "/trash/empty",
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

      const { error } = await supabaseAdmin
        .from("studies")
        .delete()
        .eq("created_by", userId) // Filter by owner
        .not("deleted_at", "is", null);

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
        message: "Trash emptied successfully",
      });
    } catch (err) {
      console.error("Empty trash error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Add content to study
router.post(
  "/:id/content",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<StudyContent>>) => {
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

      // Verify study belongs to user
      const { data: study } = await supabaseAdmin
        .from("studies")
        .select("id")
        .eq("id", id)
        .eq("created_by", userId)
        .single();

      if (!study) {
        res.status(404).json({
          success: false,
          message: "Study not found",
          error: "NOT_FOUND",
        });
        return;
      }

      const {
        content_type,
        title,
        description,
        media_url,
        prototype_url,
        question_type,
        question_options,
        is_required,
        order_index,
      } = req.body;

      if (!content_type) {
        res.status(400).json({
          success: false,
          message: "Content type is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      const { data: content, error } = await supabaseAdmin
        .from("study_content")
        .insert({
          study_id: id,
          content_type,
          title: title || null,
          description: description || null,
          media_url: media_url || null,
          prototype_url: prototype_url || null,
          question_type: question_type || null,
          question_options: question_options || null,
          is_required: is_required !== false,
          order_index: order_index || 0,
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
        message: "Content added successfully",
        data: content,
      });
    } catch (err) {
      console.error("Add content error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Update study content
router.put(
  "/:studyId/content/:contentId",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<StudyContent>>) => {
    try {
      const { contentId } = req.params;
      const {
        content_type,
        title,
        description,
        media_url,
        prototype_url,
        question_type,
        question_options,
        is_required,
        order_index,
      } = req.body;

      const { data: content, error } = await supabaseAdmin
        .from("study_content")
        .update({
          content_type,
          title,
          description,
          media_url,
          prototype_url,
          question_type,
          question_options,
          is_required,
          order_index,
          updated_at: new Date().toISOString(),
        })
        .eq("id", contentId)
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
        message: "Content updated successfully",
        data: content,
      });
    } catch (err) {
      console.error("Update content error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Delete study content
router.delete(
  "/:studyId/content/:contentId",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const { contentId } = req.params;

      const { error } = await supabaseAdmin.from("study_content").delete().eq("id", contentId);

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
        message: "Content deleted successfully",
      });
    } catch (err) {
      console.error("Delete content error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Get task flow
router.get(
  "/:id/task-flow",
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

      const { data: study, error } = await supabaseAdmin
        .from("studies")
        .select("task_flow")
        .eq("id", id)
        .eq("created_by", userId) // Filter by owner
        .single();

      if (error) {
        res.status(404).json({
          success: false,
          message: "Study not found",
          error: "NOT_FOUND",
        });
        return;
      }

      res.json({
        success: true,
        message: "Task flow retrieved successfully",
        data: study.task_flow || { nodes: [], edges: [] },
      });
    } catch (err) {
      console.error("Get task flow error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Save task flow
router.put(
  "/:id/task-flow",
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
      const { nodes, edges } = req.body;

      const { data, error } = await supabaseAdmin
        .from("studies")
        .update({
          task_flow: { nodes, edges },
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("created_by", userId) // Filter by owner
        .select("task_flow")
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
        message: "Task flow saved successfully",
        data: data.task_flow,
      });
    } catch (err) {
      console.error("Save task flow error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// ============ STUDY RESPONSES ============

// Get study responses with pagination
router.get(
  "/:id/responses",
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

      // Verify study belongs to user
      const { data: study } = await supabaseAdmin
        .from("studies")
        .select("id")
        .eq("id", id)
        .eq("created_by", userId)
        .single();

      if (!study) {
        res.status(404).json({
          success: false,
          message: "Study not found",
          error: "NOT_FOUND",
        });
        return;
      }

      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 50;
      const status = req.query.status as string;
      const search = req.query.search as string;
      const offset = (page - 1) * limit;

      let query = supabaseAdmin
        .from("study_responses")
        .select("*, participants(id, email, full_name, first_name, last_name)", { count: "exact" })
        .eq("study_id", id)
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (status) {
        query = query.eq("status", status);
      }

      if (search) {
        query = query.or(`participant_name.ilike.%${search}%,participant_email.ilike.%${search}%`);
      }

      const { data: responses, error, count } = await query;

      if (error) {
        console.error("Get responses error:", { studyId: id, page, status, search, error });
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      // Transform response to include participant info
      const transformedResponses = (responses || []).map((response) => ({
        ...response,
        participant: response.participants,
        participants: undefined,
      }));

      res.json({
        success: true,
        message: "Responses retrieved successfully",
        data: {
          items: transformedResponses,
          total: count || 0,
          page,
          limit,
          totalPages: Math.ceil((count || 0) / limit),
        },
      });
    } catch (err) {
      console.error("Get responses error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Get single response with all answers
router.get(
  "/:id/responses/:responseId",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const { responseId } = req.params;

      const { data: response, error } = await supabaseAdmin
        .from("study_responses")
        .select("*, participants(id, email, full_name, first_name, last_name)")
        .eq("id", responseId)
        .single();

      if (error) {
        res.status(404).json({
          success: false,
          message: "Response not found",
          error: "NOT_FOUND",
        });
        return;
      }

      res.json({
        success: true,
        message: "Response retrieved successfully",
        data: {
          ...response,
          participant: response.participants,
          participants: undefined,
        },
      });
    } catch (err) {
      console.error("Get response error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Submit study response (public endpoint for preview/taking study)
router.post(
  "/:id/responses",
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const { id } = req.params;
      const {
        participant_id,
        participant_name,
        participant_email,
        answers,
        time_spent,
        device_info,
        status = "completed",
        interview_interested,
        interview_availability,
      } = req.body;

      // Verify study exists
      const { data: study, error: studyError } = await supabaseAdmin
        .from("studies")
        .select("id")
        .eq("id", id)
        .single();

      if (studyError || !study) {
        res.status(404).json({
          success: false,
          message: "Study not found",
          error: "NOT_FOUND",
        });
        return;
      }

      // Create the response
      const { data: response, error } = await supabaseAdmin
        .from("study_responses")
        .insert({
          study_id: id,
          participant_id: participant_id || null,
          participant_name: participant_name || null,
          participant_email: participant_email || null,
          answers: answers || {},
          status,
          time_spent: time_spent || null,
          device_info: device_info || null,
          interview_interested: interview_interested ?? null,
          interview_availability: interview_availability || [],
          started_at: new Date().toISOString(),
          completed_at: status === "completed" ? new Date().toISOString() : null,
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

      // Update study total_responses count
      await supabaseAdmin.rpc("increment_study_responses", { study_id: id });

      res.status(201).json({
        success: true,
        message: "Response submitted successfully",
        data: response,
      });
    } catch (err) {
      console.error("Submit response error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Update response status (for marking as reviewed, etc.)
router.patch(
  "/:id/responses/:responseId",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const { responseId } = req.params;
      const { status } = req.body;

      const { data: response, error } = await supabaseAdmin
        .from("study_responses")
        .update({
          status,
          completed_at: status === "completed" ? new Date().toISOString() : undefined,
        })
        .eq("id", responseId)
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
        message: "Response updated successfully",
        data: response,
      });
    } catch (err) {
      console.error("Update response error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Delete response
router.delete(
  "/:id/responses/:responseId",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const { id, responseId } = req.params;

      const { error } = await supabaseAdmin
        .from("study_responses")
        .delete()
        .eq("id", responseId);

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      // Decrement study total_responses count
      await supabaseAdmin.rpc("decrement_study_responses", { study_id: id });

      res.json({
        success: true,
        message: "Response deleted successfully",
      });
    } catch (err) {
      console.error("Delete response error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Get study analytics
router.get(
  "/:id/analytics",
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

      // Get study (verify ownership)
      const { data: study, error: studyError } = await supabaseAdmin
        .from("studies")
        .select("*")
        .eq("id", id)
        .eq("created_by", userId) // Filter by owner
        .single();

      if (studyError) {
        res.status(404).json({
          success: false,
          message: "Study not found",
          error: "NOT_FOUND",
        });
        return;
      }

      // Get responses
      const { data: responses } = await supabaseAdmin
        .from("study_responses")
        .select("*")
        .eq("study_id", id);

      const totalResponses = responses?.length || 0;
      const completedResponses = responses?.filter((r) => r.status === "completed").length || 0;
      const inProgressResponses = responses?.filter((r) => r.status === "in_progress").length || 0;
      const abandonedResponses = responses?.filter((r) => r.status === "abandoned").length || 0;

      // Calculate average completion time
      const completedWithTime = responses?.filter((r) => r.status === "completed" && r.time_spent) || [];
      const avgCompletionTime =
        completedWithTime.length > 0
          ? Math.round(
              completedWithTime.reduce((acc, r) => acc + (r.time_spent || 0), 0) / completedWithTime.length
            )
          : 0;

      // Get daily response counts (last 30 days)
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const dailyResponses = responses
        ?.filter((r) => new Date(r.created_at) >= thirtyDaysAgo)
        .reduce((acc: Record<string, number>, r) => {
          const date = new Date(r.created_at).toISOString().split("T")[0];
          acc[date] = (acc[date] || 0) + 1;
          return acc;
        }, {});

      res.json({
        success: true,
        message: "Analytics retrieved successfully",
        data: {
          study_id: id,
          total_responses: totalResponses,
          completed_responses: completedResponses,
          in_progress_responses: inProgressResponses,
          abandoned_responses: abandonedResponses,
          completion_rate: totalResponses > 0 ? Math.round((completedResponses / totalResponses) * 100) : 0,
          target_completion_rate:
            study.target_responses && study.target_responses > 0
              ? Math.round((completedResponses / study.target_responses) * 100)
              : 0,
          average_completion_time: avgCompletionTime,
          daily_responses: dailyResponses || {},
        },
      });
    } catch (err) {
      console.error("Get analytics error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

export default router;

