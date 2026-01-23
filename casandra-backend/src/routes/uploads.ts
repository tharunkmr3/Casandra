import express from "express";
import { requireAuth, AuthenticatedRequest } from "../middleware/auth";
import { supabaseAdmin } from "../lib/supabase";
import multer from "multer";
import { v4 as uuidv4 } from "uuid";

const router = express.Router();

// Single unified bucket for all uploads
const UPLOADS_BUCKET = "uploads";

// Folder prefixes within the bucket
const FOLDERS = {
  avatars: "avatars",
  productLogos: "product-logos",
  emailLogos: "email-logos",
  studyMedia: "study-media",
  recordings: "recordings",
} as const;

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
  "video/quicktime",
  "video/x-msvideo",
  "video/x-matroska",
  "video/ogg",
  "video/x-m4v",
  "video/mpeg",
  "video/3gpp",
];

// Configure multer for memory storage (general uploads)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB max
  },
  fileFilter: (_req, file, cb) => {
    const isImage = SUPPORTED_IMAGE_TYPES.includes(file.mimetype);
    const isVideo = SUPPORTED_VIDEO_TYPES.includes(file.mimetype);
    const isGenericImage = file.mimetype.startsWith("image/");
    const isGenericVideo = file.mimetype.startsWith("video/");

    if (isImage || isVideo || isGenericImage || isGenericVideo) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}`));
    }
  },
});

// Configure multer for screen recordings (larger files)
const screenRecordingUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 500 * 1024 * 1024, // 500MB max
  },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === "video/webm" || file.mimetype === "video/mp4") {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}. Only webm and mp4 allowed.`));
    }
  },
});

// Helper to get file extension from mimetype
const getExtFromMime = (mimetype: string, originalName?: string): string => {
  const mimeToExt: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/gif": "gif",
    "image/webp": "webp",
    "image/svg+xml": "svg",
    "video/webm": "webm",
    "video/mp4": "mp4",
  };
  return mimeToExt[mimetype] || originalName?.split(".").pop()?.toLowerCase() || "bin";
};

// Helper to upload file to storage
const uploadToStorage = async (
  filePath: string,
  buffer: Buffer,
  contentType: string
): Promise<{ url: string; fileName: string } | { error: string }> => {
  const { error } = await supabaseAdmin.storage
    .from(UPLOADS_BUCKET)
    .upload(filePath, buffer, {
      contentType,
      upsert: true,
    });

  if (error) {
    console.error("Storage upload error:", error);
    return { error: error.message };
  }

  const { data: urlData } = supabaseAdmin.storage
    .from(UPLOADS_BUCKET)
    .getPublicUrl(filePath);

  return { url: urlData.publicUrl, fileName: filePath };
};

// Helper to delete file from storage
const deleteFromStorage = async (filePath: string): Promise<{ success: boolean; error?: string }> => {
  const { error } = await supabaseAdmin.storage
    .from(UPLOADS_BUCKET)
    .remove([filePath]);

  if (error) {
    return { success: false, error: error.message };
  }
  return { success: true };
};

// ============ AVATAR UPLOADS ============

router.post(
  "/avatar",
  requireAuth,
  (req, res, next) => {
    upload.single("file")(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({ success: false, error: "File too large. Maximum size is 5MB." });
        }
        return res.status(400).json({ success: false, error: `Upload error: ${err.message}` });
      } else if (err) {
        return res.status(400).json({ success: false, error: err.message });
      }
      next();
    });
  },
  async (req: AuthenticatedRequest, res) => {
    try {
      const file = req.file;
      const userId = req.user?.id;

      if (!file) {
        return res.status(400).json({ success: false, error: "No file provided" });
      }
      if (!userId) {
        return res.status(401).json({ success: false, error: "User not authenticated" });
      }
      if (!file.mimetype.startsWith("image/")) {
        return res.status(400).json({ success: false, error: "Only image files are allowed" });
      }
      if (file.size > 5 * 1024 * 1024) {
        return res.status(400).json({ success: false, error: "File too large. Maximum size is 5MB." });
      }

      const fileExt = getExtFromMime(file.mimetype, file.originalname);
      const fileName = `${userId}-${Date.now()}.${fileExt}`;
      const filePath = `${FOLDERS.avatars}/${fileName}`;

      const result = await uploadToStorage(filePath, file.buffer, file.mimetype);
      if ("error" in result) {
        return res.status(500).json({ success: false, error: result.error });
      }

      res.json({
        success: true,
        data: {
          url: result.url,
          fileName: result.fileName,
          fileType: file.mimetype,
          fileSize: file.size,
        },
      });
    } catch (error) {
      console.error("Avatar upload error:", error);
      res.status(500).json({ success: false, error: "Failed to upload file" });
    }
  }
);

