import { Router } from "express";
import crypto from "node:crypto";
import { env } from "../config/env.js";
import { loginSchema, authenticateStudent } from "../services/authService.js";
import { requireAuth, requireCsrf, destroySession } from "../middleware/auth.js";
import { createRateLimit } from "../middleware/rateLimit.js";
import { AppError } from "../utils/errors.js";
import { hashSecret, serializeCookie, serializeClearedCookie } from "../utils/cookies.js";

const router = Router();
const registrationLimit = createRateLimit({ windowMs: 15 * 60 * 1000, limit: 5 });
const loginLimit = createRateLimit({ windowMs: 15 * 60 * 1000, limit: 10 });

router.post("/register", registrationLimit, requireCsrf, (req, res) => {
  return res.status(404).json({
    success: false,
    error: {
      code: "REGISTRATION_DISABLED",
      message: "This development mode uses the configured demo student account.",
      requestId: req.requestId,
    },
  });
});

router.post("/login", loginLimit, requireCsrf, async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) throw new AppError("Email or password is incorrect.", 400, "INVALID_CREDENTIALS");
    const result = await authenticateStudent(parsed.data);
    await destroySession(req);
    res.setHeader("Set-Cookie", [
      serializeCookie(env.SESSION_COOKIE_NAME, result.sessionId, {
        maxAge: env.SESSION_TTL_HOURS * 60 * 60,
        secure: env.NODE_ENV === "production",
        sameSite: "Lax",
      }),
      serializeCookie(env.CSRF_COOKIE_NAME, result.csrfToken, {
        maxAge: env.SESSION_TTL_HOURS * 60 * 60,
        secure: env.NODE_ENV === "production",
        sameSite: "Lax",
      }),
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
    res.setHeader("Set-Cookie", [
      serializeClearedCookie(env.SESSION_COOKIE_NAME, { secure: env.NODE_ENV === "production", sameSite: "Lax" }),
      serializeClearedCookie(env.CSRF_COOKIE_NAME, { secure: env.NODE_ENV === "production", sameSite: "Lax" }),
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

router.get("/csrf", (req, res) => {
  const cookies = req.headers.cookie ? Object.fromEntries(req.headers.cookie.split(";").map((item) => {
    const index = item.indexOf("=");
    return [item.slice(0, index).trim(), decodeURIComponent(item.slice(index + 1).trim())];
  })) : {};
  const existing = cookies[env.CSRF_COOKIE_NAME] || null;
  const token = existing || crypto.randomBytes(32).toString("base64url");
  res.setHeader("Set-Cookie", serializeCookie(env.CSRF_COOKIE_NAME, token, {
    maxAge: 15 * 60,
    secure: env.NODE_ENV === "production",
    sameSite: "Lax",
  }));
  res.json({ success: true, data: { csrfToken: token } });
});

export default router;
