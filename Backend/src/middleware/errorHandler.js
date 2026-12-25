import crypto from "node:crypto";

export function notFoundHandler(req, res) {
  const requestId = req.requestId || crypto.randomUUID();
  res.status(404).json({
    success: false,
    error: {
      code: "NOT_FOUND",
      message: "API route not found",
      requestId,
    },
  });
}

export function errorHandler(error, req, res, next) {
  const statusCode = error.statusCode || error.status || (error.type === "entity.parse.failed" ? 400 : 500);
  const code = error.code
    || (error.type === "entity.parse.failed"
      ? "INVALID_JSON"
      : "INTERNAL_ERROR");
  const message = statusCode === 400
    ? "The request contains invalid JSON or values."
    : statusCode === 403
      ? "The request origin is not allowed."
      : statusCode === 500
        ? "An unexpected server error occurred"
        : error.message;
  const requestId = req.requestId || crypto.randomUUID();

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      requestId,
      ...(error.details ? { details: error.details } : {}),
    },
  });
}