router.delete("/avatar/:fileName", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { fileName } = req.params;
    const filePath = `${FOLDERS.avatars}/${fileName}`;
    const result = await deleteFromStorage(filePath);

    if (!result.success) {
      return res.status(500).json({ success: false, error: result.error });
    }
    res.json({ success: true, message: "File deleted successfully" });
  } catch (error) {
    console.error("Delete error:", error);
    res.status(500).json({ success: false, error: "Failed to delete file" });
  }
});

// ============ PRODUCT LOGO UPLOADS ============

router.post(
  "/product-logo",
  requireAuth,
  (req, res, next) => {
    upload.single("file")(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({ success: false, error: "File too large. Maximum size is 5MB." });
        }
        return res.status(400).json({ success: false, error: `Upload error: ${err.message}` });
      } else if (err) {
        return res.status(400).json({ success: false, error: err.message });
      }
      next();
    });
  },
  async (req: AuthenticatedRequest, res) => {
    try {
      const file = req.file;
      const userId = req.user?.id;
      const { productId } = req.body;

      if (!file) {
        return res.status(400).json({ success: false, error: "No file provided" });
      }
      if (!userId) {
        return res.status(401).json({ success: false, error: "User not authenticated" });
      }
      if (!file.mimetype.startsWith("image/")) {
        return res.status(400).json({ success: false, error: "Only image files are allowed" });
      }

      const fileExt = getExtFromMime(file.mimetype, file.originalname);
      const fileName = productId
        ? `${productId}-${Date.now()}.${fileExt}`
        : `${userId}-${Date.now()}.${fileExt}`;
      const filePath = `${FOLDERS.productLogos}/${fileName}`;

      const result = await uploadToStorage(filePath, file.buffer, file.mimetype);
      if ("error" in result) {
        return res.status(500).json({ success: false, error: result.error });
      }

      res.json({
        success: true,
        data: {
          url: result.url,
          fileName: result.fileName,
          fileType: file.mimetype,
          fileSize: file.size,
        },
      });
    } catch (error) {
      console.error("Product logo upload error:", error);
      res.status(500).json({ success: false, error: "Failed to upload file" });
    }
  }
);

router.delete("/product-logo/:fileName", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { fileName } = req.params;
    const filePath = `${FOLDERS.productLogos}/${fileName}`;
    const result = await deleteFromStorage(filePath);

    if (!result.success) {
      return res.status(500).json({ success: false, error: result.error });
    }
    res.json({ success: true, message: "File deleted successfully" });
  } catch (error) {
    console.error("Delete error:", error);
    res.status(500).json({ success: false, error: "Failed to delete file" });
  }
});

// ============ EMAIL LOGO UPLOADS ============

