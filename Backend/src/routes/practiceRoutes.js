import { Router } from "express";
import { z } from "zod";
import { requireAuth, requireCsrf } from "../middleware/auth.js";
import {
  completeLesson,
  findPersonalityLesson,
  listPersonalityLearningHistory,
  recordLessonActivity,
  saveLessonPosition,
} from "../repositories/personalityRepository.js";
import {
  evaluatePracticeActivity,
  getPracticeTopic,
  listPracticeTopics,
} from "../services/practiceContentService.js";
import { AppError } from "../utils/errors.js";

const router = Router();
const checkSchema = z.object({ optionId: z.string().min(1).max(32) }).strict();
const positionSchema = z.object({ lastPosition: z.coerce.number().int().min(0).max(100) }).strict();

router.get("/topics", async (req, res) => {
  const topics = await listPracticeTopics();
  res.json({ success: true, data: { topics } });
});

router.get("/history", requireAuth, async (req, res) => {
  const history = await listPersonalityLearningHistory(req.user.profileId);
  res.json({ success: true, data: { history } });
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

  // Persist real lesson activity to PostgreSQL whenever the student is signed in
  let persistedProgress = null;
  if (req.user?.profileId) {
    try {
      const dbLesson = await findPersonalityLesson(result.topicSlug, result.lessonSlug);
      if (dbLesson) {
        persistedProgress = await recordLessonActivity({
          studentProfileId: req.user.profileId,
          lessonId: dbLesson.id,
          roadmapNodeId: dbLesson.roadmap_node_id,
          isCorrect: result.isCorrect,
        });
      }
    } catch {
      // Keep evaluation response working even if DB persistence is temporarily unavailable
    }
  }

  res.json({ success: true, data: { result, progress: persistedProgress } });
});

router.put("/topics/:topicSlug/lessons/:lessonSlug/position", requireAuth, requireCsrf, async (req, res) => {
  const parsed = positionSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError("Invalid lesson position.", 400, "VALIDATION_ERROR", parsed.error.issues);
  }
  const dbLesson = await findPersonalityLesson(req.params.topicSlug, req.params.lessonSlug);
  if (!dbLesson) throw new AppError("Lesson not found.", 404, "NOT_FOUND");

  const progress = await saveLessonPosition({
    studentProfileId: req.user.profileId,
    lessonId: dbLesson.id,
    roadmapNodeId: dbLesson.roadmap_node_id,
    lastPosition: parsed.data.lastPosition,
  });
  res.json({ success: true, data: { progress } });
});

router.post("/topics/:topicSlug/lessons/:lessonSlug/complete", requireAuth, requireCsrf, async (req, res) => {
  const dbLesson = await findPersonalityLesson(req.params.topicSlug, req.params.lessonSlug);
  if (!dbLesson) throw new AppError("Lesson not found.", 404, "NOT_FOUND");

  const result = await completeLesson({
    studentProfileId: req.user.profileId,
    lesson: dbLesson,
  });
  res.json({ success: true, data: result });
});

export default router;
