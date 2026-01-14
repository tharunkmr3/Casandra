import { Router, Response } from "express";
import { supabaseAdmin } from "../lib/supabase";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth";
import * as XLSX from "xlsx";
import multer from "multer";

const router = Router();

// Configure multer for file upload
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      "application/vnd.ms-excel",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "text/csv",
    ];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Only Excel and CSV files are allowed."));
    }
  },
});

interface CustomColumn {
  id: string;
  name: string;
  key: string;
  column_type: "text" | "number" | "select" | "date" | "boolean";
  options: { value: string; label: string }[];
  is_required: boolean;
  is_visible: boolean;
  order_index: number;
  created_at: string;
  updated_at: string;
}

interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
}

// Get all custom columns
router.get(
  "/",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<CustomColumn[]>>) => {
    try {
      const { data: columns, error } = await supabaseAdmin
        .from("participant_custom_columns")
        .select("*")
        .order("order_index", { ascending: true });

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
        message: "Custom columns retrieved successfully",
        data: columns || [],
      });
    } catch (err) {
      console.error("Get custom columns error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Reorder columns (must be defined BEFORE /:id routes to avoid "reorder" being matched as a UUID)
router.put(
  "/reorder",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const { columns } = req.body; // Array of { id, order_index }

      if (!Array.isArray(columns)) {
        res.status(400).json({
          success: false,
          message: "Invalid columns array",
          error: "INVALID_DATA",
        });
        return;
      }

      // Update each column's order
      for (const col of columns) {
        await supabaseAdmin
          .from("participant_custom_columns")
          .update({ order_index: col.order_index })
          .eq("id", col.id);
      }

      res.json({
        success: true,
        message: "Columns reordered successfully",
      });
    } catch (err) {
      console.error("Reorder columns error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Create a new custom column
router.post(
  "/",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<CustomColumn>>) => {
    try {
      const { name, column_type, options, is_required } = req.body;

      if (!name) {
        res.status(400).json({
          success: false,
          message: "Column name is required",
          error: "MISSING_FIELDS",
        });
        return;
      }

      // Generate key from name (snake_case)
      const key = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "");

      // Check if key already exists
      const { data: existing } = await supabaseAdmin
        .from("participant_custom_columns")
        .select("id")
        .eq("key", key)
        .single();

      if (existing) {
        res.status(400).json({
          success: false,
          message: "A column with this name already exists",
          error: "DUPLICATE_KEY",
        });
        return;
      }

      // Get max order_index
      const { data: maxOrderData } = await supabaseAdmin
        .from("participant_custom_columns")
        .select("order_index")
        .order("order_index", { ascending: false })
        .limit(1)
        .single();

      const newOrderIndex = (maxOrderData?.order_index || 0) + 1;

      const { data: column, error } = await supabaseAdmin
        .from("participant_custom_columns")
        .insert({
          name,
          key,
          column_type: column_type || "text",
          options: options || [],
          is_required: is_required || false,
          is_visible: true,
          order_index: newOrderIndex,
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
        message: "Custom column created successfully",
        data: column,
      });
    } catch (err) {
      console.error("Create custom column error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Update a custom column
router.put(
  "/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse<CustomColumn>>) => {
    try {
      const { id } = req.params;
      const { name, column_type, options, is_required, is_visible, order_index } = req.body;

      const updateData: Partial<CustomColumn> & { updated_at: string } = {
        updated_at: new Date().toISOString(),
      };

      if (name !== undefined) {
        updateData.name = name;
        // Also update key if name changes
        updateData.key = name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "_")
          .replace(/^_|_$/g, "");
      }
      if (column_type !== undefined) updateData.column_type = column_type;
      if (options !== undefined) updateData.options = options;
      if (is_required !== undefined) updateData.is_required = is_required;
      if (is_visible !== undefined) updateData.is_visible = is_visible;
      if (order_index !== undefined) updateData.order_index = order_index;

      const { data: column, error } = await supabaseAdmin
        .from("participant_custom_columns")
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
        message: "Custom column updated successfully",
        data: column,
      });
    } catch (err) {
      console.error("Update custom column error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Delete a custom column
router.delete(
  "/:id",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    try {
      const { id } = req.params;

      // Get the column to know its key
      const { data: column } = await supabaseAdmin
        .from("participant_custom_columns")
        .select("key")
        .eq("id", id)
        .single();

      if (!column) {
        res.status(404).json({
          success: false,
          message: "Column not found",
          error: "NOT_FOUND",
        });
        return;
      }

      // Delete the column definition
      const { error } = await supabaseAdmin
        .from("participant_custom_columns")
        .delete()
        .eq("id", id);

      if (error) {
        res.status(400).json({
          success: false,
          message: error.message,
          error: error.code,
        });
        return;
      }

      // Optionally: Remove this field from all participants' custom_fields
      // This is done in the background to not block the response
      // In production, you might want a background job for this

      res.json({
        success: true,
        message: "Custom column deleted successfully",
      });
    } catch (err) {
      console.error("Delete custom column error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Bulk import participants from Excel/CSV
router.post(
  "/import",
  requireAuth,
  upload.single("file"),
  async (req: AuthenticatedRequest, res: Response<ApiResponse<{ imported: number; skipped: number; errors: string[] }>>) => {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          message: "No file uploaded",
          error: "NO_FILE",
        });
        return;
      }

      // Get existing custom columns for mapping
      const { data: customColumns } = await supabaseAdmin
        .from("participant_custom_columns")
        .select("*");

      // Parse the Excel/CSV file
      const workbook = XLSX.read(req.file.buffer, { type: "buffer" });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const rawData = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet);

      if (!rawData.length) {
        res.status(400).json({
          success: false,
          message: "File is empty",
          error: "EMPTY_FILE",
        });
        return;
      }

      // Get existing groups
      const { data: groups } = await supabaseAdmin
        .from("participant_groups")
        .select("id, name");

      const groupNameToId = new Map(
        (groups || []).map((g) => [g.name.toLowerCase(), g.id])
      );

      // Standard field mappings (case-insensitive)
      const standardFields = {
        email: ["email", "e-mail", "email address", "emailaddress"],
        full_name: ["full_name", "fullname", "full name", "name"],
        first_name: ["first_name", "firstname", "first name", "first"],
        last_name: ["last_name", "lastname", "last name", "last"],
        phone: ["phone", "phone number", "phonenumber", "mobile", "telephone"],
        location: ["location", "address"],
        status: ["status"],
        group: ["group", "group name", "participant_group", "participant group"],
      };

      // Custom field column mappings
      const customColumnMap = new Map(
        (customColumns || []).map((c) => [c.name.toLowerCase(), c.key])
      );

      let imported = 0;
      let skipped = 0;
      const errors: string[] = [];

      for (let i = 0; i < rawData.length; i++) {
        const row = rawData[i];
        const rowNum = i + 2; // +2 because Excel is 1-indexed and has header row

        try {
          // Map row to participant data
          const participant: {
            email?: string;
            full_name?: string;
            first_name?: string;
            last_name?: string;
            phone?: string;
            location?: string;
            status?: string;
            group_id?: string;
            custom_fields: Record<string, unknown>;
          } = {
            custom_fields: {},
          };

          // Get column headers from the row
          const rowKeys = Object.keys(row);

          for (const key of rowKeys) {
            const lowerKey = key.toLowerCase().trim();
            const value = row[key];

            // Check standard fields
            let matched = false;
            for (const [field, aliases] of Object.entries(standardFields)) {
              if (aliases.includes(lowerKey)) {
                if (field === "group") {
                  // Try to match group by name
                  const groupId = groupNameToId.get(String(value).toLowerCase());
                  if (groupId) {
                    participant.group_id = groupId;
                  }
                } else {
                  (participant as Record<string, unknown>)[field] = value;
                }
                matched = true;
                break;
              }
            }

            // If not a standard field, check custom columns
            if (!matched) {
              const customKey = customColumnMap.get(lowerKey);
              if (customKey) {
                participant.custom_fields[customKey] = value;
              } else {
                // Create as new custom field with original key
                const sanitizedKey = lowerKey.replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
                participant.custom_fields[sanitizedKey] = value;
              }
            }
          }

          // Validate email
          if (!participant.email) {
            errors.push(`Row ${rowNum}: Missing email`);
            skipped++;
            continue;
          }

          // Set default status
          if (!participant.status || !["pending", "active", "inactive", "blocked"].includes(participant.status)) {
            participant.status = "pending";
          }

          // Try to create or update the participant
          const { data: existing } = await supabaseAdmin
            .from("participants")
            .select("id")
            .eq("email", participant.email)
            .single();

          if (existing) {
            // Update existing participant
            const { error: updateError } = await supabaseAdmin
              .from("participants")
              .update({
                full_name: participant.full_name,
                first_name: participant.first_name,
                last_name: participant.last_name,
                phone: participant.phone,
                location: participant.location,
                status: participant.status,
                group_id: participant.group_id,
                custom_fields: participant.custom_fields,
                updated_at: new Date().toISOString(),
              })
              .eq("id", existing.id);

            if (updateError) {
              errors.push(`Row ${rowNum}: ${updateError.message}`);
              skipped++;
            } else {
              imported++;
            }
          } else {
            // Insert new participant
            const { error: insertError } = await supabaseAdmin
              .from("participants")
              .insert({
                email: participant.email,
                full_name: participant.full_name || null,
                first_name: participant.first_name || null,
                last_name: participant.last_name || null,
                phone: participant.phone || null,
                location: participant.location || null,
                status: participant.status,
                group_id: participant.group_id || null,
                custom_fields: participant.custom_fields,
              });

            if (insertError) {
              errors.push(`Row ${rowNum}: ${insertError.message}`);
              skipped++;
            } else {
              imported++;
            }
          }
        } catch (rowError) {
          errors.push(`Row ${rowNum}: ${rowError instanceof Error ? rowError.message : "Unknown error"}`);
          skipped++;
        }
      }

      // Create any new custom columns that were discovered
      const existingKeys = new Set((customColumns || []).map((c) => c.key));
      const discoveredKeys = new Set<string>();

      for (const row of rawData) {
        for (const key of Object.keys(row)) {
          const lowerKey = key.toLowerCase().trim();
          const sanitizedKey = lowerKey.replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
          
          // Check if it's not a standard field and not an existing custom column
          const isStandardField = Object.values(standardFields).some(aliases => aliases.includes(lowerKey));
          
          if (!isStandardField && !existingKeys.has(sanitizedKey) && !discoveredKeys.has(sanitizedKey)) {
            discoveredKeys.add(sanitizedKey);
            
            // Create new custom column (ignore if already exists)
            try {
              await supabaseAdmin
                .from("participant_custom_columns")
                .insert({
                  name: key, // Use original name with casing
                  key: sanitizedKey,
                  column_type: "text",
                  is_visible: true,
                });
            } catch {
              // Ignore duplicate key errors
            }
          }
        }
      }

      res.json({
        success: true,
        message: `Import completed: ${imported} imported, ${skipped} skipped`,
        data: {
          imported,
          skipped,
          errors: errors.slice(0, 10), // Limit errors to first 10
        },
      });
    } catch (err) {
      console.error("Import participants error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

// Download sample template
router.get(
  "/template",
  requireAuth,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      // Get existing custom columns
      const { data: customColumns } = await supabaseAdmin
        .from("participant_custom_columns")
        .select("*")
        .order("order_index", { ascending: true });

      // Standard headers
      const headers = [
        "Email",
        "First Name",
        "Last Name",
        "Phone",
        "Status",
        "Group",
        ...(customColumns || []).map((c) => c.name),
      ];

      // Create sample data
      const sampleData = [
        {
          Email: "john.doe@example.com",
          "First Name": "John",
          "Last Name": "Doe",
          Phone: "+1 555-0123",
          Status: "active",
          Group: "",
          ...(customColumns || []).reduce((acc, c) => {
            acc[c.name] = c.column_type === "select" && c.options?.[0] 
              ? c.options[0].value 
              : "";
            return acc;
          }, {} as Record<string, string>),
        },
      ];

      const worksheet = XLSX.utils.json_to_sheet(sampleData, { header: headers });
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Participants");

      const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", "attachment; filename=participants_template.xlsx");
      res.send(buffer);
    } catch (err) {
      console.error("Download template error:", err);
      res.status(500).json({
        success: false,
        message: "Internal server error",
        error: "INTERNAL_ERROR",
      });
    }
  }
);

export default router;