router.post(
  "/email-logo",
  requireAuth,
  (req, res, next) => {
    upload.single("file")(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({ success: false, error: "File too large. Maximum size is 5MB." });
        }
        return res.status(400).json({ success: false, error: `Upload error: ${err.message}` });
      } else if (err) {
        return res.status(400).json({ success: false, error: err.message });
      }
      next();
    });
  },
  async (req: AuthenticatedRequest, res) => {
    try {
      const file = req.file;
      const userId = req.user?.id;

      if (!file) {
        return res.status(400).json({ success: false, error: "No file provided" });
      }
      if (!userId) {
        return res.status(401).json({ success: false, error: "User not authenticated" });
      }
      if (!file.mimetype.startsWith("image/")) {
        return res.status(400).json({ success: false, error: "Only image files are allowed" });
      }

      const fileExt = getExtFromMime(file.mimetype, file.originalname);
      const fileName = `${userId}-${Date.now()}.${fileExt}`;
      const filePath = `${FOLDERS.emailLogos}/${fileName}`;

      const result = await uploadToStorage(filePath, file.buffer, file.mimetype);
      if ("error" in result) {
        return res.status(500).json({ success: false, error: result.error });
      }

      res.json({
        success: true,
        data: {
          url: result.url,
          fileName: result.fileName,
          fileType: file.mimetype,
          fileSize: file.size,
        },
      });
    } catch (error) {
      console.error("Email logo upload error:", error);
      res.status(500).json({ success: false, error: "Failed to upload file" });
    }
  }
);

router.delete("/email-logo/:fileName", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { fileName } = req.params;
    const filePath = `${FOLDERS.emailLogos}/${fileName}`;
    const result = await deleteFromStorage(filePath);

    if (!result.success) {
      return res.status(500).json({ success: false, error: result.error });
    }
    res.json({ success: true, message: "File deleted successfully" });
  } catch (error) {
    console.error("Delete error:", error);
    res.status(500).json({ success: false, error: "Failed to delete file" });
  }
});

// ============ STUDY MEDIA UPLOADS ============

router.post(
  "/study-media",
  requireAuth,
  (req, res, next) => {
    upload.single("file")(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({ success: false, error: "File too large. Maximum size is 100MB." });
        }
        return res.status(400).json({ success: false, error: `Upload error: ${err.message}` });
      } else if (err) {
        return res.status(400).json({ success: false, error: err.message });
      }
      next();
    });
  },
  async (req: AuthenticatedRequest, res) => {
    try {
      const file = req.file;
      const userId = req.user?.id;
      const { studyId, nodeId } = req.body;

      if (!file) {
        return res.status(400).json({ success: false, error: "No file provided" });
      }
      if (!userId) {
        return res.status(401).json({ success: false, error: "User not authenticated" });
      }
      if (!studyId) {
        return res.status(400).json({ success: false, error: "Study ID is required" });
      }

      const fileExt = getExtFromMime(file.mimetype, file.originalname);
      const fileName = nodeId
        ? `${nodeId}-${Date.now()}.${fileExt}`
        : `${uuidv4()}-${Date.now()}.${fileExt}`;
      const filePath = `${FOLDERS.studyMedia}/${studyId}/${fileName}`;

      const result = await uploadToStorage(filePath, file.buffer, file.mimetype);
      if ("error" in result) {
        return res.status(500).json({ success: false, error: result.error });
      }

      const isVideo = file.mimetype.startsWith("video/");

      res.json({
        success: true,
        data: {
          url: result.url,
          thumbnailUrl: isVideo ? result.url : result.url,
          fileName: result.fileName,
          fileType: file.mimetype,
          fileSize: file.size,
        },
      });
    } catch (error) {
      console.error("Study media upload error:", error);
      res.status(500).json({ success: false, error: "Failed to upload file" });
    }
  }
);

router.delete("/study-media/:studyId/:fileName", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { studyId, fileName } = req.params;
    const filePath = `${FOLDERS.studyMedia}/${studyId}/${fileName}`;
    const result = await deleteFromStorage(filePath);

    if (!result.success) {
      return res.status(500).json({ success: false, error: result.error });
    }
    res.json({ success: true, message: "File deleted successfully" });
  } catch (error) {
    console.error("Delete error:", error);
    res.status(500).json({ success: false, error: "Failed to delete file" });
  }
});

// ============ SCREEN RECORDING UPLOADS ============

