import express, { Request, Response } from "express";
import cors from "cors";
import dotenv from "dotenv";
import authRoutes from "./routes/auth";
import paymentRoutes from "./routes/payments";
import emailRoutes from "./routes/emails";
import productRoutes from "./routes/products";
import studyRoutes from "./routes/studies";
import participantRoutes from "./routes/participants";
import participantColumnsRoutes from "./routes/participant-columns";
import uploadRoutes from "./routes/uploads";
import searchRoutes from "./routes/search";
import invitationRoutes from "./routes/invitation";
import userSettingsRoutes from "./routes/user-settings";
import rewardsRoutes from "./routes/rewards";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// CORS configuration - supports multiple origins for web app and Electron desktop app
const allowedOrigins = [
  process.env.FRONTEND_URL || "http://localhost:3000",
  "http://localhost:3000",
  // Electron app can use ports in this range
  ...Array.from({ length: 100 }, (_, i) => `http://localhost:${45000 + i}`),
].filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps or curl requests)
      if (!origin) return callback(null, true);

      if (allowedOrigins.includes(origin) || origin.startsWith("http://localhost:")) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "100mb" }));
app.use(express.urlencoded({ extended: true, limit: "100mb" }));

// Health check route
app.get("/health", (req: Request, res: Response) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// API routes
app.get("/api", (req: Request, res: Response) => {
  res.json({ message: "Welcome to Casandra API" });
});

// Auth routes
app.use("/api/auth", authRoutes);

// Payment routes
app.use("/api/payments", paymentRoutes);

// Email routes
app.use("/api/emails", emailRoutes);

// Product routes
app.use("/api/products", productRoutes);

// Study routes
app.use("/api/studies", studyRoutes);

// Participant routes
app.use("/api/participants", participantRoutes);

// Participant columns routes
app.use("/api/participant-columns", participantColumnsRoutes);

// Upload routes
app.use("/api/uploads", uploadRoutes);

// Search routes
app.use("/api/search", searchRoutes);

// Invitation routes
app.use("/api/invitation", invitationRoutes);

// User settings routes
app.use("/api/user-settings", userSettingsRoutes);

// Rewards routes
app.use("/api/rewards", rewardsRoutes);

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

export default app;

