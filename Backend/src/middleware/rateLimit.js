export function createRateLimit({ windowMs = 15 * 60 * 1000, limit = 10, keyGenerator = null } = {}) {
  const attempts = new Map();

  // Periodic cleanup to prevent unbounded memory growth
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of attempts.entries()) {
      if (entry.resetAt <= now) attempts.delete(key);
    }
  }, Math.max(60_000, windowMs));
  if (typeof cleanupTimer.unref === "function") cleanupTimer.unref();

  return (req, res, next) => {
    const now = Date.now();
    const key = keyGenerator
      ? keyGenerator(req)
      : `${req.ip}:${req.user?.id || req.body?.email || "anonymous"}`;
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
          message: "Too many requests. Please wait before trying again.",
          requestId: req.requestId,
        },
      });
    }

    current.count += 1;
    next();
  };
}