router.post(
  "/screen-recording",
  (req, res, next) => {
    screenRecordingUpload.single("file")(req, res, (err) => {
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({ success: false, error: "File too large. Maximum size is 500MB." });
        }
        return res.status(400).json({ success: false, error: `Upload error: ${err.message}` });
      } else if (err) {
        return res.status(400).json({ success: false, error: err.message });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      const file = req.file;
      const { studyId } = req.body;

      if (!file) {
        return res.status(400).json({ success: false, error: "No file provided" });
      }
      if (!studyId) {
        return res.status(400).json({ success: false, error: "Study ID is required" });
      }

      const fileExt = file.mimetype === "video/webm" ? "webm" : "mp4";
      const filePath = `${FOLDERS.recordings}/${studyId}/${uuidv4()}-${Date.now()}.${fileExt}`;

      const result = await uploadToStorage(filePath, file.buffer, file.mimetype);
      if ("error" in result) {
        return res.status(500).json({ success: false, error: result.error });
      }

      res.json({
        success: true,
        data: {
          url: result.url,
          fileName: result.fileName,
          fileType: file.mimetype,
          fileSize: file.size,
        },
      });
    } catch (error) {
      console.error("Screen recording upload error:", error);
      res.status(500).json({ success: false, error: "Failed to upload screen recording" });
    }
  }
);

// ============ SESSION RECORDING UPLOADS ============

router.post(
  "/session-recording",
  async (req, res) => {
    try {
      const { studyId, events } = req.body;

      if (!studyId) {
        return res.status(400).json({ success: false, error: "Study ID is required" });
      }
      if (!events || !Array.isArray(events) || events.length === 0) {
        return res.status(400).json({ success: false, error: "No recording events provided" });
      }

      const filePath = `${FOLDERS.recordings}/${studyId}/${uuidv4()}-${Date.now()}.json`;
      const jsonString = JSON.stringify(events);
      const buffer = Buffer.from(jsonString, "utf-8");

      const result = await uploadToStorage(filePath, buffer, "application/json");
      if ("error" in result) {
        return res.status(500).json({ success: false, error: result.error });
      }

      res.json({
        success: true,
        data: {
          url: result.url,
          fileName: result.fileName,
          eventsCount: events.length,
        },
      });
    } catch (error) {
      console.error("Session recording upload error:", error);
      res.status(500).json({ success: false, error: "Failed to upload session recording" });
    }
  }
);

// ============ DELETE RECORDING ============

router.delete("/recording/:studyId/:fileName", async (req, res) => {
  try {
    const { studyId, fileName } = req.params;
    const filePath = `${FOLDERS.recordings}/${studyId}/${fileName}`;
    const result = await deleteFromStorage(filePath);

    if (!result.success) {
      return res.status(500).json({ success: false, error: result.error });
    }
    res.json({ success: true, message: "Recording deleted successfully" });
  } catch (error) {
    console.error("Delete error:", error);
    res.status(500).json({ success: false, error: "Failed to delete file" });
  }
});

// ============ MIGRATION ENDPOINT ============
// Endpoint to migrate existing files from old buckets to unified bucket

