import { env } from "../config/env.js";
import { findSession, deleteSession } from "../repositories/authRepository.js";
import { hashSecret, parseCookies } from "../utils/cookies.js";
import { AppError } from "../utils/errors.js";

export async function loadSession(req, res, next) {
  try {
    const cookies = parseCookies(req.headers.cookie);
    const sessionId = cookies[env.SESSION_COOKIE_NAME];
    if (!sessionId) return next();

    const session = await findSession(hashSecret(sessionId));
    if (!session) return next();

    req.user = {
      id: session.user_id,
      email: session.email,
      role: session.role,
      profileId: session.profile_id,
      fullName: session.full_name,
    };
    req.session = session;
    req.sessionId = sessionId;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireAuth(req, res, next) {
  if (!req.user) throw new AppError("Please sign in to continue.", 401, "UNAUTHORIZED");
  next();
}

export function requireStudentAccess(req, res, next) {
  if (!env.AUTH_REQUIRED) return next();
  return requireRole("STUDENT")(req, res, next);
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) throw new AppError("Please sign in to continue.", 401, "UNAUTHORIZED");
    if (!roles.includes(req.user.role)) throw new AppError("You do not have permission.", 403, "FORBIDDEN");
    next();
  };
}

export function requireCsrf(req, res, next) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
  const headerToken = req.headers["x-csrf-token"];
  if (!headerToken) throw new AppError("Your session could not be verified. Refresh and try again.", 403, "CSRF_INVALID");

  if (!req.user || !req.session) {
    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies[env.CSRF_COOKIE_NAME];
    if (!cookieToken || headerToken !== cookieToken) {
      throw new AppError("Your session could not be verified. Refresh and try again.", 403, "CSRF_INVALID");
    }
    return next();
  }

  if (!headerToken || hashSecret(headerToken) !== req.session.csrf_token_hash) {
    throw new AppError("Your session could not be verified. Refresh and try again.", 403, "CSRF_INVALID");
  }
  next();
}

export async function destroySession(req) {
  if (!req.sessionId) return;
  await deleteSession(hashSecret(req.sessionId));
}
