import { Router, Response } from "express";
import { supabaseAdmin } from "../lib/supabase";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth";
import { generateInviteToken, sendStudyInvitationEmail, EmailTemplateOptions } from "../lib/email";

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
  status: "draft" | "active" | "ended" | "completed" | "archived";
  study_type: "survey" | "prototype" | "ab_test" | "media" | "combined";
  target_responses: number | null;
  end_date: string | null;
  reward_type: "cash" | "none";
  reward_amount: number | null;
  reward_currency: string;
  auto_approve_rewards: boolean;
  participant_group_id: string | null;
  target_audience: TargetAudienceMember[] | null;
  ask_for_availability: boolean;
  email_subject: string | null;
  email_body: string | null;
  email_logo_type: "global" | "product" | "custom" | null;
  email_logo_url: string | null;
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
        reward_currency,
        auto_approve_rewards,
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
          reward_type: reward_amount && reward_amount > 0 ? "cash" : "none",
          reward_amount: reward_amount || null,
          reward_currency: reward_currency || "USD",
          auto_approve_rewards: auto_approve_rewards || false,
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
        reward_currency,
        auto_approve_rewards,
        participant_group_id,
        ask_for_availability,
        target_audience,
        allow_anonymous_participation,
        email_subject,
        email_body,
        email_logo_type,
        email_logo_url,
        recording_type,
      } = req.body;

      // Determine reward_type based on amount
      const computedRewardType = reward_amount !== undefined
        ? (reward_amount > 0 ? "cash" : "none")
        : reward_type;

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
          reward_type: computedRewardType,
          reward_amount,
          reward_currency,
          auto_approve_rewards,
          participant_group_id,
          ask_for_availability,
          target_audience,
          allow_anonymous_participation,
          email_subject,
          email_body,
          email_logo_type,
          email_logo_url,
          recording_type,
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
        // First, fetch all responses with recording URLs for this study
        const { data: responses } = await supabaseAdmin
          .from("study_responses")
          .select("session_recording_url, screen_recording_url")
          .eq("study_id", id);

        // Collect all file paths to delete from storage
        const filesToDelete: string[] = [];
        if (responses) {
          for (const response of responses) {
            if (response.session_recording_url) {
              const match = response.session_recording_url.match(/\/storage\/v1\/object\/public\/uploads\/(.+)$/);
              if (match) filesToDelete.push(match[1]);
            }
            if (response.screen_recording_url) {
              const match = response.screen_recording_url.match(/\/storage\/v1\/object\/public\/uploads\/(.+)$/);
              if (match) filesToDelete.push(match[1]);
            }
          }
        }

        // Delete files from storage (don't fail if storage delete fails)
        if (filesToDelete.length > 0) {
          const { error: storageError } = await supabaseAdmin.storage
            .from("uploads")
            .remove(filesToDelete);

          if (storageError) {
            console.error("Failed to delete recording files from storage:", storageError);
          }
        }

        // Permanent delete the study (responses will cascade delete)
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
          data: {
            files_deleted: filesToDelete.length,
          },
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

      // First, get all trashed studies for this user
      const { data: trashedStudies } = await supabaseAdmin
        .from("studies")
        .select("id")
        .eq("created_by", userId)
        .not("deleted_at", "is", null);

      // Collect all file paths to delete from storage
      const filesToDelete: string[] = [];

      if (trashedStudies && trashedStudies.length > 0) {
        const studyIds = trashedStudies.map((s) => s.id);

        // Get all responses with recording URLs for trashed studies
        const { data: responses } = await supabaseAdmin
          .from("study_responses")
          .select("session_recording_url, screen_recording_url")
          .in("study_id", studyIds);

        if (responses) {
          for (const response of responses) {
            if (response.session_recording_url) {
              const match = response.session_recording_url.match(/\/storage\/v1\/object\/public\/uploads\/(.+)$/);
              if (match) filesToDelete.push(match[1]);
            }
            if (response.screen_recording_url) {
              const match = response.screen_recording_url.match(/\/storage\/v1\/object\/public\/uploads\/(.+)$/);
              if (match) filesToDelete.push(match[1]);
            }
          }
        }

        // Delete files from storage (don't fail if storage delete fails)
        if (filesToDelete.length > 0) {
          const { error: storageError } = await supabaseAdmin.storage
            .from("uploads")
            .remove(filesToDelete);

          if (storageError) {
            console.error("Failed to delete recording files from storage:", storageError);
          }
        }
      }

      // Delete all trashed studies
      const { error } = await supabaseAdmin
        .from("studies")
        .delete()
        .eq("created_by", userId)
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
        data: {
          files_deleted: filesToDelete.length,
        },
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
        session_recording_url,
        screen_recording_url,
        screen_recording_rejected,
      } = req.body;

      // Get study with reward info
      const { data: study, error: studyError } = await supabaseAdmin
        .from("studies")
        .select("id, reward_amount, reward_currency, auto_approve_rewards")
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

      // Determine reward status for the response
      const hasReward = study.reward_amount && study.reward_amount > 0;
      const rewardStatus = hasReward
        ? (study.auto_approve_rewards ? "unlocked" : "locked")
        : "none";

      // Create the response with reward tracking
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
          session_recording_url: session_recording_url || null,
          screen_recording_url: screen_recording_url || null,
          screen_recording_rejected: screen_recording_rejected || false,
          started_at: new Date().toISOString(),
          completed_at: status === "completed" ? new Date().toISOString() : null,
          // Reward tracking
          reward_status: rewardStatus,
          reward_amount: hasReward ? study.reward_amount : null,
          reward_currency: hasReward ? study.reward_currency : "USD",
          approved_at: hasReward && study.auto_approve_rewards ? new Date().toISOString() : null,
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

