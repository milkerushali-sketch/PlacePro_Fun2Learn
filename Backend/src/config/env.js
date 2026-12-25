import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  DATABASE_URL: z.string().min(1).optional(),
  FRONTEND_URL: z.union([z.string().url(), z.literal("")]).optional().transform((value) => value || undefined),
  SESSION_COOKIE_NAME: z.string().default("fun2learn_session"),
  CSRF_COOKIE_NAME: z.string().default("fun2learn_csrf"),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(12),
  AUTH_PROVIDER: z.enum(["demo", "placepro"]).default("demo"),
  DEMO_STUDENT_EMAIL: z.string().email().optional(),
  DEMO_STUDENT_PASSWORD: z.string().min(1).optional(),
  DEMO_STUDENT_EXTERNAL_ID: z.string().min(1).optional(),
  DEMO_STUDENT_NAME: z.string().min(1).optional(),
  TRUST_PROXY: z.enum(["true", "false"]).default("false"),
  AUTH_REQUIRED: z.enum(["true", "false"]).optional(),
  PLACEPRO_AUTH_URL: z.union([z.string().url(), z.literal("")]).optional().transform((value) => value || undefined),
  PLACEPRO_AUTH_LOGIN_PATH: z.string().default("/api/auth/login"),
  PLACEPRO_AUTH_ME_PATH: z.string().default("/api/auth/me"),
  PLACEPRO_AUTH_LOGOUT_PATH: z.string().default("/api/auth/logout"),
  // Centralized Google Gemini AI configuration (backend-only — never exposed to frontend)
  GEMINI_API_KEY: z.string().trim().optional().transform((value) => value || undefined),
  GEMINI_MODEL: z.string().trim().optional().transform((value) => value || undefined),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().min(3000).max(60000).default(25000),
  GEMINI_MAX_RETRIES: z.coerce.number().int().min(0).max(3).default(2),
  AI_RATE_LIMIT_PER_MIN: z.coerce.number().int().min(1).max(120).default(20),
});

const parsed = environmentSchema.safeParse(process.env);

if (!parsed.success) {
  throw new Error(`Invalid environment configuration: ${parsed.error.issues.map((issue) => issue.path.join(".")).join(", ")}`);
}

const allowedOrigins = parsed.data.FRONTEND_URL
  ? parsed.data.FRONTEND_URL.split(",").map((origin) => origin.trim()).filter(Boolean)
  : ["http://localhost:5173"];

export const env = {
  ...parsed.data,
  AUTH_REQUIRED: parsed.data.AUTH_REQUIRED
    ? parsed.data.AUTH_REQUIRED === "true"
    : parsed.data.NODE_ENV === "production",
  allowedOrigins,
};

if (env.NODE_ENV === "production" && !env.AUTH_REQUIRED) {
  throw new Error("AUTH_REQUIRED must be true in production.");
}
