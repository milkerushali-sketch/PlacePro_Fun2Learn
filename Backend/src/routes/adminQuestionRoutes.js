import { Router } from "express";
import { z } from "zod";
import { requireCsrf, requireRole } from "../middleware/auth.js";
import { listQuestionsAdmin, updateQuestionValidationStatus } from "../repositories/assessmentRepository.js";
import { AppError } from "../utils/errors.js";

const router = Router();
const uuidSchema = z.string().uuid();
const statusUpdateSchema = z.object({
  validationStatus: z.enum(["APPROVED", "NEEDS_REVIEW", "REJECTED"]),
}).strict();

const listQuerySchema = z.object({
  status: z.enum(["APPROVED", "NEEDS_REVIEW", "REJECTED"]).optional(),
  roadmapNodeId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

router.use(requireRole("ADMIN"));

router.get("/", async (req, res) => {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw new AppError("Invalid question query parameters.", 400, "VALIDATION_ERROR", parsed.error.issues);
  }
  const questions = await listQuestionsAdmin({
    status: parsed.data.status || null,
    roadmapNodeId: parsed.data.roadmapNodeId || null,
    limit: parsed.data.limit,
    offset: parsed.data.offset,
  });
  res.json({ success: true, data: { questions } });
});

router.patch("/:questionId", requireCsrf, async (req, res) => {
  const idParsed = uuidSchema.safeParse(req.params.questionId);
  const bodyParsed = statusUpdateSchema.safeParse(req.body);
  if (!idParsed.success || !bodyParsed.success) {
    throw new AppError("Invalid question update request.", 400, "VALIDATION_ERROR");
  }
  const updated = await updateQuestionValidationStatus(idParsed.data, bodyParsed.data.validationStatus);
  if (!updated) throw new AppError("Question not found.", 404, "NOT_FOUND");
  res.json({ success: true, data: { question: updated } });
});

export default router;