// Helper to extract storage path from URL
const extractStoragePath = (url: string): string | null => {
  if (!url) return null;
  // URLs are like: https://xxx.supabase.co/storage/v1/object/public/uploads/recordings/...
  const match = url.match(/\/storage\/v1\/object\/public\/uploads\/(.+)$/);
  return match ? match[1] : null;
};

// Delete response
router.delete(
  "/:id/responses/:responseId",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const { id, responseId } = req.params;

      // First, fetch the response to get recording URLs
      const { data: response } = await supabaseAdmin
        .from("study_responses")
        .select("session_recording_url, screen_recording_url")
        .eq("id", responseId)
        .maybeSingle();

      // Collect file paths to delete from storage
      const filesToDelete: string[] = [];

      if (response?.session_recording_url) {
        const path = extractStoragePath(response.session_recording_url);
        if (path) filesToDelete.push(path);
      }

      if (response?.screen_recording_url) {
        const path = extractStoragePath(response.screen_recording_url);
        if (path) filesToDelete.push(path);
      }

      // Delete files from storage (don't fail if storage delete fails)
      if (filesToDelete.length > 0) {
        const { error: storageError } = await supabaseAdmin.storage
          .from("uploads")
          .remove(filesToDelete);

        if (storageError) {
          console.error("Failed to delete recording files from storage:", storageError);
          // Continue with response deletion even if storage delete fails
        }
      }

      // Delete the response from database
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
        data: {
          files_deleted: filesToDelete.length,
        },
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

// Bulk approve rewards for responses
router.post(
  "/:id/responses/approve",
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
      const { response_ids } = req.body;

      if (!response_ids || !Array.isArray(response_ids) || response_ids.length === 0) {
        res.status(400).json({
          success: false,
          message: "response_ids array is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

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

      // Approve rewards for the selected responses
      const { data: updatedResponses, error } = await supabaseAdmin
        .from("study_responses")
        .update({
          reward_status: "unlocked",
          approved_at: new Date().toISOString(),
          approved_by: userId,
        })
        .eq("study_id", id)
        .in("id", response_ids)
        .eq("reward_status", "locked")
        .select();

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
        message: `Approved ${updatedResponses?.length || 0} rewards`,
        data: {
          approved_count: updatedResponses?.length || 0,
          responses: updatedResponses,
        },
      });
    } catch (err) {
      console.error("Bulk approve rewards error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// ============ STUDY INVITATIONS ============

// Invite participants to a study
router.post(
  "/:id/invite",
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
      const { participant_ids, group_ids, emails, send_email = true } = req.body;

      // Verify study belongs to user and get email template settings
      const { data: study, error: studyError } = await supabaseAdmin
        .from("studies")
        .select("id, name, goal, product_id, email_subject, email_body, email_logo_type, email_logo_url, products(name, logo_url)")
        .eq("id", id)
        .eq("created_by", userId)
        .single();

      if (studyError || !study) {
        res.status(404).json({
          success: false,
          message: "Study not found",
          error: "NOT_FOUND",
        });
        return;
      }

      // Get user's global email template settings
      const { data: userSettings } = await supabaseAdmin
        .from("user_settings")
        .select("email_logo_url, email_subject_template, email_body_template")
        .eq("user_id", userId)
        .single();

      // Get user profile for sender name
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("full_name, email")
        .eq("id", userId)
        .single();

      // Build email template options (study-specific overrides global)
      const product = study.products as unknown as { name: string; logo_url: string | null } | null;

      let logoUrl: string | undefined;
      const logoType = study.email_logo_type || "global";

      if (logoType === "custom" && study.email_logo_url) {
        logoUrl = study.email_logo_url;
      } else if (logoType === "product" && product?.logo_url) {
        logoUrl = product.logo_url;
      } else if (logoType === "global" && userSettings?.email_logo_url) {
        logoUrl = userSettings.email_logo_url;
      }

      const templateOptions: EmailTemplateOptions = {
        subject: study.email_subject || userSettings?.email_subject_template || undefined,
        body: study.email_body || userSettings?.email_body_template || undefined,
        logoType: logoType as "global" | "product" | "custom",
        logoUrl,
        senderName: profile?.full_name || profile?.email || "The Research Team",
      };

      // Collect all participant emails to invite
      const emailsToInvite: Array<{ email: string; participant_id?: string; name?: string }> = [];

      // Get emails from participant_ids
      if (participant_ids && participant_ids.length > 0) {
        const { data: participants } = await supabaseAdmin
          .from("participants")
          .select("id, email, full_name, first_name")
          .or(`owner_id.eq.${userId},follower_id.eq.${userId}`)
          .in("id", participant_ids);

        for (const p of participants || []) {
          emailsToInvite.push({
            email: p.email,
            participant_id: p.id,
            name: p.full_name || p.first_name || undefined,
          });
        }
      }

      // Get emails from group_ids
      if (group_ids && group_ids.length > 0) {
        const { data: memberships } = await supabaseAdmin
          .from("participant_group_memberships")
          .select("participant:participants(id, email, full_name, first_name)")
          .in("group_id", group_ids);

        for (const m of memberships || []) {
          const p = Array.isArray(m.participant) ? m.participant[0] : m.participant;
          if (p && !emailsToInvite.find((e) => e.email === p.email)) {
            emailsToInvite.push({
              email: p.email,
              participant_id: p.id,
              name: p.full_name || p.first_name || undefined,
            });
          }
        }
      }

      // Add direct email addresses
      if (emails && Array.isArray(emails) && emails.length > 0) {
        for (const email of emails) {
          if (email && !emailsToInvite.find((e) => e.email.toLowerCase() === email.toLowerCase())) {
            emailsToInvite.push({
              email,
              name: email.split("@")[0],
            });
          }
        }
      }

      if (emailsToInvite.length === 0) {
        res.status(400).json({
          success: false,
          message: "No participants selected",
          error: "NO_PARTICIPANTS",
        });
        return;
      }

      const results: Array<{ email: string; success: boolean; error?: string }> = [];

      // Create invitations for each participant
      for (const { email, participant_id, name } of emailsToInvite) {
        // Check if already invited
        const { data: existing } = await supabaseAdmin
          .from("study_invitations")
          .select("id")
          .eq("study_id", id)
          .ilike("email", email)
          .single();

        if (existing) {
          results.push({ email, success: false, error: "Already invited" });
          continue;
        }

        // Generate invite token
        const inviteToken = generateInviteToken();

        // Create invitation
        const { error: insertError } = await supabaseAdmin.from("study_invitations").insert({
          study_id: id,
          participant_id: participant_id || null,
          email,
          status: "invited",
          invite_token: inviteToken,
          invited_at: new Date().toISOString(),
        });

        if (insertError) {
          results.push({ email, success: false, error: insertError.message });
          continue;
        }

        // Send email if requested
        if (send_email) {
          const emailResult = await sendStudyInvitationEmail(
            email,
            name || undefined,
            study.name,
            product?.name || "Unknown Product",
            inviteToken,
            templateOptions,
            study.goal || undefined
          );

          if (!emailResult.success) {
            results.push({ email, success: true, error: "Invitation created but email failed" });
            continue;
          }
        }

        results.push({ email, success: true });
      }

      const successCount = results.filter((r) => r.success).length;
      const failCount = results.filter((r) => !r.success).length;

      res.json({
        success: true,
        message: `Invited ${successCount} participants${failCount > 0 ? `, ${failCount} failed` : ""}`,
        data: {
          results,
          summary: {
            total: emailsToInvite.length,
            success: successCount,
            failed: failCount,
          },
        },
      });
    } catch (err) {
      console.error("Invite participants error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Get study invitations
router.get(
  "/:id/invitations",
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
      const offset = (page - 1) * limit;

      let query = supabaseAdmin
        .from("study_invitations")
        .select("*, participant:participants(id, full_name, first_name, last_name)", { count: "exact" })
        .eq("study_id", id)
        .order("invited_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (status) {
        query = query.eq("status", status);
      }

      const { data: invitations, error, count } = await query;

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
        message: "Invitations retrieved successfully",
        data: {
          items: invitations || [],
          total: count || 0,
          page,
          limit,
          totalPages: Math.ceil((count || 0) / limit),
        },
      });
    } catch (err) {
      console.error("Get invitations error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

export default router;

