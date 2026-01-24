import { Router, Response } from "express";
import { supabaseAdmin } from "../lib/supabase";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth";
import { generateInviteToken, sendStudyInvitationEmail, EmailTemplateOptions, StudyEmailDetails } from "../lib/email";

const router = Router();

// Currency symbol helper
function getCurrencySymbol(currencyCode: string): string {
  const symbols: Record<string, string> = {
    USD: "$",
    EUR: "€",
    GBP: "£",
    JPY: "¥",
    CNY: "¥",
    INR: "₹",
    AUD: "A$",
    CAD: "C$",
    CHF: "CHF",
    KRW: "₩",
    MXN: "MX$",
    BRL: "R$",
    SGD: "S$",
    HKD: "HK$",
    SEK: "kr",
    NOK: "kr",
    DKK: "kr",
    NZD: "NZ$",
    ZAR: "R",
    RUB: "₽",
    TRY: "₺",
    PLN: "zł",
    THB: "฿",
    IDR: "Rp",
    MYR: "RM",
    PHP: "₱",
    VND: "₫",
    AED: "د.إ",
    SAR: "﷼",
    ILS: "₪",
    CZK: "Kč",
    HUF: "Ft",
    CLP: "CLP$",
    COP: "COL$",
    PEN: "S/",
    ARS: "ARS$",
    EGP: "E£",
    NGN: "₦",
    PKR: "₨",
    BDT: "৳",
    UAH: "₴",
    RON: "lei",
    BGN: "лв",
    HRK: "kn",
    ISK: "kr",
  };
  return symbols[currencyCode] || currencyCode;
}

interface TargetAudienceMember {
  id: string;
  type: "group" | "participant";
  name: string;
  email?: string;
  color?: string;
  count?: number; // Number of members in a group
}

interface PublishedData {
  task_flow: unknown | null;
  instructions: string | null;
  welcome_message: string | null;
  cover_type: "generative" | "media" | null;
  cover_image_url: string | null;
  intro_layout: "form" | "split" | "media" | null;
  background_seed: string | null;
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
  published_data: PublishedData | null;
  first_published_at: string | null;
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

      // Get response counts for all studies (excluding preview responses)
      const studyIds = (studies || []).map((s) => s.id);
      let responseCounts: Record<string, number> = {};

      if (studyIds.length > 0) {
        const { data: responseData } = await supabaseAdmin
          .from("study_responses")
          .select("study_id")
          .in("study_id", studyIds)
          .or("is_preview.is.null,is_preview.eq.false");

        // Count responses per study
        responseCounts = (responseData || []).reduce((acc: Record<string, number>, r) => {
          acc[r.study_id] = (acc[r.study_id] || 0) + 1;
          return acc;
        }, {});
      }

