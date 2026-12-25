import crypto from "node:crypto";

export function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();
  req.requestId = req.requestId || crypto.randomUUID();
  res.setHeader("X-Request-ID", req.requestId);
  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    if (process.env.NODE_ENV !== "test") {
      console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs.toFixed(1)}ms`);
    }
  });
  next();
}
