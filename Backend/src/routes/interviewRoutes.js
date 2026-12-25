import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { requireAuth, requireCsrf } from "../middleware/auth.js";
import { createRateLimit } from "../middleware/rateLimit.js";
import {
  finishMockInterview,
  getMockInterviewDetail,
  listStudentInterviews,
  startMockInterview,
  submitInterviewAnswer,
} from "../services/interviewService.js";
import { AppError } from "../utils/errors.js";

const router = Router();
const interviewRateLimit = createRateLimit({ windowMs: 60_000, limit: env.AI_RATE_LIMIT_PER_MIN });

const uuidSchema = z.string().uuid();
const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

const startSchema = z.object({
  roadmapNodeId: z.string().uuid().optional().nullable(),
  roleTarget: z.string().trim().min(2).max(160),
  interviewType: z.enum(["TECHNICAL", "BEHAVIORAL", "MIXED"]).default("MIXED"),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).default("MEDIUM"),
}).strict();

const answerSchema = z.object({
  answer: z.string().trim().min(5).max(5000),
}).strict();

function parseOrThrow(schema, value) {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new AppError("An interview request value is invalid.", 400, "VALIDATION_ERROR", parsed.error.issues);
  }
  return parsed.data;
}

router.use(requireAuth);

router.get("/sessions", async (req, res) => {
  const { limit, offset } = parseOrThrow(paginationSchema, req.query);
  const sessions = await listStudentInterviews(req.user.profileId, { limit, offset });
  res.json({ success: true, data: { sessions, limit, offset } });
});

router.post("/sessions", requireCsrf, interviewRateLimit, async (req, res) => {
  const body = parseOrThrow(startSchema, req.body);
  const created = await startMockInterview({
    studentProfileId: req.user.profileId,
    roadmapNodeId: body.roadmapNodeId || null,
    roleTarget: body.roleTarget,
    interviewType: body.interviewType,
    difficulty: body.difficulty,
    requestId: req.requestId,
  });
  res.status(201).json({ success: true, data: created });
});

router.get("/sessions/:sessionId", async (req, res) => {
  const sessionId = parseOrThrow(uuidSchema, req.params.sessionId);
  const detail = await getMockInterviewDetail(sessionId, req.user.profileId);
  res.json({ success: true, data: detail });
});

router.post("/sessions/:sessionId/turns/:turnId/answer", requireCsrf, interviewRateLimit, async (req, res) => {
  const sessionId = parseOrThrow(uuidSchema, req.params.sessionId);
  const turnId = parseOrThrow(uuidSchema, req.params.turnId);
  const { answer } = parseOrThrow(answerSchema, req.body);
  const result = await submitInterviewAnswer({
    sessionId,
    turnId,
    studentProfileId: req.user.profileId,
    studentAnswer: answer,
    requestId: req.requestId,
  });
  res.json({ success: true, data: result });
});

router.post("/sessions/:sessionId/complete", requireCsrf, interviewRateLimit, async (req, res) => {
  const sessionId = parseOrThrow(uuidSchema, req.params.sessionId);
  const detail = await finishMockInterview({
    sessionId,
    studentProfileId: req.user.profileId,
    requestId: req.requestId,
  });
  res.json({ success: true, data: detail });
});

export default router;
