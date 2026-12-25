import { Router } from "express";
import { z } from "zod";
import {
  evaluatePracticeActivity,
  getPracticeTopic,
  listPracticeTopics,
} from "../services/practiceContentService.js";
import { AppError } from "../utils/errors.js";

const router = Router();
const checkSchema = z.object({ optionId: z.string().min(1).max(32) }).strict();

router.get("/topics", async (req, res) => {
  const topics = await listPracticeTopics();
  res.json({ success: true, data: { topics } });
});

router.get("/topics/:slugOrId", async (req, res) => {
  const topic = await getPracticeTopic(req.params.slugOrId);
  if (!topic) {
    throw new AppError("Practice content for this topic was not found.", 404, "NOT_FOUND");
  }
  res.json({ success: true, data: { topic } });
});

router.post("/topics/:slugOrId/lessons/:lessonSlug/check", async (req, res) => {
  const parsed = checkSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError("Please select an answer option.", 400, "VALIDATION_ERROR", parsed.error.issues);
  }

  const result = await evaluatePracticeActivity(
    req.params.slugOrId,
    req.params.lessonSlug,
    parsed.data.optionId,
  );
  if (!result) {
    throw new AppError("The requested practice lesson was not found.", 404, "NOT_FOUND");
  }
  if (result.invalidOption) {
    throw new AppError("The selected option does not belong to this activity.", 400, "INVALID_OPTION");
  }

  res.json({ success: true, data: { result } });
});

export default router;
