import { Router } from "express";
import { env } from "../config/env.js";
import { requireAuth, requireCsrf } from "../middleware/auth.js";
import { createRateLimit } from "../middleware/rateLimit.js";
import { generateStudentStudyRecommendations, getStudentAnalytics } from "../services/analyticsService.js";

const router = Router();
const aiRateLimit = createRateLimit({ windowMs: 60_000, limit: env.AI_RATE_LIMIT_PER_MIN });

router.use(requireAuth);

router.get("/me", async (req, res) => {
  const analytics = await getStudentAnalytics(req.user.profileId);
  res.json({ success: true, data: analytics });
});

router.post("/recommendations", requireCsrf, aiRateLimit, async (req, res) => {
  const result = await generateStudentStudyRecommendations(req.user.profileId, req.requestId);
  res.json({ success: true, data: result });
});

export default router;
