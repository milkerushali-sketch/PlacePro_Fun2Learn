import dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  DATABASE_URL: z.string().min(1).optional(),
  FRONTEND_URL: z.string().url().optional(),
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
  allowedOrigins,
};
