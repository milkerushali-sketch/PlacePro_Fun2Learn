import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

/**
 * Safely parses and validates single or comma-separated FRONTEND_URL origins.
 * Rejects wildcards, paths, query strings, fragments, and non-HTTPS origins in production.
 */
export function parseAllowedOrigins(rawValue, nodeEnv = "development") {
  const trimmed = String(rawValue ?? "").trim();
  if (!trimmed) {
    if (nodeEnv === "production") {
      throw new Error("FRONTEND_URL must explicitly configure at least one HTTPS origin in production.");
    }
    return ["http://localhost:5173"];
  }

  const entries = trimmed.split(",").map((item) => item.trim()).filter(Boolean);
  if (entries.length === 0) {
    throw new Error("FRONTEND_URL must contain at least one valid origin URL.");
  }

  const normalized = [];
  const seen = new Set();

  for (const entry of entries) {
    if (entry.includes("*")) {
      throw new Error(`Invalid FRONTEND_URL origin (wildcards are not allowed): ${entry}`);
    }
    let parsedUrl;
    try {
      parsedUrl = new URL(entry);
    } catch {
      throw new Error(`Invalid FRONTEND_URL origin URL: ${entry}`);
    }

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      throw new Error(`Invalid FRONTEND_URL protocol (must be http or https): ${entry}`);
    }
    if (nodeEnv === "production" && parsedUrl.protocol !== "https:") {
      throw new Error(`Production FRONTEND_URL origins must use https: ${entry}`);
    }
    if (parsedUrl.pathname !== "/" || parsedUrl.search || parsedUrl.hash) {
      throw new Error(`FRONTEND_URL entries must be origin URLs without paths, queries, or hashes: ${entry}`);
    }

    if (!seen.has(parsedUrl.origin)) {
      seen.add(parsedUrl.origin);
      normalized.push(parsedUrl.origin);
    }
  }

  return normalized;
}

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  DATABASE_URL: z.string().min(1).optional(),
  FRONTEND_URL: z.string().optional(),
  SESSION_COOKIE_NAME: z.string().default("fun2learn_session"),
  CSRF_COOKIE_NAME: z.string().default("fun2learn_csrf"),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(168).default(12),
  COOKIE_SAME_SITE: z.enum(["Lax", "Strict", "None"]).optional(),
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

const allowedOrigins = parseAllowedOrigins(parsed.data.FRONTEND_URL, parsed.data.NODE_ENV);
const cookieSameSite = parsed.data.COOKIE_SAME_SITE
  || (parsed.data.NODE_ENV === "production" ? "None" : "Lax");
// Browsers require Secure whenever SameSite=None; always enforce Secure in production.
const cookieSecure = parsed.data.NODE_ENV === "production" || cookieSameSite === "None";

export const env = {
  ...parsed.data,
  COOKIE_SAME_SITE: cookieSameSite,
  COOKIE_SECURE: cookieSecure,
  AUTH_REQUIRED: parsed.data.AUTH_REQUIRED
    ? parsed.data.AUTH_REQUIRED === "true"
    : parsed.data.NODE_ENV === "production",
  allowedOrigins,
};

if (env.NODE_ENV === "production" && !env.AUTH_REQUIRED) {
  throw new Error("AUTH_REQUIRED must be true in production.");
}
