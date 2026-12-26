import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { requireAuth, requireCsrf } from "../middleware/auth.js";
import { createRateLimit } from "../middleware/rateLimit.js";
import {
  clearAttemptAnswer,
  generateValidatedAssessment,
  getAssessmentMetadata,
  getAttemptDetails,
  getPublishedAssessmentsList,
  getStudentAttemptHistory,
  recordAttemptProctoringConsent,
  recordAttemptProctoringEvent,
  saveAttemptAnswer,
  saveAttemptNavigationState,
  startAssessmentAttempt,
  submitAssessmentAttempt,
} from "../services/assessmentService.js";
import { AppError } from "../utils/errors.js";

const router = Router();
const aiRateLimit = createRateLimit({ windowMs: 60_000, limit: env.AI_RATE_LIMIT_PER_MIN });

const uuidSchema = z.string().uuid();
const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

const generateSchema = z.object({
  roadmapNodeId: z.string().uuid(),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).default("MEDIUM"),
  examMode: z.enum(["PRACTICE", "FORMAL"]).default("FORMAL"),
  questionTypes: z
    .array(z.enum(["SINGLE_MCQ", "MULTIPLE_SELECT", "TRUE_FALSE", "FILL_BLANK", "NUMERICAL", "SCENARIO", "CONCEPTUAL", "CODING"]))
    .min(1)
    .max(4)
    .default(["SINGLE_MCQ"]),
  count: z.coerce.number().int().min(1).max(15).default(5),
  timeLimitSeconds: z.coerce.number().int().min(60).max(7200).default(600),
  negativeMarks: z.coerce.number().min(0).max(5).default(0),
  passingPercentage: z.coerce.number().int().min(10).max(100).default(50),
  proctoringEnabled: z.boolean().default(false),
}).strict();

const proctoringEventSchema = z.object({
  eventType: z.enum(["TAB_HIDDEN", "WINDOW_BLUR", "CAMERA_ACTIVE", "CAMERA_DENIED", "CAMERA_STOPPED", "FULLSCREEN_EXIT"]),
  detail: z.string().max(160).optional(),
}).strict();

const navigationStateSchema = z.object({
  visitedQuestionId: z.string().uuid().optional().nullable(),
  markedForReviewQuestionId: z.string().uuid().optional().nullable(),
  markedForReview: z.boolean().optional().nullable(),
}).strict();

const saveAnswerSchema = z.object({
  answer: z.union([
    z.string().max(4000),
    z.number(),
    z.boolean(),
    z.array(z.string().max(200)).max(20),
    z.null(),
  ]),
}).strict();

function parseOrThrow(schema, value) {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new AppError("A request value is invalid.", 400, "VALIDATION_ERROR", parsed.error.issues);
  }
  return parsed.data;
}

// Public list of published assessments (no answer keys ever exposed)
router.get("/", async (req, res) => {
  const { limit, offset } = parseOrThrow(paginationSchema, req.query);
  const roadmapNodeId = req.query.topicId ? parseOrThrow(uuidSchema, req.query.topicId) : null;
  const assessments = await getPublishedAssessmentsList({ roadmapNodeId, limit, offset });
  res.json({ success: true, data: { assessments, limit, offset } });
});

// Authenticated student attempt history (MUST stay before /:id)
router.get("/attempts", requireAuth, async (req, res) => {
  const { limit, offset } = parseOrThrow(paginationSchema, req.query);
  const attempts = await getStudentAttemptHistory(req.user.profileId, { limit, offset });
  res.json({ success: true, data: { attempts, limit, offset } });
});

router.get("/attempts/:attemptId", requireAuth, async (req, res) => {
  const attemptId = parseOrThrow(uuidSchema, req.params.attemptId);
  const detail = await getAttemptDetails(attemptId, req.user.profileId);
  res.json({ success: true, data: detail });
});

router.put("/attempts/:attemptId/answers/:questionId", requireAuth, requireCsrf, async (req, res) => {
  const attemptId = parseOrThrow(uuidSchema, req.params.attemptId);
  const questionId = parseOrThrow(uuidSchema, req.params.questionId);
  const { answer } = parseOrThrow(saveAnswerSchema, req.body);
  const saved = await saveAttemptAnswer({
    attemptId,
    questionId,
    studentProfileId: req.user.profileId,
    answer,
  });
  res.json({ success: true, data: { response: saved } });
});

router.delete("/attempts/:attemptId/answers/:questionId", requireAuth, requireCsrf, async (req, res) => {
  const attemptId = parseOrThrow(uuidSchema, req.params.attemptId);
  const questionId = parseOrThrow(uuidSchema, req.params.questionId);
  const cleared = await clearAttemptAnswer({
    attemptId,
    questionId,
    studentProfileId: req.user.profileId,
  });
  res.json({ success: true, data: { response: cleared } });
});

router.put("/attempts/:attemptId/state", requireAuth, requireCsrf, async (req, res) => {
  const attemptId = parseOrThrow(uuidSchema, req.params.attemptId);
  const body = parseOrThrow(navigationStateSchema, req.body);
  const state = await saveAttemptNavigationState({
    attemptId,
    studentProfileId: req.user.profileId,
    visitedQuestionId: body.visitedQuestionId || null,
    markedForReviewQuestionId: body.markedForReviewQuestionId || null,
    markedForReview: body.markedForReview ?? null,
  });
  res.json({ success: true, data: state });
});

router.post("/attempts/:attemptId/proctoring-consent", requireAuth, requireCsrf, async (req, res) => {
  const attemptId = parseOrThrow(uuidSchema, req.params.attemptId);
  const result = await recordAttemptProctoringConsent(attemptId, req.user.profileId);
  res.json({ success: true, data: result });
});

router.post("/attempts/:attemptId/proctoring-events", requireAuth, requireCsrf, async (req, res) => {
  const attemptId = parseOrThrow(uuidSchema, req.params.attemptId);
  const body = parseOrThrow(proctoringEventSchema, req.body);
  const result = await recordAttemptProctoringEvent({
    attemptId,
    studentProfileId: req.user.profileId,
    eventType: body.eventType,
    detail: body.detail || "",
  });
  res.json({ success: true, data: result });
});

router.post("/attempts/:attemptId/submit", requireAuth, requireCsrf, async (req, res) => {
  const attemptId = parseOrThrow(uuidSchema, req.params.attemptId);
  const result = await submitAssessmentAttempt(attemptId, req.user.profileId);
  res.json({ success: true, data: result });
});

// AI-powered assessment generation through centralized Gemini service
router.post("/generate", requireAuth, requireCsrf, aiRateLimit, async (req, res) => {
  const body = parseOrThrow(generateSchema, req.body);
  const result = await generateValidatedAssessment({
    ...body,
    createdByUserId: req.user.id,
    studentProfileId: req.user.profileId,
    requestId: req.requestId,
  });
  res.status(result.assessment ? 201 : 200).json({ success: true, data: result });
});

router.get("/:id", async (req, res) => {
  const id = parseOrThrow(uuidSchema, req.params.id);
  const assessment = await getAssessmentMetadata(id);
  res.json({ success: true, data: { assessment } });
});

router.post("/:id/attempts", requireAuth, requireCsrf, async (req, res) => {
  const id = parseOrThrow(uuidSchema, req.params.id);
  const started = await startAssessmentAttempt(id, req.user.profileId);
  res.status(201).json({ success: true, data: started });
});

export default router;