      // Calculate completion rate for each study
      const studiesWithDetails = (studies || []).map((study) => {
        // Use calculated count instead of stored total_responses
        const actualResponseCount = responseCounts[study.id] || 0;
        const completionRate =
          study.target_responses && study.target_responses > 0
            ? Math.round((actualResponseCount / study.target_responses) * 100)
            : 0;

        return {
          ...study,
          total_responses: actualResponseCount, // Override with calculated count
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

      // Get actual response count (excluding preview responses)
      const { count: actualResponseCount } = await supabaseAdmin
        .from("study_responses")
        .select("*", { count: "exact", head: true })
        .eq("study_id", id)
        .or("is_preview.is.null,is_preview.eq.false");

      const responseCount = actualResponseCount || 0;
      const completionRate =
        study.target_responses && study.target_responses > 0
          ? Math.round((responseCount / study.target_responses) * 100)
          : 0;

      // Auto-complete study if response goal is met
      let studyStatus = study.status;
      if (study.status === "active" && study.target_responses && study.target_responses > 0) {
        if (responseCount >= study.target_responses) {
          await supabaseAdmin
            .from("studies")
            .update({
              status: "completed",
              updated_at: new Date().toISOString(),
            })
            .eq("id", id);
          studyStatus = "completed";
        }
      }

      res.json({
        success: true,
        message: "Study retrieved successfully",
        data: {
          ...study,
          status: studyStatus,
          total_responses: responseCount, // Override with calculated count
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
        publish,
      } = req.body;

      // Fetch current study to check first_published_at
      const { data: currentStudy } = await supabaseAdmin
        .from("studies")
        .select("first_published_at, reward_amount, reward_currency, task_flow, instructions, welcome_message, cover_type, cover_image_url, intro_layout, background_seed")
        .eq("id", id)
        .eq("created_by", userId)
        .single();

      if (!currentStudy) {
        res.status(404).json({
          success: false,
          message: "Study not found",
          error: "NOT_FOUND",
        });
        return;
      }

      // If study has been published, reject reward changes
      if (currentStudy.first_published_at) {
        if (reward_amount !== undefined && reward_amount !== currentStudy.reward_amount) {
          res.status(400).json({
            success: false,
            message: "Reward amount cannot be changed after publishing",
            error: "REWARD_LOCKED",
          });
          return;
        }
        if (reward_currency !== undefined && reward_currency !== currentStudy.reward_currency) {
          res.status(400).json({
            success: false,
            message: "Reward currency cannot be changed after publishing",
            error: "REWARD_LOCKED",
          });
          return;
        }
      }

      // Determine reward_type based on amount
      const computedRewardType = reward_amount !== undefined
        ? (reward_amount > 0 ? "cash" : "none")
        : reward_type;

      // Build update object - only include fields that are explicitly provided
      const updateData: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };

      // Only add fields that are not undefined (null is valid to clear a field)
      if (name !== undefined) updateData.name = name;
      if (goal !== undefined) updateData.goal = goal;
      if (instructions !== undefined) updateData.instructions = instructions;
      if (welcome_message !== undefined) updateData.welcome_message = welcome_message;
      if (background_seed !== undefined) updateData.background_seed = background_seed;
      if (cover_type !== undefined) updateData.cover_type = cover_type;
      if (cover_image_url !== undefined) updateData.cover_image_url = cover_image_url;
      if (intro_layout !== undefined) updateData.intro_layout = intro_layout;
      if (status !== undefined) updateData.status = status;
      if (study_type !== undefined) updateData.study_type = study_type;
      if (target_responses !== undefined) updateData.target_responses = target_responses;
      if (end_date !== undefined) updateData.end_date = end_date;
      if (computedRewardType !== undefined) updateData.reward_type = computedRewardType;
      if (reward_amount !== undefined) updateData.reward_amount = reward_amount;
      if (reward_currency !== undefined) updateData.reward_currency = reward_currency;
      if (auto_approve_rewards !== undefined) updateData.auto_approve_rewards = auto_approve_rewards;
      if (participant_group_id !== undefined) updateData.participant_group_id = participant_group_id;
      if (ask_for_availability !== undefined) updateData.ask_for_availability = ask_for_availability;
      if (target_audience !== undefined) updateData.target_audience = target_audience;
      if (allow_anonymous_participation !== undefined) updateData.allow_anonymous_participation = allow_anonymous_participation;
      if (email_subject !== undefined) updateData.email_subject = email_subject;
      if (email_body !== undefined) updateData.email_body = email_body;
      if (email_logo_type !== undefined) updateData.email_logo_type = email_logo_type;
      if (email_logo_url !== undefined) updateData.email_logo_url = email_logo_url;
      if (recording_type !== undefined) updateData.recording_type = recording_type;

      // If publishing, create published_data snapshot and set first_published_at
      if (publish) {
        updateData.status = "active";
        updateData.published_data = {
          task_flow: currentStudy.task_flow,
          instructions: instructions ?? currentStudy.instructions,
          welcome_message: welcome_message ?? currentStudy.welcome_message,
          cover_type: cover_type ?? currentStudy.cover_type,
          cover_image_url: cover_image_url ?? currentStudy.cover_image_url,
          intro_layout: intro_layout ?? currentStudy.intro_layout,
          background_seed: background_seed ?? currentStudy.background_seed,
        };
        // Only set first_published_at if not already set
        if (!currentStudy.first_published_at) {
          updateData.first_published_at = new Date().toISOString();
        }
      }

      const { data: study, error } = await supabaseAdmin
        .from("studies")
        .update(updateData)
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

      // Check if response goal is already met and auto-complete the study
      // This handles cases where target_responses is set after responses were collected
      if (study.status === "active" && study.target_responses && study.target_responses > 0) {
        // Get actual response count (excluding preview responses)
        const { count: actualResponseCount } = await supabaseAdmin
          .from("study_responses")
          .select("*", { count: "exact", head: true })
          .eq("study_id", id)
          .or("is_preview.is.null,is_preview.eq.false");

        if (actualResponseCount && actualResponseCount >= study.target_responses) {
          await supabaseAdmin
            .from("studies")
            .update({
              status: "completed",
              updated_at: new Date().toISOString(),
            })
            .eq("id", id);

          // Update the study object to return the correct status
          study.status = "completed";
        }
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
        // Check if any responses have rewards - cannot permanently delete studies with reward transactions
        const { data: rewardedResponses, error: rewardCheckError } = await supabaseAdmin
          .from("study_responses")
          .select("id, reward_status")
          .eq("study_id", id)
          .neq("reward_status", "none")
          .limit(1);

        if (rewardCheckError) {
          res.status(400).json({
            success: false,
            message: rewardCheckError.message,
            error: rewardCheckError.code,
          });
          return;
        }

        if (rewardedResponses && rewardedResponses.length > 0) {
          res.status(403).json({
            success: false,
            message: "Cannot permanently delete study with reward transactions. Rewards are immutable financial records that must be preserved for audit purposes.",
            error: "REWARD_IMMUTABLE",
          });
          return;
        }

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
      let studiesWithRewards: string[] = [];

      if (trashedStudies && trashedStudies.length > 0) {
        const studyIds = trashedStudies.map((s) => s.id);

        // Check which studies have reward transactions that cannot be deleted
        const { data: rewardedResponses } = await supabaseAdmin
          .from("study_responses")
          .select("study_id")
          .in("study_id", studyIds)
          .neq("reward_status", "none");

        if (rewardedResponses && rewardedResponses.length > 0) {
          studiesWithRewards = [...new Set(rewardedResponses.map((r) => r.study_id))];
        }

        // Filter out studies that have rewards
        const deletableStudyIds = studyIds.filter((id) => !studiesWithRewards.includes(id));

        if (deletableStudyIds.length === 0 && studiesWithRewards.length > 0) {
          res.status(403).json({
            success: false,
            message: `Cannot empty trash: ${studiesWithRewards.length} study/studies have reward transactions that must be preserved for audit purposes.`,
            error: "REWARD_IMMUTABLE",
          });
          return;
        }

        // Get all responses with recording URLs for deletable studies only
        const { data: responses } = await supabaseAdmin
          .from("study_responses")
          .select("session_recording_url, screen_recording_url")
          .in("study_id", deletableStudyIds);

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

        // Delete only studies without rewards
        if (deletableStudyIds.length > 0) {
          const { error } = await supabaseAdmin
            .from("studies")
            .delete()
            .in("id", deletableStudyIds);

          if (error) {
            res.status(400).json({
              success: false,
              message: error.message,
              error: error.code,
            });
            return;
          }
        }

        const skippedMessage = studiesWithRewards.length > 0
          ? ` ${studiesWithRewards.length} study/studies with reward transactions were preserved.`
          : "";

        res.json({
          success: true,
          message: `Trash emptied successfully.${skippedMessage}`,
          data: {
            deleted_count: deletableStudyIds.length,
            skipped_count: studiesWithRewards.length,
            files_deleted: filesToDelete.length,
          },
        });
        return;
      }

      // No trashed studies to delete
      res.json({
        success: true,
        message: "Trash is already empty",
        data: {
          deleted_count: 0,
          skipped_count: 0,
          files_deleted: 0,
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
      const isPreview = req.query.is_preview as string;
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

      // Filter by preview status
      if (isPreview === "true") {
        query = query.eq("is_preview", true);
      } else if (isPreview === "false") {
        query = query.or("is_preview.is.null,is_preview.eq.false");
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
        is_preview = false,
      } = req.body;

      // Get study with reward info and target_responses
      const { data: study, error: studyError } = await supabaseAdmin
        .from("studies")
        .select("id, reward_amount, reward_currency, auto_approve_rewards, target_responses, total_responses, status")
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
          // Preview flag
          is_preview: is_preview || false,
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

      // Update study total_responses count (only for non-preview responses)
      if (!is_preview) {
        await supabaseAdmin.rpc("increment_study_responses", { study_id: id });

        // Check if response goal has been reached and auto-complete the study
        if (study.target_responses && study.target_responses > 0 && study.status === "active") {
          const newResponseCount = (study.total_responses || 0) + 1;
          if (newResponseCount >= study.target_responses) {
            await supabaseAdmin
              .from("studies")
              .update({
                status: "completed",
                updated_at: new Date().toISOString(),
              })
              .eq("id", id);
          }
        }
      }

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

      // First, fetch the response to get recording URLs and reward status
      const { data: response } = await supabaseAdmin
        .from("study_responses")
        .select("session_recording_url, screen_recording_url, reward_status, is_preview")
        .eq("id", responseId)
        .maybeSingle();

      // Prevent deletion of responses with rewards - rewards are immutable transactions
      if (response?.reward_status && response.reward_status !== "none") {
        res.status(403).json({
          success: false,
          message: "Cannot delete response with associated reward. Rewards are immutable financial transactions that must be preserved for audit purposes.",
          error: "REWARD_IMMUTABLE",
        });
        return;
      }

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

      // Decrement study total_responses count (only for non-preview responses)
      if (!response.is_preview) {
        await supabaseAdmin.rpc("decrement_study_responses", { study_id: id });
      }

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

      // Get responses (exclude preview responses from analytics)
      const { data: responses } = await supabaseAdmin
        .from("study_responses")
        .select("*")
        .eq("study_id", id)
        .or("is_preview.is.null,is_preview.eq.false");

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
        .select("id, name, goal, product_id, email_subject, email_body, email_logo_type, email_logo_url, reward_amount, reward_currency, end_date, target_responses, products(name, logo_url)")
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
          // Format study details for email template
          const studyDetails: StudyEmailDetails = {
            description: study.goal || undefined,
            rewardAmount: study.reward_amount && study.reward_amount > 0
              ? `${getCurrencySymbol(study.reward_currency || "USD")}${study.reward_amount.toFixed(2)}`
              : undefined,
            endDate: study.end_date
              ? new Date(study.end_date).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
              : undefined,
            responseGoal: study.target_responses
              ? `${study.target_responses} responses`
              : undefined,
          };

          const emailResult = await sendStudyInvitationEmail(
            email,
            name || undefined,
            study.name,
            product?.name || "Unknown Product",
            inviteToken,
            templateOptions,
            studyDetails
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

