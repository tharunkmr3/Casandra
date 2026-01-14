import express from "express";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth";
import { supabaseAdmin } from "../lib/supabase";
import multer from "multer";
import { v4 as uuidv4 } from "uuid";

const router = express.Router();

// Supported file types
const SUPPORTED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/gif",
  "image/webp",
  "image/svg+xml",
  "image/bmp",
  "image/tiff",
];

const SUPPORTED_VIDEO_TYPES = [
  "video/mp4",
  "video/webm",
  "video/quicktime", // MOV
  "video/x-msvideo", // AVI
  "video/x-matroska", // MKV
  "video/ogg",
  "video/x-m4v",
  "video/mpeg",
  "video/3gpp",
];

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB max
  },
  fileFilter: (_req, file, cb) => {
    const isImage = SUPPORTED_IMAGE_TYPES.includes(file.mimetype);
    const isVideo = SUPPORTED_VIDEO_TYPES.includes(file.mimetype);
    
    // Also accept generic image/* and video/* types
    const isGenericImage = file.mimetype.startsWith("image/");
    const isGenericVideo = file.mimetype.startsWith("video/");
    
    if (isImage || isVideo || isGenericImage || isGenericVideo) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}`));
    }
  },
});

// Upload study media (images/videos)
router.post(
  "/study-media",
  requireAuth,
  (req, res, next) => {
    upload.single("file")(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        console.error("Multer error:", err);
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({
            success: false,
            error: "File too large. Maximum size is 100MB.",
          });
        }
        return res.status(400).json({
          success: false,
          error: `Upload error: ${err.message}`,
        });
      } else if (err) {
        console.error("File filter error:", err);
        return res.status(400).json({
          success: false,
          error: err.message || "Unsupported file type",
        });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      const file = req.file;
      const { studyId, nodeId } = req.body;

      console.log("Upload request received:", {
        hasFile: !!file,
        studyId,
        nodeId,
        fileType: file?.mimetype,
        fileSize: file?.size,
      });

      if (!file) {
        return res.status(400).json({
          success: false,
          error: "No file provided",
        });
      }

      if (!studyId) {
        return res.status(400).json({
          success: false,
          error: "Study ID is required",
        });
      }

      // Generate unique filename with lowercase extension
      const fileExt = file.originalname.split(".").pop()?.toLowerCase() || "bin";
      const fileName = `${studyId}/${nodeId || uuidv4()}-${Date.now()}.${fileExt}`;

      console.log("Uploading to Supabase storage:", fileName);

      // Upload to Supabase Storage
      const { data, error } = await supabaseAdmin.storage
        .from("study-media")
        .upload(fileName, file.buffer, {
          contentType: file.mimetype,
          upsert: true,
        });

      if (error) {
        console.error("Storage upload error:", error);
        return res.status(500).json({
          success: false,
          error: `Failed to upload file: ${error.message}`,
        });
      }

      console.log("Upload successful:", data);

      // Get public URL
      const { data: urlData } = supabaseAdmin.storage
        .from("study-media")
        .getPublicUrl(fileName);

      // For videos, we might want to generate a thumbnail
      // For now, just return the same URL
      const isVideo = file.mimetype.startsWith("video/");

      res.json({
        success: true,
        data: {
          url: urlData.publicUrl,
          thumbnailUrl: isVideo ? urlData.publicUrl : urlData.publicUrl,
          fileName: fileName,
          fileType: file.mimetype,
          fileSize: file.size,
        },
      });
    } catch (error) {
      console.error("Upload error:", error);
      res.status(500).json({
        success: false,
        error: "Failed to upload file",
      });
    }
  }
);

// Upload product logo
router.post(
  "/product-logo",
  requireAuth,
  (req, res, next) => {
    upload.single("file")(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        console.error("Multer error:", err);
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({
            success: false,
            error: "File too large. Maximum size is 5MB.",
          });
        }
        return res.status(400).json({
          success: false,
          error: `Upload error: ${err.message}`,
        });
      } else if (err) {
        console.error("File filter error:", err);
        return res.status(400).json({
          success: false,
          error: err.message || "Unsupported file type",
        });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      const file = req.file;
      const { productId } = req.body;

      console.log("Product logo upload request received:", {
        hasFile: !!file,
        productId,
        fileType: file?.mimetype,
        fileSize: file?.size,
      });

      if (!file) {
        return res.status(400).json({
          success: false,
          error: "No file provided",
        });
      }

      // Only allow images for logos
      if (!file.mimetype.startsWith("image/")) {
        return res.status(400).json({
          success: false,
          error: "Only image files are allowed for logos",
        });
      }

      // Generate unique filename - derive extension from mimetype since blob uploads don't have proper filenames
      const mimeToExt: Record<string, string> = {
        "image/png": "png",
        "image/jpeg": "jpg",
        "image/jpg": "jpg",
        "image/gif": "gif",
        "image/webp": "webp",
        "image/svg+xml": "svg",
      };
      const fileExt = mimeToExt[file.mimetype] || file.originalname.split(".").pop()?.toLowerCase() || "png";
      const fileName = `${productId || uuidv4()}-${Date.now()}.${fileExt}`;

      console.log("Uploading product logo to Supabase storage:", fileName);

      // Upload to Supabase Storage
      const { data, error } = await supabaseAdmin.storage
        .from("product-logos")
        .upload(fileName, file.buffer, {
          contentType: file.mimetype,
          upsert: true,
        });

      if (error) {
        console.error("Storage upload error:", error);
        return res.status(500).json({
          success: false,
          error: `Failed to upload file: ${error.message}`,
        });
      }

      console.log("Upload successful:", data);

      // Get public URL
      const { data: urlData } = supabaseAdmin.storage
        .from("product-logos")
        .getPublicUrl(fileName);

      res.json({
        success: true,
        data: {
          url: urlData.publicUrl,
          fileName: fileName,
          fileType: file.mimetype,
          fileSize: file.size,
        },
      });
    } catch (error) {
      console.error("Upload error:", error);
      res.status(500).json({
        success: false,
        error: "Failed to upload file",
      });
    }
  }
);

// Delete product logo
router.delete("/product-logo/:fileName", requireAuth, async (req, res) => {
  try {
    const { fileName } = req.params;

    const { error } = await supabaseAdmin.storage
      .from("product-logos")
      .remove([fileName]);

    if (error) {
      console.error("Storage delete error:", error);
      return res.status(500).json({
        success: false,
        error: "Failed to delete file",
      });
    }

    res.json({
      success: true,
      message: "File deleted successfully",
    });
  } catch (error) {
    console.error("Delete error:", error);
    res.status(500).json({
      success: false,
      error: "Failed to delete file",
    });
  }
});

// Upload user avatar
router.post(
  "/avatar",
  requireAuth,
  (req, res, next) => {
    upload.single("file")(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        console.error("Multer error:", err);
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({
            success: false,
            error: "File too large. Maximum size is 5MB.",
          });
        }
        return res.status(400).json({
          success: false,
          error: `Upload error: ${err.message}`,
        });
      } else if (err) {
        console.error("File filter error:", err);
        return res.status(400).json({
          success: false,
          error: err.message || "Unsupported file type",
        });
      }
      next();
    });
  },
  async (req: AuthenticatedRequest, res) => {
    try {
      const file = req.file;
      const userId = req.user?.id;

      console.log("Avatar upload request received:", {
        hasFile: !!file,
        userId,
        fileType: file?.mimetype,
        fileSize: file?.size,
      });

      if (!file) {
        return res.status(400).json({
          success: false,
          error: "No file provided",
        });
      }

      if (!userId) {
        return res.status(401).json({
          success: false,
          error: "User not authenticated",
        });
      }

      // Only allow images for avatars
      if (!file.mimetype.startsWith("image/")) {
        return res.status(400).json({
          success: false,
          error: "Only image files are allowed for avatars",
        });
      }

      // Check file size (5MB max)
      if (file.size > 5 * 1024 * 1024) {
        return res.status(400).json({
          success: false,
          error: "File too large. Maximum size is 5MB.",
        });
      }

      // Generate unique filename - derive extension from mimetype
      const mimeToExt: Record<string, string> = {
        "image/png": "png",
        "image/jpeg": "jpg",
        "image/jpg": "jpg",
        "image/gif": "gif",
        "image/webp": "webp",
      };
      const fileExt = mimeToExt[file.mimetype] || file.originalname.split(".").pop()?.toLowerCase() || "png";
      const fileName = `${userId}-${Date.now()}.${fileExt}`;

      console.log("Uploading avatar to Supabase storage:", fileName);

      // Ensure the avatars bucket exists
      const { data: buckets } = await supabaseAdmin.storage.listBuckets();
      const avatarsBucketExists = buckets?.some(b => b.name === "avatars");

      if (!avatarsBucketExists) {
        console.log("Creating avatars bucket...");
        const { error: createError } = await supabaseAdmin.storage.createBucket("avatars", {
          public: true,
          fileSizeLimit: 5 * 1024 * 1024, // 5MB
          allowedMimeTypes: ["image/png", "image/jpeg", "image/jpg", "image/gif", "image/webp"],
        });
        if (createError && !createError.message.includes("already exists")) {
          console.error("Failed to create avatars bucket:", createError);
          return res.status(500).json({
            success: false,
            error: `Failed to create storage bucket: ${createError.message}`,
          });
        }
      }

      // Upload to Supabase Storage
      const { data, error } = await supabaseAdmin.storage
        .from("avatars")
        .upload(fileName, file.buffer, {
          contentType: file.mimetype,
          upsert: true,
        });

      if (error) {
        console.error("Storage upload error:", error);
        return res.status(500).json({
          success: false,
          error: `Failed to upload file: ${error.message}`,
        });
      }

      console.log("Upload successful:", data);

      // Get public URL
      const { data: urlData } = supabaseAdmin.storage
        .from("avatars")
        .getPublicUrl(fileName);

      res.json({
        success: true,
        data: {
          url: urlData.publicUrl,
          fileName: fileName,
          fileType: file.mimetype,
          fileSize: file.size,
        },
      });
    } catch (error) {
      console.error("Upload error:", error);
      res.status(500).json({
        success: false,
        error: "Failed to upload file",
      });
    }
  }
);

// Delete user avatar
router.delete("/avatar/:fileName", requireAuth, async (req, res) => {
  try {
    const { fileName } = req.params;

    const { error } = await supabaseAdmin.storage
      .from("avatars")
      .remove([fileName]);

    if (error) {
      console.error("Storage delete error:", error);
      return res.status(500).json({
        success: false,
        error: "Failed to delete file",
      });
    }

    res.json({
      success: true,
      message: "File deleted successfully",
    });
  } catch (error) {
    console.error("Delete error:", error);
    res.status(500).json({
      success: false,
      error: "Failed to delete file",
    });
  }
});

// Delete study media
router.delete("/study-media/:fileName", requireAuth, async (req, res) => {
  try {
    const { fileName } = req.params;

    const { error } = await supabaseAdmin.storage
      .from("study-media")
      .remove([fileName]);

    if (error) {
      console.error("Storage delete error:", error);
      return res.status(500).json({
        success: false,
        error: "Failed to delete file",
      });
    }

    res.json({
      success: true,
      message: "File deleted successfully",
    });
  } catch (error) {
    console.error("Delete error:", error);
    res.status(500).json({
      success: false,
      error: "Failed to delete file",
    });
  }
});

export default router;

