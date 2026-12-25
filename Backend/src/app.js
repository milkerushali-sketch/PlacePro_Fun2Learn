import cors from "cors";
import express from "express";
import crypto from "node:crypto";
import { env } from "./config/env.js";
import healthRoutes from "./routes/healthRoutes.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { loadSession } from "./middleware/auth.js";
import authRoutes from "./routes/authRoutes.js";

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

app.use(notFoundHandler);
app.use(errorHandler);
