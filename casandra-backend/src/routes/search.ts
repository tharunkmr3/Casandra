import { Router, Response } from "express";
import { supabaseAdmin } from "../lib/supabase";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth";

const router = Router();

interface SearchResult {
  id: string;
  type: "study" | "participant" | "product";
  name: string;
  description?: string | null;
  status?: string;
  meta?: Record<string, unknown>;
}

interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
}

// Global search across studies, participants, and products
router.get(
  "/",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<SearchResult[]>>) => {
    try {
      const query = req.query.q as string;
      const limit = parseInt(req.query.limit as string) || 10;

      if (!query || query.trim().length < 2) {
        res.json({
          success: true,
          message: "Search results",
          data: [],
        });
        return;
      }

      const searchTerm = query.trim();
      const results: SearchResult[] = [];

      // Search studies (exclude deleted)
      const { data: studies } = await supabaseAdmin
        .from("studies")
        .select("id, name, status, product_id, products!inner(name)")
        .is("deleted_at", null)
        .ilike("name", `%${searchTerm}%`)
        .limit(limit);

      if (studies) {
        for (const study of studies) {
          const productData = study.products as unknown as { name: string } | null;
          results.push({
            id: study.id,
            type: "study",
            name: study.name,
            status: study.status,
            meta: {
              productName: productData?.name,
            },
          });
        }
      }

      // Search participants
      const { data: participants } = await supabaseAdmin
        .from("participants")
        .select("id, email, full_name, first_name, last_name, status")
        .or(`email.ilike.%${searchTerm}%,full_name.ilike.%${searchTerm}%,first_name.ilike.%${searchTerm}%,last_name.ilike.%${searchTerm}%`)
        .limit(limit);

      if (participants) {
        for (const participant of participants) {
          const displayName = participant.full_name || 
            (participant.first_name && participant.last_name 
              ? `${participant.first_name} ${participant.last_name}` 
              : participant.email);
          
          results.push({
            id: participant.id,
            type: "participant",
            name: displayName,
            description: participant.email !== displayName ? participant.email : undefined,
            status: participant.status,
          });
        }
      }

      // Search products
      const { data: products } = await supabaseAdmin
        .from("products")
        .select("id, name, description, status")
        .ilike("name", `%${searchTerm}%`)
        .limit(limit);

      if (products) {
        for (const product of products) {
          results.push({
            id: product.id,
            type: "product",
            name: product.name,
            description: product.description,
            status: product.status,
          });
        }
      }

      // Sort results - prioritize exact matches, then by type
      results.sort((a, b) => {
        const aExact = a.name.toLowerCase() === searchTerm.toLowerCase();
        const bExact = b.name.toLowerCase() === searchTerm.toLowerCase();
        if (aExact && !bExact) return -1;
        if (!aExact && bExact) return 1;
        
        // Then sort by type: studies first, then participants, then products
        const typeOrder = { study: 0, participant: 1, product: 2 };
        return typeOrder[a.type] - typeOrder[b.type];
      });

      // Limit total results
      const limitedResults = results.slice(0, limit * 3);

      res.json({
        success: true,
        message: "Search results",
        data: limitedResults,
      });
    } catch (err) {
      console.error("Search error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

export default router;

