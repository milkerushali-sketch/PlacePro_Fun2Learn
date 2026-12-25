export function createRateLimit({ windowMs = 15 * 60 * 1000, limit = 10 } = {}) {
  const attempts = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const key = `${req.ip}:${req.body?.email || "anonymous"}`;
    const current = attempts.get(key);

    if (!current || current.resetAt <= now) {
      attempts.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (current.count >= limit) {
      return res.status(429).json({
        success: false,
        error: {
          code: "RATE_LIMITED",
          message: "Too many attempts. Please wait before trying again.",
          requestId: req.requestId,
        },
      });
    }

    current.count += 1;
    next();
  };
}
