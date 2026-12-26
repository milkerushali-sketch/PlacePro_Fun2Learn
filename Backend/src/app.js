import cors from "cors";
import express from "express";
import crypto from "node:crypto";
import { env } from "./config/env.js";
import healthRoutes from "./routes/healthRoutes.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { loadSession } from "./middleware/auth.js";
import authRoutes from "./routes/authRoutes.js";
import roadmapRoutes from "./routes/roadmapRoutes.js";
import adminRoadmapRoutes from "./routes/adminRoadmapRoutes.js";
import practiceRoutes from "./routes/practiceRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import assessmentRoutes from "./routes/assessmentRoutes.js";
import adminQuestionRoutes from "./routes/adminQuestionRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import codingRoutes from "./routes/codingRoutes.js";
import interviewRoutes from "./routes/interviewRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import companyRoutes from "./routes/companyRoutes.js";
import achievementRoutes from "./routes/achievementRoutes.js";

export const app = express();

app.disable("x-powered-by");
if (env.TRUST_PROXY === "true") app.set("trust proxy", 1);
app.use((req, res, next) => {
  req.requestId = req.headers["x-request-id"] || crypto.randomUUID();
  res.setHeader("X-Request-ID", req.requestId);
  next();
});
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || env.allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        const error = new Error("Origin is not allowed");
        error.statusCode = 403;
        error.code = "CORS_ORIGIN_DENIED";
        callback(error);
      }
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(requestLogger);
app.use(loadSession);

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/roadmap", roadmapRoutes);
app.use("/api/admin/roadmap", adminRoadmapRoutes);
app.use("/api/practice", practiceRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/assessments", assessmentRoutes);
app.use("/api/admin/questions", adminQuestionRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/coding", codingRoutes);
app.use("/api/interviews", interviewRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/companies", companyRoutes);
app.use("/api/achievements", achievementRoutes);

app.use(notFoundHandler);
app.use(errorHandler);
