import argon2 from "argon2";
import crypto from "node:crypto";
import { z } from "zod";
import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";
import {
  createStudent,
  createSession,
  findLoginUser,
  findUserProfileById,
  updateLastLogin,
  updateStudentProfileName,
  upsertExternalStudent,
  deleteUserSessions,
} from "../repositories/authRepository.js";
import { hashSecret } from "../utils/cookies.js";
import { DemoAuthProvider } from "../auth/providers/demoAuthProvider.js";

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

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, "Full name must be at least 2 characters.").max(120),
}).strict();

async function issueSessionForUser(user) {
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

/**
 * Independent Fun2Learn student registration using Argon2id password hashing.
 */
export async function registerStudent(input) {
  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
  const created = await createStudent({
    email: input.email,
    fullName: input.fullName,
    passwordHash,
  });
  return issueSessionForUser({
    id: created.user.id,
    email: created.user.email,
    role: created.user.role,
    profile: {
      id: created.profile.id,
      fullName: created.profile.full_name,
    },
  });
}

/**
 * Independent Fun2Learn authentication.
 * Checks local PostgreSQL Argon2id credentials first.
 * Falls back to env-configured demo account only when AUTH_PROVIDER=demo and no local password user exists.
 */
export async function authenticateStudent(input) {
  const localUser = await findLoginUser(input.email);

  if (localUser && localUser.password_hash) {
    if (localUser.status !== "ACTIVE") {
      throw new AppError("This account is not active.", 403, "ACCOUNT_SUSPENDED");
    }
    const passwordValid = await argon2.verify(localUser.password_hash, input.password);
    if (!passwordValid) {
      throw new AppError("Email or password is incorrect.", 401, "INVALID_CREDENTIALS");
    }
    return issueSessionForUser({
      id: localUser.id,
      email: localUser.email,
      role: localUser.role,
      profile: {
        id: localUser.profile_id,
        fullName: localUser.full_name,
      },
    });
  }

  if (env.AUTH_PROVIDER === "demo" && env.DEMO_STUDENT_EMAIL && env.DEMO_STUDENT_PASSWORD && env.DEMO_STUDENT_EXTERNAL_ID) {
    const identity = await new DemoAuthProvider().authenticate(input);
    const demoUser = await upsertExternalStudent(identity);
    return issueSessionForUser(demoUser);
  }

  throw new AppError("Email or password is incorrect.", 401, "INVALID_CREDENTIALS");
}

export async function getStudentProfile(userId) {
  const row = await findUserProfileById(userId);
  if (!row) throw new AppError("Account not found.", 404, "NOT_FOUND");
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    status: row.status,
    createdAt: row.created_at,
    lastLoginAt: row.last_login_at,
    profile: {
      id: row.profile_id,
      fullName: row.full_name,
      updatedAt: row.profile_updated_at,
    },
  };
}

export async function updateStudentProfile(userId, input) {
  const updated = await updateStudentProfileName(userId, input.fullName);
  if (!updated) throw new AppError("Profile not found.", 404, "NOT_FOUND");
  return getStudentProfile(userId);
}