router.post("/migrate-storage", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const results = {
      avatars: { success: 0, failed: 0, errors: [] as string[] },
      productLogos: { success: 0, failed: 0, errors: [] as string[] },
      emailLogos: { success: 0, failed: 0, errors: [] as string[] },
      studyMedia: { success: 0, failed: 0, errors: [] as string[] },
    };

    // Helper to migrate files from one bucket to a folder in uploads
    const migrateFiles = async (
      oldBucket: string,
      folder: string,
      resultKey: keyof typeof results
    ) => {
      // List all files in the old bucket
      const { data: files, error: listError } = await supabaseAdmin.storage
        .from(oldBucket)
        .list("", { limit: 1000 });

      if (listError) {
        results[resultKey].errors.push(`Failed to list ${oldBucket}: ${listError.message}`);
        return;
      }

      if (!files || files.length === 0) {
        return;
      }

      for (const file of files) {
        // Skip folders
        if (!file.name || file.id === null) continue;

        try {
          // Download the file
          const { data: fileData, error: downloadError } = await supabaseAdmin.storage
            .from(oldBucket)
            .download(file.name);

          if (downloadError || !fileData) {
            results[resultKey].errors.push(`Failed to download ${file.name}: ${downloadError?.message}`);
            results[resultKey].failed++;
            continue;
          }

          // Convert to buffer
          const buffer = Buffer.from(await fileData.arrayBuffer());

          // Upload to new location
          const newPath = `${folder}/${file.name}`;
          const { error: uploadError } = await supabaseAdmin.storage
            .from(UPLOADS_BUCKET)
            .upload(newPath, buffer, {
              contentType: file.metadata?.mimetype || "application/octet-stream",
              upsert: true,
            });

          if (uploadError) {
            results[resultKey].errors.push(`Failed to upload ${file.name}: ${uploadError.message}`);
            results[resultKey].failed++;
            continue;
          }

          results[resultKey].success++;
        } catch (err) {
          results[resultKey].errors.push(`Error migrating ${file.name}: ${err}`);
          results[resultKey].failed++;
        }
      }
    };

    // Helper to migrate study-media with nested structure
    const migrateStudyMedia = async () => {
      // List all folders (study IDs) in study-media
      const { data: folders, error: listError } = await supabaseAdmin.storage
        .from("study-media")
        .list("", { limit: 1000 });

      if (listError) {
        results.studyMedia.errors.push(`Failed to list study-media: ${listError.message}`);
        return;
      }

      if (!folders || folders.length === 0) {
        return;
      }

      for (const folder of folders) {
        // This could be a folder (study ID) or a file
        if (folder.id === null) {
          // It's a folder, list its contents
          const { data: files, error: filesError } = await supabaseAdmin.storage
            .from("study-media")
            .list(folder.name, { limit: 1000 });

          if (filesError) {
            results.studyMedia.errors.push(`Failed to list study-media/${folder.name}: ${filesError.message}`);
            continue;
          }

          if (files) {
            for (const file of files) {
              if (!file.name || file.id === null) continue;

              try {
                const oldPath = `${folder.name}/${file.name}`;
                const { data: fileData, error: downloadError } = await supabaseAdmin.storage
                  .from("study-media")
                  .download(oldPath);

                if (downloadError || !fileData) {
                  results.studyMedia.errors.push(`Failed to download ${oldPath}: ${downloadError?.message}`);
                  results.studyMedia.failed++;
                  continue;
                }

                const buffer = Buffer.from(await fileData.arrayBuffer());
                const newPath = `${FOLDERS.studyMedia}/${folder.name}/${file.name}`;

                const { error: uploadError } = await supabaseAdmin.storage
                  .from(UPLOADS_BUCKET)
                  .upload(newPath, buffer, {
                    contentType: file.metadata?.mimetype || "application/octet-stream",
                    upsert: true,
                  });

                if (uploadError) {
                  results.studyMedia.errors.push(`Failed to upload ${newPath}: ${uploadError.message}`);
                  results.studyMedia.failed++;
                  continue;
                }

                results.studyMedia.success++;
              } catch (err) {
                results.studyMedia.errors.push(`Error migrating ${folder.name}/${file.name}: ${err}`);
                results.studyMedia.failed++;
              }
            }
          }
        } else {
          // It's a file at root level
          try {
            const { data: fileData, error: downloadError } = await supabaseAdmin.storage
              .from("study-media")
              .download(folder.name);

            if (downloadError || !fileData) {
              results.studyMedia.errors.push(`Failed to download ${folder.name}: ${downloadError?.message}`);
              results.studyMedia.failed++;
              continue;
            }

            const buffer = Buffer.from(await fileData.arrayBuffer());
            const newPath = `${FOLDERS.studyMedia}/${folder.name}`;

            const { error: uploadError } = await supabaseAdmin.storage
              .from(UPLOADS_BUCKET)
              .upload(newPath, buffer, {
                contentType: folder.metadata?.mimetype || "application/octet-stream",
                upsert: true,
              });

            if (uploadError) {
              results.studyMedia.errors.push(`Failed to upload ${newPath}: ${uploadError.message}`);
              results.studyMedia.failed++;
              continue;
            }

            results.studyMedia.success++;
          } catch (err) {
            results.studyMedia.errors.push(`Error migrating ${folder.name}: ${err}`);
            results.studyMedia.failed++;
          }
        }
      }
    };

    // Run migrations
    await migrateFiles("avatars", FOLDERS.avatars, "avatars");
    await migrateFiles("product-logos", FOLDERS.productLogos, "productLogos");
    await migrateFiles("email-logos", FOLDERS.emailLogos, "emailLogos");
    await migrateStudyMedia();

    res.json({
      success: true,
      message: "Migration completed",
      results,
    });
  } catch (error) {
    console.error("Migration error:", error);
    res.status(500).json({ success: false, error: "Migration failed" });
  }
});

