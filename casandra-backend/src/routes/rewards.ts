import { Router, Response } from "express";
import { supabaseAdmin } from "../lib/supabase";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth";

const router = Router();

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

interface Reward {
  id: string;
  study_id: string;
  study_name: string;
  product_name: string;
  amount: number;
  currency: string;
  status: "locked" | "unlocked" | "redeemed" | "processing" | "completed";
  completed_at: string;
  approved_at: string | null;
}

interface RewardBalance {
  total_available: number;
  total_pending: number;
  total_redeemed: number;
  currency: string;
}

// Get participant's rewards with pagination
router.get(
  "/",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<PaginatedResponse<Reward>>>) => {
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
      const limit = parseInt(req.query.limit as string) || 20;
      const status = req.query.status as string;
      const offset = (page - 1) * limit;

      // Get participant record for current user
      const { data: participant } = await supabaseAdmin
        .from("participants")
        .select("id, email")
        .eq("user_id", userId)
        .maybeSingle();

      // Also get user's email from profile for fallback matching
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("email")
        .eq("id", userId)
        .single();

      const userEmail = profile?.email;
      const participantId = participant?.id;

      // If no participant and no email, return empty
      if (!participantId && !userEmail) {
        res.json({
          success: true,
          message: "No rewards found",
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

      // Build query for rewards - match by participant_id OR participant_email
      let query = supabaseAdmin
        .from("study_responses")
        .select(`
          id,
          study_id,
          reward_amount,
          reward_currency,
          reward_status,
          completed_at,
          approved_at,
          studies!inner(name, products!inner(name))
        `, { count: "exact" });

      // Build OR condition for participant matching
      if (participantId && userEmail) {
        query = query.or(`participant_id.eq.${participantId},participant_email.ilike.${userEmail}`);
      } else if (participantId) {
        query = query.eq("participant_id", participantId);
      } else if (userEmail) {
        query = query.ilike("participant_email", userEmail);
      }

      query = query
        .not("reward_status", "eq", "none")
        .order("completed_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (status && status !== "all") {
        query = query.eq("reward_status", status);
      }

      const { data: responses, error, count } = await query;

      if (error) {
        console.error("Get rewards error:", error);
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      // Transform responses to rewards
      const rewards: Reward[] = (responses || []).map((r) => {
        const study = r.studies as unknown as { name: string; products: { name: string } } | null;
        return {
          id: r.id,
          study_id: r.study_id,
          study_name: study?.name || "Unknown Study",
          product_name: study?.products?.name || "Unknown Product",
          amount: r.reward_amount || 0,
          currency: r.reward_currency || "USD",
          status: r.reward_status,
          completed_at: r.completed_at,
          approved_at: r.approved_at,
        };
      });

      res.json({
        success: true,
        message: "Rewards retrieved successfully",
        data: {
          items: rewards,
          total: count || 0,
          page,
          limit,
          totalPages: Math.ceil((count || 0) / limit),
        },
      });
    } catch (err) {
      console.error("Get rewards error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Get participant's reward balance
router.get(
  "/balance",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<RewardBalance>>) => {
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
      const { data: participant } = await supabaseAdmin
        .from("participants")
        .select("id, email")
        .eq("user_id", userId)
        .maybeSingle();

      // Also get user's email from profile for fallback matching
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("email")
        .eq("id", userId)
        .single();

      const userEmail = profile?.email;
      const participantId = participant?.id;

      // If no participant and no email, return zero balance
      if (!participantId && !userEmail) {
        res.json({
          success: true,
          message: "Balance retrieved",
          data: {
            total_available: 0,
            total_pending: 0,
            total_redeemed: 0,
            currency: "USD",
          },
        });
        return;
      }

      // Get all rewards for the participant - match by participant_id OR participant_email
      let query = supabaseAdmin
        .from("study_responses")
        .select("reward_amount, reward_currency, reward_status");

      if (participantId && userEmail) {
        query = query.or(`participant_id.eq.${participantId},participant_email.ilike.${userEmail}`);
      } else if (participantId) {
        query = query.eq("participant_id", participantId);
      } else if (userEmail) {
        query = query.ilike("participant_email", userEmail);
      }

      const { data: responses } = await query.not("reward_status", "eq", "none");

      // Calculate balances (assuming USD for simplicity - in production, would need currency conversion)
      let pendingApproval = 0;
      let redeemable = 0;
      let redeemed = 0;

      for (const r of responses || []) {
        const amount = r.reward_amount || 0;
        switch (r.reward_status) {
          case "locked":
            pendingApproval += amount;
            break;
          case "unlocked":
            redeemable += amount;
            break;
          case "redeemed":
          case "processing":
          case "completed":
            redeemed += amount;
            break;
        }
      }

      res.json({
        success: true,
        message: "Balance retrieved successfully",
        data: {
          total_available: redeemable,
          total_pending: pendingApproval,
          total_redeemed: redeemed,
          currency: "USD",
        },
      });
    } catch (err) {
      console.error("Get balance error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Redeem a reward
router.post(
  "/:responseId/redeem",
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

      const { responseId } = req.params;
      const { payout_method, gift_card_product_id } = req.body;

      if (!payout_method || !["bank_transfer", "gift_card"].includes(payout_method)) {
        res.status(400).json({
          success: false,
          message: "Invalid payout method. Must be 'bank_transfer' or 'gift_card'",
          error: "INVALID_PAYOUT_METHOD",
        });
        return;
      }

      // Get participant record for current user
      const { data: participant } = await supabaseAdmin
        .from("participants")
        .select("id, email, full_name")
        .eq("user_id", userId)
        .maybeSingle();

      // Also get user's email from profile for fallback matching
      const { data: profile } = await supabaseAdmin
        .from("profiles")
        .select("email")
        .eq("id", userId)
        .single();

      const userEmail = profile?.email;
      const participantId = participant?.id;

      if (!participantId && !userEmail) {
        res.status(404).json({
          success: false,
          message: "Unable to verify identity",
          error: "NOT_FOUND",
        });
        return;
      }

      // Get the response and verify it belongs to this participant (by ID or email)
      const { data: response, error: responseError } = await supabaseAdmin
        .from("study_responses")
        .select("id, study_id, reward_amount, reward_currency, reward_status, participant_id, participant_email")
        .eq("id", responseId)
        .single();

      if (responseError || !response) {
        res.status(404).json({
          success: false,
          message: "Reward not found",
          error: "NOT_FOUND",
        });
        return;
      }

      // Verify ownership - check participant_id or participant_email
      const isOwner =
        (participantId && response.participant_id === participantId) ||
        (userEmail && response.participant_email?.toLowerCase() === userEmail.toLowerCase());

      if (!isOwner) {
        res.status(404).json({
          success: false,
          message: "Reward not found",
          error: "NOT_FOUND",
        });
        return;
      }

      if (response.reward_status !== "unlocked") {
        res.status(400).json({
          success: false,
          message: `Cannot redeem reward with status '${response.reward_status}'. Only unlocked rewards can be redeemed.`,
          error: "INVALID_STATUS",
        });
        return;
      }

      // Update response to processing
      const { error: updateError } = await supabaseAdmin
        .from("study_responses")
        .update({
          reward_status: "processing",
        })
        .eq("id", responseId);

      if (updateError) {
        res.status(400).json({
          success: false,
          message: updateError.message,
          error: updateError.code,
        });
        return;
      }

      // Create payout record - use participant ID if available, or response's participant_id
      const payoutParticipantId = participantId || response.participant_id;
      const { data: payout, error: payoutError } = await supabaseAdmin
        .from("participant_payouts")
        .insert({
          participant_id: payoutParticipantId,
          response_id: responseId,
          amount: response.reward_amount,
          currency: response.reward_currency,
          payout_method,
          status: "pending",
        })
        .select()
        .single();

      if (payoutError) {
        // Revert response status
        await supabaseAdmin
          .from("study_responses")
          .update({ reward_status: "unlocked" })
          .eq("id", responseId);

        res.status(400).json({
          success: false,
          message: payoutError.message,
          error: payoutError.code,
        });
        return;
      }

      // For gift cards, we'll process through Tremendous API later
      // For now, just mark as pending for manual processing
      if (payout_method === "gift_card") {
        // In production, this would call the Tremendous API
        // For now, store the product ID for later processing
        await supabaseAdmin
          .from("participant_payouts")
          .update({
            gift_card_brand: gift_card_product_id || "general",
          })
          .eq("id", payout.id);
      }

      res.json({
        success: true,
        message: "Redemption initiated successfully",
        data: {
          payout_id: payout.id,
          status: "pending",
          payout_method,
          amount: response.reward_amount,
          currency: response.reward_currency,
        },
      });
    } catch (err) {
      console.error("Redeem reward error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Get available gift cards (placeholder - will use Tremendous API)
router.get(
  "/gift-cards",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const currency = (req.query.currency as string) || "USD";

      // Placeholder gift card options - in production, this would come from Tremendous API
      const giftCards = [
        {
          id: "amazon",
          name: "Amazon",
          description: "Shop millions of products",
          min_amount: 5,
          max_amount: 500,
          currencies: ["USD", "EUR", "GBP", "CAD"],
        },
        {
          id: "visa",
          name: "Visa Virtual Card",
          description: "Use anywhere Visa is accepted",
          min_amount: 10,
          max_amount: 500,
          currencies: ["USD"],
        },
        {
          id: "starbucks",
          name: "Starbucks",
          description: "Coffee and more",
          min_amount: 5,
          max_amount: 100,
          currencies: ["USD", "CAD"],
        },
        {
          id: "target",
          name: "Target",
          description: "Shop Target stores",
          min_amount: 5,
          max_amount: 500,
          currencies: ["USD"],
        },
        {
          id: "uber",
          name: "Uber",
          description: "Rides and Uber Eats",
          min_amount: 10,
          max_amount: 200,
          currencies: ["USD", "EUR", "GBP", "CAD", "AUD"],
        },
        {
          id: "doordash",
          name: "DoorDash",
          description: "Food delivery",
          min_amount: 10,
          max_amount: 200,
          currencies: ["USD", "CAD", "AUD"],
        },
        {
          id: "apple",
          name: "Apple",
          description: "App Store, iTunes, and more",
          min_amount: 10,
          max_amount: 500,
          currencies: ["USD", "EUR", "GBP", "CAD", "AUD"],
        },
        {
          id: "google_play",
          name: "Google Play",
          description: "Apps, games, movies, and more",
          min_amount: 10,
          max_amount: 500,
          currencies: ["USD", "EUR", "GBP", "CAD", "AUD"],
        },
      ];

      // Filter by currency
      const filteredCards = giftCards.filter((card) =>
        card.currencies.includes(currency)
      );

      res.json({
        success: true,
        message: "Gift cards retrieved successfully",
        data: {
          items: filteredCards,
          currency,
        },
      });
    } catch (err) {
      console.error("Get gift cards error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

export default router;
