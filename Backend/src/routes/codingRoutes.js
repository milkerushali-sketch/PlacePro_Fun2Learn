import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { requireAuth, requireCsrf } from "../middleware/auth.js";
import { createRateLimit } from "../middleware/rateLimit.js";
import { runCodingTutor } from "../services/codingTutorService.js";
import { AppError } from "../utils/errors.js";

const router = Router();
const codingRateLimit = createRateLimit({ windowMs: 60_000, limit: env.AI_RATE_LIMIT_PER_MIN });

const assistSchema = z.object({
  mode: z.enum(["explain", "hint", "complexity", "review"]),
  roadmapNodeId: z.string().uuid().optional().nullable(),
  problemStatement: z.string().trim().min(10).max(6000),
  studentCode: z.string().max(12000).optional(),
  language: z.enum(["JavaScript", "Python", "Java", "C++", "C", "TypeScript"]).default("JavaScript"),
}).strict();

router.post("/assist", requireAuth, requireCsrf, codingRateLimit, async (req, res) => {
  const parsed = assistSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError("Please provide a valid problem statement and assistance mode.", 400, "VALIDATION_ERROR", parsed.error.issues);
  }
  const result = await runCodingTutor({
    ...parsed.data,
    studentProfileId: req.user.profileId,
    requestId: req.requestId,
  });
  res.json({ success: true, data: result });
});

export default router;