// ============ UPDATE DATABASE URLS ENDPOINT ============

router.post("/update-database-urls", requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const projectId = "jezpuguxudlnwdkkewnl";
    const baseUrl = `https://${projectId}.supabase.co/storage/v1/object/public`;

    const results = {
      products: { updated: 0, errors: [] as string[] },
      userSettings: { updated: 0, errors: [] as string[] },
      studies: { updated: 0, errors: [] as string[] },
    };

    // Update products.logo_url
    const { data: products, error: productsError } = await supabaseAdmin
      .from("products")
      .select("id, logo_url")
      .not("logo_url", "is", null);

    if (productsError) {
      results.products.errors.push(productsError.message);
    } else if (products) {
      for (const product of products) {
        if (product.logo_url && product.logo_url.includes("/product-logos/")) {
          const fileName = product.logo_url.split("/product-logos/").pop();
          const newUrl = `${baseUrl}/uploads/product-logos/${fileName}`;

          const { error } = await supabaseAdmin
            .from("products")
            .update({ logo_url: newUrl })
            .eq("id", product.id);

          if (error) {
            results.products.errors.push(`Product ${product.id}: ${error.message}`);
          } else {
            results.products.updated++;
          }
        }
      }
    }

    // Update user_settings.email_logo_url
    const { data: userSettings, error: settingsError } = await supabaseAdmin
      .from("user_settings")
      .select("id, email_logo_url")
      .not("email_logo_url", "is", null);

    if (settingsError) {
      results.userSettings.errors.push(settingsError.message);
    } else if (userSettings) {
      for (const setting of userSettings) {
        if (setting.email_logo_url && setting.email_logo_url.includes("/email-logos/")) {
          const fileName = setting.email_logo_url.split("/email-logos/").pop();
          const newUrl = `${baseUrl}/uploads/email-logos/${fileName}`;

          const { error } = await supabaseAdmin
            .from("user_settings")
            .update({ email_logo_url: newUrl })
            .eq("id", setting.id);

          if (error) {
            results.userSettings.errors.push(`Setting ${setting.id}: ${error.message}`);
          } else {
            results.userSettings.updated++;
          }
        }
      }
    }

    // Update studies.task_flow JSON
    const { data: studies, error: studiesError } = await supabaseAdmin
      .from("studies")
      .select("id, task_flow")
      .not("task_flow", "is", null);

    if (studiesError) {
      results.studies.errors.push(studiesError.message);
    } else if (studies) {
      for (const study of studies) {
        if (study.task_flow) {
          let taskFlowStr = JSON.stringify(study.task_flow);
          let hasChanges = false;

          // Replace study-media bucket references
          if (taskFlowStr.includes("/study-media/")) {
            taskFlowStr = taskFlowStr.replace(
              /\/storage\/v1\/object\/public\/study-media\//g,
              "/storage/v1/object/public/uploads/study-media/"
            );
            hasChanges = true;
          }

          if (hasChanges) {
            const { error } = await supabaseAdmin
              .from("studies")
              .update({ task_flow: JSON.parse(taskFlowStr) })
              .eq("id", study.id);

            if (error) {
              results.studies.errors.push(`Study ${study.id}: ${error.message}`);
            } else {
              results.studies.updated++;
            }
          }
        }
      }
    }

    res.json({
      success: true,
      message: "Database URLs updated",
      results,
    });
  } catch (error) {
    console.error("Update database URLs error:", error);
    res.status(500).json({ success: false, error: "Failed to update database URLs" });
  }
});

export default router;
