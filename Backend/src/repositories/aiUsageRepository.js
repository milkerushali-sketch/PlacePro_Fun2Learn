import { pool } from "../database/client.js";

/**
 * Persists operational AI usage metadata ONLY.
 * Never stores prompts, student answers, API keys, or sensitive personal data.
 */
export async function logAiUsage({
  feature,
  model,
  studentProfileId = null,
  status,
  promptTokens = null,
  outputTokens = null,
  totalTokens = null,
  durationMs = 0,
  errorCode = null,
  requestId = null,
}) {
  if (!pool) return;
  if (process.env.NODE_ENV === "test" || String(feature || "").startsWith("test_")) return;
  try {
    await pool.query(
      `INSERT INTO ai_usage_logs
         (feature, model, student_profile_id, status, prompt_tokens, output_tokens, total_tokens, duration_ms, error_code, request_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        String(feature || "unknown").slice(0, 64),
        String(model || "unconfigured").slice(0, 120),
        studentProfileId || null,
        status,
        Number.isFinite(promptTokens) ? Math.max(0, Math.trunc(promptTokens)) : null,
        Number.isFinite(outputTokens) ? Math.max(0, Math.trunc(outputTokens)) : null,
        Number.isFinite(totalTokens) ? Math.max(0, Math.trunc(totalTokens)) : null,
        Math.max(0, Math.trunc(durationMs || 0)),
        errorCode ? String(errorCode).slice(0, 64) : null,
        requestId ? String(requestId).slice(0, 64) : null,
      ],
    );
  } catch {
    // Telemetry failures must never break user-facing API responses or leak secrets.
  }
}
