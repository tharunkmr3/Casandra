import { Router, Response } from "express";
import { supabaseAdmin } from "../lib/supabase";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth";

const router = Router();

interface Vendor {
  id: string;
  name: string;
  description: string | null;
  logo_url: string | null;
  website_url: string | null;
  status: "active" | "inactive";
  created_at: string;
  updated_at: string;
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

// Get all vendors with pagination
router.get(
  "/",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<PaginatedResponse<Vendor>>>) => {
    try {
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 10;
      const status = req.query.status as string;
      const search = req.query.search as string;
      const offset = (page - 1) * limit;

      let query = supabaseAdmin
        .from("coupon_vendors")
        .select("*", { count: "exact" })
        .order("name", { ascending: true })
        .range(offset, offset + limit - 1);

      if (status) {
        query = query.eq("status", status);
      }

      if (search) {
        query = query.ilike("name", `%${search}%`);
      }

      const { data: vendors, error, count } = await query;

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
        message: "Vendors retrieved successfully",
        data: {
          items: vendors || [],
          total: count || 0,
          page,
          limit,
          totalPages: Math.ceil((count || 0) / limit),
        },
      });
    } catch (err) {
      console.error("Get vendors error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Get all active vendors (for dropdowns)
router.get(
  "/active",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<Vendor[]>>) => {
    try {
      const { data: vendors, error } = await supabaseAdmin
        .from("coupon_vendors")
        .select("*")
        .eq("status", "active")
        .order("name", { ascending: true });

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
        message: "Active vendors retrieved successfully",
        data: vendors || [],
      });
    } catch (err) {
      console.error("Get active vendors error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Get single vendor
router.get(
  "/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<Vendor>>) => {
    try {
      const { id } = req.params;

      const { data: vendor, error } = await supabaseAdmin
        .from("coupon_vendors")
        .select("*")
        .eq("id", id)
        .single();

      if (error) {
        res.status(404).json({
          success: false,
          message: "Vendor not found",
          error: "NOT_FOUND",
        });
        return;
      }

      res.json({
        success: true,
        message: "Vendor retrieved successfully",
        data: vendor,
      });
    } catch (err) {
      console.error("Get vendor error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Create vendor
router.post(
  "/",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<Vendor>>) => {
    try {
      const { name, description, logo_url, website_url } = req.body;

      if (!name) {
        res.status(400).json({
          success: false,
          message: "Vendor name is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      const { data: vendor, error } = await supabaseAdmin
        .from("coupon_vendors")
        .insert({
          name,
          description: description || null,
          logo_url: logo_url || null,
          website_url: website_url || null,
          status: "active",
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
        message: "Vendor created successfully",
        data: vendor,
      });
    } catch (err) {
      console.error("Create vendor error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Update vendor
router.put(
  "/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<Vendor>>) => {
    try {
      const { id } = req.params;
      const { name, description, logo_url, website_url, status } = req.body;

      const { data: vendor, error } = await supabaseAdmin
        .from("coupon_vendors")
        .update({
          name,
          description,
          logo_url,
          website_url,
          status,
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
        message: "Vendor updated successfully",
        data: vendor,
      });
    } catch (err) {
      console.error("Update vendor error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Delete vendor
router.delete(
  "/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const { id } = req.params;

      const { error } = await supabaseAdmin.from("coupon_vendors").delete().eq("id", id);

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
        message: "Vendor deleted successfully",
      });
    } catch (err) {
      console.error("Delete vendor error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

export default router;



