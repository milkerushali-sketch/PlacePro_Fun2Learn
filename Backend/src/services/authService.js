import argon2 from "argon2";
import crypto from "node:crypto";
import { z } from "zod";
import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";
import {
  createStudent,
  createSession,
  updateLastLogin,
  upsertExternalStudent,
  deleteUserSessions,
} from "../repositories/authRepository.js";
import { hashSecret } from "../utils/cookies.js";
import { createAuthProvider } from "../auth/providerFactory.js";

const passwordSchema = z.string()
  .min(12, "Password must be at least 12 characters.")
  .regex(/[a-z]/, "Password must include a lowercase letter.")
  .regex(/[A-Z]/, "Password must include an uppercase letter.")
  .regex(/[0-9]/, "Password must include a number.")
  .regex(/[^A-Za-z0-9]/, "Password must include a symbol.");

export const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((value) => value.password === value.confirmPassword, {
  message: "Passwords do not match.",
  path: ["confirmPassword"],
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1),
});

export async function registerStudent(input) {
  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
  return createStudent({
    email: input.email,
    fullName: input.fullName,
    passwordHash,
  });
}

export async function authenticateStudent(input) {
  const identity = await createAuthProvider().authenticate(input);
  const user = await upsertExternalStudent(identity);
  await updateLastLogin(user.id);
  await deleteUserSessions(user.id);

  const sessionId = crypto.randomBytes(32).toString("base64url");
  const csrfToken = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);

  await createSession({
    sessionIdHash: hashSecret(sessionId),
    csrfTokenHash: hashSecret(csrfToken),
    userId: user.id,
    expiresAt,
  });

  return {
    sessionId,
    csrfToken,
    expiresAt,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      profile: {
        id: user.profile.id,
        fullName: user.profile.fullName,
      },
    },
  };
}
