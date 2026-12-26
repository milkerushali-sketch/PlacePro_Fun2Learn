import { Router } from "express";
import crypto from "node:crypto";
import { env } from "../config/env.js";
import {
  authenticateStudent,
  getStudentProfile,
  loginSchema,
  registerSchema,
  registerStudent,
  updateProfileSchema,
  updateStudentProfile,
} from "../services/authService.js";
import { updateSessionCsrfHash } from "../repositories/authRepository.js";
import { requireAuth, requireCsrf, destroySession } from "../middleware/auth.js";
import { createRateLimit } from "../middleware/rateLimit.js";
import { AppError } from "../utils/errors.js";
import { hashSecret, parseCookies, serializeCookie, serializeClearedCookie } from "../utils/cookies.js";

const router = Router();
const registrationLimit = createRateLimit({ windowMs: 15 * 60 * 1000, limit: 10 });
const loginLimit = createRateLimit({ windowMs: 15 * 60 * 1000, limit: 15 });

function getCookieAttributes(maxAge) {
  return {
    maxAge,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
  };
}

router.post("/register", registrationLimit, requireCsrf, async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        parsed.error.issues[0]?.message || "Please check your registration details.",
        400,
        "VALIDATION_ERROR",
        parsed.error.issues,
      );
    }
    const result = await registerStudent(parsed.data);
    await destroySession(req);
    const ttlSeconds = env.SESSION_TTL_HOURS * 60 * 60;
    res.setHeader("Set-Cookie", [
      serializeCookie(env.SESSION_COOKIE_NAME, result.sessionId, getCookieAttributes(ttlSeconds)),
      serializeCookie(env.CSRF_COOKIE_NAME, result.csrfToken, getCookieAttributes(ttlSeconds)),
    ]);
    res.status(201).json({
      success: true,
      data: {
        user: result.user,
        csrfToken: result.csrfToken,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.post("/login", loginLimit, requireCsrf, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError("Email or password is incorrect.", 400, "INVALID_CREDENTIALS");
    const result = await authenticateStudent(parsed.data);
    await destroySession(req);
    const ttlSeconds = env.SESSION_TTL_HOURS * 60 * 60;
    res.setHeader("Set-Cookie", [
      serializeCookie(env.SESSION_COOKIE_NAME, result.sessionId, getCookieAttributes(ttlSeconds)),
      serializeCookie(env.CSRF_COOKIE_NAME, result.csrfToken, getCookieAttributes(ttlSeconds)),
    ]);
    res.json({
      success: true,
      data: {
        user: result.user,
        csrfToken: result.csrfToken,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.post("/logout", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    await destroySession(req);
    const clearAttrs = { secure: env.COOKIE_SECURE, sameSite: env.COOKIE_SAME_SITE };
    res.setHeader("Set-Cookie", [
      serializeClearedCookie(env.SESSION_COOKIE_NAME, clearAttrs),
      serializeClearedCookie(env.CSRF_COOKIE_NAME, clearAttrs),
    ]);
    res.json({ success: true, data: { signedOut: true } });
  } catch (error) {
    next(error);
  }
});

router.get("/me", requireAuth, (req, res) => {
  res.json({
    success: true,
    data: {
      user: {
        id: req.user.id,
        email: req.user.email,
        role: req.user.role,
        profile: { id: req.user.profileId, fullName: req.user.fullName },
      },
    },
  });
});

router.get("/profile", requireAuth, async (req, res, next) => {
  try {
    const profile = await getStudentProfile(req.user.id);
    res.json({ success: true, data: { user: profile } });
  } catch (error) {
    next(error);
  }
});

router.patch("/profile", requireAuth, requireCsrf, async (req, res, next) => {
  try {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.issues[0]?.message || "Invalid profile details.", 400, "VALIDATION_ERROR");
    }
    const user = await updateStudentProfile(req.user.id, parsed.data);
    res.json({ success: true, data: { user } });
  } catch (error) {
    next(error);
  }
});

router.get("/csrf", async (req, res, next) => {
  try {
    const cookies = parseCookies(req.headers.cookie || "");
    const existing = cookies[env.CSRF_COOKIE_NAME] || null;

    if (req.user && req.session) {
      const ttlSeconds = env.SESSION_TTL_HOURS * 60 * 60;
      const matchesSession = existing && hashSecret(existing) === req.session.csrf_token_hash;
      const token = matchesSession ? existing : crypto.randomBytes(32).toString("base64url");

      if (!matchesSession) {
        await updateSessionCsrfHash(req.session.id, hashSecret(token));
      }

      res.setHeader("Set-Cookie", serializeCookie(env.CSRF_COOKIE_NAME, token, getCookieAttributes(ttlSeconds)));
      return res.json({ success: true, data: { csrfToken: token } });
    }

    const token = existing || crypto.randomBytes(32).toString("base64url");
    res.setHeader("Set-Cookie", serializeCookie(env.CSRF_COOKIE_NAME, token, getCookieAttributes(15 * 60)));
    return res.json({ success: true, data: { csrfToken: token } });
  } catch (error) {
    return next(error);
  }
});

export default router;
