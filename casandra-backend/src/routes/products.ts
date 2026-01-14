import { Router, Response } from "express";
import { supabaseAdmin } from "../lib/supabase";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth";

const router = Router();

interface Product {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  url: string | null;
  logo_url: string | null;
  status: "draft" | "active" | "archived";
  created_at: string;
  updated_at: string;
}

interface ProductWithStats extends Product {
  total_studies: number;
  active_studies: number;
  total_responses: number;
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

// Get all products with pagination
router.get(
  "/",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<PaginatedResponse<ProductWithStats>>>) => {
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
      const search = req.query.search as string;
      const offset = (page - 1) * limit;

      let query = supabaseAdmin
        .from("products")
        .select("*", { count: "exact" })
        .eq("owner_id", userId) // Filter by owner
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (status) {
        query = query.eq("status", status);
      }

      if (search) {
        query = query.ilike("name", `%${search}%`);
      }

      const { data: products, error, count } = await query;

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      // Get study stats for each product
      const productsWithStats = await Promise.all(
        (products || []).map(async (product: Product) => {
          const { data: studies } = await supabaseAdmin
            .from("studies")
            .select("id, status, total_responses")
            .eq("product_id", product.id);

          const totalStudies = studies?.length || 0;
          const activeStudies = studies?.filter((s) => s.status === "active").length || 0;
          const totalResponses = studies?.reduce((acc, s) => acc + (s.total_responses || 0), 0) || 0;

          return {
            ...product,
            total_studies: totalStudies,
            active_studies: activeStudies,
            total_responses: totalResponses,
          };
        })
      );

      res.json({
        success: true,
        message: "Products retrieved successfully",
        data: {
          items: productsWithStats,
          total: count || 0,
          page,
          limit,
          totalPages: Math.ceil((count || 0) / limit),
        },
      });
    } catch (err) {
      console.error("Get products error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Get single product
router.get(
  "/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<ProductWithStats>>) => {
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

      const { data: product, error } = await supabaseAdmin
        .from("products")
        .select("*")
        .eq("id", id)
        .eq("owner_id", userId) // Filter by owner
        .single();

      if (error) {
        res.status(404).json({
          success: false,
          message: "Product not found",
          error: "NOT_FOUND",
        });
        return;
      }

      // Get study stats
      const { data: studies } = await supabaseAdmin
        .from("studies")
        .select("id, status, total_responses")
        .eq("product_id", id);

      const totalStudies = studies?.length || 0;
      const activeStudies = studies?.filter((s) => s.status === "active").length || 0;
      const totalResponses = studies?.reduce((acc, s) => acc + (s.total_responses || 0), 0) || 0;

      res.json({
        success: true,
        message: "Product retrieved successfully",
        data: {
          ...product,
          total_studies: totalStudies,
          active_studies: activeStudies,
          total_responses: totalResponses,
        },
      });
    } catch (err) {
      console.error("Get product error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Create product
router.post(
  "/",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<Product>>) => {
    try {
      const { name, description, url, logo_url } = req.body;
      const userId = req.user!.id;

      if (!name) {
        res.status(400).json({
          success: false,
          message: "Product name is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      const { data: product, error } = await supabaseAdmin
        .from("products")
        .insert({
          owner_id: userId,
          name,
          description: description || null,
          url: url || null,
          logo_url: logo_url || null,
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
        message: "Product created successfully",
        data: product,
      });
    } catch (err) {
      console.error("Create product error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Update product
router.put(
  "/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<Product>>) => {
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
      const { name, description, url, logo_url, status } = req.body;

      const { data: product, error } = await supabaseAdmin
        .from("products")
        .update({
          name,
          description,
          url,
          logo_url,
          status,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("owner_id", userId) // Filter by owner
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
        message: "Product updated successfully",
        data: product,
      });
    } catch (err) {
      console.error("Update product error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Delete product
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

      const { error } = await supabaseAdmin.from("products").delete().eq("id", id).eq("owner_id", userId);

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
        message: "Product deleted successfully",
      });
    } catch (err) {
      console.error("Delete product error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// ==================== PRODUCT ROLES ====================

interface ProductRole {
  id: string;
  product_id: string;
  name: string;
  description: string | null;
  color: string;
  created_at: string;
  updated_at: string;
}

// Get all roles for a product
router.get(
  "/:id/roles",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<ProductRole[]>>) => {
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

      // Verify product belongs to user
      const { data: product } = await supabaseAdmin
        .from("products")
        .select("id")
        .eq("id", id)
        .eq("owner_id", userId)
        .single();

      if (!product) {
        res.status(404).json({
          success: false,
          message: "Product not found",
          error: "NOT_FOUND",
        });
        return;
      }

      const { data: roles, error } = await supabaseAdmin
        .from("product_roles")
        .select("*")
        .eq("product_id", id)
        .order("name");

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
        message: "Roles retrieved successfully",
        data: roles || [],
      });
    } catch (err) {
      console.error("Get product roles error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Create a role for a product
router.post(
  "/:id/roles",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<ProductRole>>) => {
    try {
      const { id } = req.params;
      const { name, description, color } = req.body;

      if (!name) {
        res.status(400).json({
          success: false,
          message: "Role name is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      const { data: role, error } = await supabaseAdmin
        .from("product_roles")
        .insert({
          product_id: id,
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
        message: "Role created successfully",
        data: role,
      });
    } catch (err) {
      console.error("Create product role error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Update a role
router.put(
  "/:id/roles/:roleId",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<ProductRole>>) => {
    try {
      const { id, roleId } = req.params;
      const { name, description, color } = req.body;

      const { data: role, error } = await supabaseAdmin
        .from("product_roles")
        .update({
          name,
          description,
          color,
          updated_at: new Date().toISOString(),
        })
        .eq("id", roleId)
        .eq("product_id", id)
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
        message: "Role updated successfully",
        data: role,
      });
    } catch (err) {
      console.error("Update product role error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Delete a role
router.delete(
  "/:id/roles/:roleId",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const { id, roleId } = req.params;

      const { error } = await supabaseAdmin
        .from("product_roles")
        .delete()
        .eq("id", roleId)
        .eq("product_id", id);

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
        message: "Role deleted successfully",
      });
    } catch (err) {
      console.error("Delete product role error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// ==================== PRODUCT LOCATIONS ====================

interface ProductLocation {
  id: string;
  product_id: string;
  name: string;
  country: string | null;
  city: string | null;
  timezone: string | null;
  created_at: string;
  updated_at: string;
}

// Get all locations for a product
router.get(
  "/:id/locations",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<ProductLocation[]>>) => {
    try {
      const { id } = req.params;

      const { data: locations, error } = await supabaseAdmin
        .from("product_locations")
        .select("*")
        .eq("product_id", id)
        .order("name");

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
        message: "Locations retrieved successfully",
        data: locations || [],
      });
    } catch (err) {
      console.error("Get product locations error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Create a location for a product
router.post(
  "/:id/locations",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<ProductLocation>>) => {
    try {
      const { id } = req.params;
      const { name, country, city, timezone } = req.body;

      if (!name) {
        res.status(400).json({
          success: false,
          message: "Location name is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      const { data: location, error } = await supabaseAdmin
        .from("product_locations")
        .insert({
          product_id: id,
          name,
          country: country || null,
          city: city || null,
          timezone: timezone || null,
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
        message: "Location created successfully",
        data: location,
      });
    } catch (err) {
      console.error("Create product location error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Update a location
router.put(
  "/:id/locations/:locationId",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<ProductLocation>>) => {
    try {
      const { id, locationId } = req.params;
      const { name, country, city, timezone } = req.body;

      const { data: location, error } = await supabaseAdmin
        .from("product_locations")
        .update({
          name,
          country,
          city,
          timezone,
          updated_at: new Date().toISOString(),
        })
        .eq("id", locationId)
        .eq("product_id", id)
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
        message: "Location updated successfully",
        data: location,
      });
    } catch (err) {
      console.error("Update product location error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Delete a location
router.delete(
  "/:id/locations/:locationId",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const { id, locationId } = req.params;

      const { error } = await supabaseAdmin
        .from("product_locations")
        .delete()
        .eq("id", locationId)
        .eq("product_id", id);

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
        message: "Location deleted successfully",
      });
    } catch (err) {
      console.error("Delete product location error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// ==================== PRODUCT PARTICIPANTS ====================

interface ProductParticipant {
  id: string;
  product_id: string;
  participant_id: string;
  role_id: string | null;
  location_id: string | null;
  status: "pending" | "active" | "inactive" | "removed";
  invited_at: string | null;
  joined_at: string | null;
  invite_token: string | null;
  created_at: string;
  updated_at: string;
  participant?: {
    id: string;
    email: string;
    full_name: string | null;
    first_name: string | null;
    last_name: string | null;
    status: string;
    total_tests_completed: number;
    rating: number | null;
  };
  role?: ProductRole;
  location?: ProductLocation;
}

// Get all participants for a product
router.get(
  "/:id/participants",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<PaginatedResponse<ProductParticipant>>>) => {
    try {
      const { id } = req.params;
      const page = parseInt(req.query.page as string) || 1;
      const limit = parseInt(req.query.limit as string) || 20;
      const status = req.query.status as string;
      const roleId = req.query.role_id as string;
      const locationId = req.query.location_id as string;
      const search = req.query.search as string;
      const offset = (page - 1) * limit;

      let query = supabaseAdmin
        .from("product_participants")
        .select(`
          *,
          participant:participants(id, email, full_name, first_name, last_name, status, total_tests_completed, rating),
          role:product_roles(id, name, color, description),
          location:product_locations(id, name, country, city)
        `, { count: "exact" })
        .eq("product_id", id)
        .order("joined_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (status) {
        query = query.eq("status", status);
      }

      if (roleId) {
        query = query.eq("role_id", roleId);
      }

      if (locationId) {
        query = query.eq("location_id", locationId);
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

      // If search is provided, filter by participant email or name
      let filteredParticipants = participants || [];
      if (search) {
        const searchLower = search.toLowerCase();
        filteredParticipants = filteredParticipants.filter((p: ProductParticipant) => {
          const participant = p.participant;
          if (!participant) return false;
          return (
            participant.email?.toLowerCase().includes(searchLower) ||
            participant.full_name?.toLowerCase().includes(searchLower) ||
            participant.first_name?.toLowerCase().includes(searchLower) ||
            participant.last_name?.toLowerCase().includes(searchLower)
          );
        });
      }

      res.json({
        success: true,
        message: "Participants retrieved successfully",
        data: {
          items: filteredParticipants,
          total: search ? filteredParticipants.length : (count || 0),
          page,
          limit,
          totalPages: Math.ceil((search ? filteredParticipants.length : (count || 0)) / limit),
        },
      });
    } catch (err) {
      console.error("Get product participants error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Add participant to product (link existing participant)
router.post(
  "/:id/participants",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<ProductParticipant>>) => {
    try {
      const { id } = req.params;
      const { participant_id, role_id, location_id } = req.body;

      if (!participant_id) {
        res.status(400).json({
          success: false,
          message: "Participant ID is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      // Check if participant already exists
      const { data: existing } = await supabaseAdmin
        .from("product_participants")
        .select("id")
        .eq("product_id", id)
        .eq("participant_id", participant_id)
        .single();

      if (existing) {
        res.status(400).json({
          success: false,
          message: "Participant already linked to this product",
          error: "DUPLICATE",
        });
        return;
      }

      const { data: participant, error } = await supabaseAdmin
        .from("product_participants")
        .insert({
          product_id: id,
          participant_id,
          role_id: role_id || null,
          location_id: location_id || null,
          status: "active",
          joined_at: new Date().toISOString(),
        })
        .select(`
          *,
          participant:participants(id, email, full_name, first_name, last_name, status, total_tests_completed, rating),
          role:product_roles(id, name, color, description),
          location:product_locations(id, name, country, city)
        `)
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
      console.error("Add product participant error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Invite participant to product (by email)
router.post(
  "/:id/participants/invite",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<{ invite_token: string; email: string }>>) => {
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
      const { email, role_id, location_id } = req.body;

      if (!email) {
        res.status(400).json({
          success: false,
          message: "Email is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      // Check if participant already exists for this follower
      let participantId: string | null = null;
      const { data: existingParticipant } = await supabaseAdmin
        .from("participants")
        .select("id")
        .eq("email", email.toLowerCase())
        .eq("follower_id", userId)
        .single();

      if (existingParticipant) {
        participantId = existingParticipant.id;
        
        // Check if already linked to product
        const { data: existingLink } = await supabaseAdmin
          .from("product_participants")
          .select("id")
          .eq("product_id", id)
          .eq("participant_id", participantId)
          .single();

        if (existingLink) {
          res.status(400).json({
            success: false,
            message: "Participant already linked to this product",
            error: "DUPLICATE",
          });
          return;
        }
      } else {
        // Check if this email belongs to an existing user (auto-link)
        const { data: existingProfile } = await supabaseAdmin
          .from("profiles")
          .select("id")
          .eq("email", email.toLowerCase())
          .single();

        // Create new participant
        const { data: newParticipant, error: participantError } = await supabaseAdmin
          .from("participants")
          .insert({
            email: email.toLowerCase(),
            status: existingProfile ? "active" : "pending",
            follower_id: userId,
            user_id: existingProfile?.id || null,
          })
          .select()
          .single();

        if (participantError) {
          res.status(400).json({
            success: false,
            message: participantError.message,
            error: participantError.code,
          });
          return;
        }

        participantId = newParticipant.id;
      }

      // Generate invite token
      const inviteToken = `inv_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;

      // Create product participant with pending status
      const { error } = await supabaseAdmin
        .from("product_participants")
        .insert({
          product_id: id,
          participant_id: participantId,
          role_id: role_id || null,
          location_id: location_id || null,
          status: "pending",
          invited_at: new Date().toISOString(),
          invite_token: inviteToken,
        });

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
        message: "Invitation sent successfully",
        data: {
          invite_token: inviteToken,
          email,
        },
      });
    } catch (err) {
      console.error("Invite product participant error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Update participant (role, location, status)
router.put(
  "/:id/participants/:participantId",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<ProductParticipant>>) => {
    try {
      const { id, participantId } = req.params;
      const { role_id, location_id, status } = req.body;

      const updateData: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };

      if (role_id !== undefined) updateData.role_id = role_id || null;
      if (location_id !== undefined) updateData.location_id = location_id || null;
      if (status) updateData.status = status;

      const { data: participant, error } = await supabaseAdmin
        .from("product_participants")
        .update(updateData)
        .eq("id", participantId)
        .eq("product_id", id)
        .select(`
          *,
          participant:participants(id, email, full_name, first_name, last_name, status, total_tests_completed, rating),
          role:product_roles(id, name, color, description),
          location:product_locations(id, name, country, city)
        `)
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
      console.error("Update product participant error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Remove participant from product
router.delete(
  "/:id/participants/:participantId",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const { id, participantId } = req.params;

      const { error } = await supabaseAdmin
        .from("product_participants")
        .delete()
        .eq("id", participantId)
        .eq("product_id", id);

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
        message: "Participant removed successfully",
      });
    } catch (err) {
      console.error("Remove product participant error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Bulk add participants to product
router.post(
  "/:id/participants/bulk",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<{ added: number; skipped: number }>>) => {
    try {
      const { id } = req.params;
      const { participant_ids, role_id, location_id } = req.body;

      if (!participant_ids || !Array.isArray(participant_ids) || participant_ids.length === 0) {
        res.status(400).json({
          success: false,
          message: "Participant IDs array is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      // Get existing participants
      const { data: existing } = await supabaseAdmin
        .from("product_participants")
        .select("participant_id")
        .eq("product_id", id)
        .in("participant_id", participant_ids);

      const existingIds = new Set((existing || []).map((e) => e.participant_id));
      const newParticipantIds = participant_ids.filter((pid: string) => !existingIds.has(pid));

      if (newParticipantIds.length === 0) {
        res.json({
          success: true,
          message: "All participants already linked",
          data: { added: 0, skipped: participant_ids.length },
        });
        return;
      }

      const insertData = newParticipantIds.map((participant_id: string) => ({
        product_id: id,
        participant_id,
        role_id: role_id || null,
        location_id: location_id || null,
        status: "active",
        joined_at: new Date().toISOString(),
      }));

      const { error } = await supabaseAdmin
        .from("product_participants")
        .insert(insertData);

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
        message: `Added ${newParticipantIds.length} participants`,
        data: {
          added: newParticipantIds.length,
          skipped: participant_ids.length - newParticipantIds.length,
        },
      });
    } catch (err) {
      console.error("Bulk add participants error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

export default router;

