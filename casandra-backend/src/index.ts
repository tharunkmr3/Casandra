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
import vendorRoutes from "./routes/vendors";
import uploadRoutes from "./routes/uploads";
import searchRoutes from "./routes/search";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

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

// Vendor routes
app.use("/api/vendors", vendorRoutes);

// Upload routes
app.use("/api/uploads", uploadRoutes);

// Search routes
app.use("/api/search", searchRoutes);

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});

export default app;

