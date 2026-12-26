const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";

export class ApiError extends Error {
  constructor(message, status, code, details = null, requestId = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

const SAFE_BACKEND_ERROR_CODES = new Set([
  "EMAIL_EXISTS",
  "INVALID_CREDENTIALS",
  "ACCOUNT_SUSPENDED",
  "VALIDATION_ERROR",
  "AI_CAPACITY_UNAVAILABLE",
  "AI_SERVICE_UNAVAILABLE",
  "AI_RATE_LIMITED",
  "AI_TIMEOUT",
  "ATTEMPT_EXPIRED",
  "ATTEMPT_LOCKED",
  "ATTEMPT_ALREADY_SUBMITTED",
  "LESSON_COMPLETION_REQUIREMENTS_NOT_MET",
  "NO_ANSWERS_SUBMITTED",
  "RATE_LIMITED",
]);

export function getApiErrorMessage(error) {
  if (error instanceof ApiError) {
    if (error.code && SAFE_BACKEND_ERROR_CODES.has(error.code) && error.message) {
      return error.message;
    }
    const messages = {
      400: "Please check the information and try again.",
      401: "Please sign in to continue.",
      403: "You do not have permission to view this.",
      404: "We could not find the requested information.",
      429: "Too many requests. Please wait and try again.",
      500: "The service is temporarily unavailable.",
      503: "The service is temporarily unavailable.",
    };
    return messages[error.status] || error.message || "The request could not be completed.";
  }

  if (error instanceof TypeError) {
    return "You appear to be offline or the server cannot be reached.";
  }

  if (error.name === "AbortError") {
    return "The request took too long. Please try again.";
  }

  return "Something went wrong. Please try again.";
}

export async function apiRequest(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeout ?? 10000);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      credentials: "include",
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
      ...options,
      signal: controller.signal,
    });

    const body = await response.json().catch(() => null);
    if (!body || typeof body !== "object") {
      throw new ApiError("The server returned an unexpected response.", response.status, "INVALID_RESPONSE");
    }

    if (!response.ok) {
      throw new ApiError(
        body?.error?.message || "The request could not be completed.",
        response.status,
        body?.error?.code || "REQUEST_FAILED",
        body?.error?.details || null,
        body?.error?.requestId || null,
      );
    }

    return body;
  } finally {
    clearTimeout(timeout);
  }
}
