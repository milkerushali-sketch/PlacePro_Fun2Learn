import { Router } from "express";
import { pool } from "../database/client.js";
import { requireAuth } from "../middleware/auth.js";
import { AppError } from "../utils/errors.js";

const router = Router();

function requireDatabase() {
  if (!pool) throw new AppError("Achievements are unavailable while the database is not configured.", 503, "DATABASE_UNAVAILABLE");
}

router.get("/me", requireAuth, async (req, res) => {
  requireDatabase();
  const profileId = req.user.profileId;

  const [defsRes, statsRes, unlockedRes] = await Promise.all([
    pool.query(`SELECT * FROM achievement_definitions ORDER BY sort_order ASC`),
    pool.query(
      `SELECT
         (SELECT COUNT(*)::int FROM learning_lesson_progress WHERE student_profile_id = $1 AND status = 'COMPLETED') AS completed_lessons,
         (SELECT COUNT(*)::int FROM assessment_attempts WHERE student_profile_id = $1 AND status IN ('SUBMITTED','EXPIRED')) AS submitted_assessments,
         (SELECT COUNT(*)::int FROM assessment_attempts WHERE student_profile_id = $1 AND status IN ('SUBMITTED','EXPIRED') AND percentage >= 80) AS high_score_assessments,
         (SELECT COUNT(*)::int FROM coding_submissions WHERE student_profile_id = $1) AS coding_submissions,
         (SELECT COUNT(*)::int FROM interview_sessions WHERE student_profile_id = $1 AND status = 'COMPLETED') AS completed_interviews,
         (SELECT COUNT(*)::int FROM company_prep_progress WHERE student_profile_id = $1 AND is_completed = TRUE) AS company_checklist_items`,
      [profileId],
    ),
    pool.query(
      `SELECT achievement_id, unlocked_at FROM student_achievements WHERE student_profile_id = $1`,
      [profileId],
    ),
  ]);

  const metrics = statsRes.rows[0] || {};
  const unlockedMap = new Map(unlockedRes.rows.map((r) => [r.achievement_id, r.unlocked_at]));
  const achievements = [];

  for (const def of defsRes.rows) {
    const currentValue = Number(metrics[def.metric_key] || 0);
    const qualified = currentValue >= def.threshold;
    let unlockedAt = unlockedMap.get(def.id) || null;

    if (qualified && !unlockedAt) {
      const insertRes = await pool.query(
        `INSERT INTO student_achievements (student_profile_id, achievement_id)
         VALUES ($1, $2)
         ON CONFLICT (student_profile_id, achievement_id) DO NOTHING
         RETURNING unlocked_at`,
        [profileId, def.id],
      );
      unlockedAt = insertRes.rows[0]?.unlocked_at || new Date().toISOString();
    }

    achievements.push({
      id: def.id,
      slug: def.slug,
      title: def.title,
      description: def.description,
      category: def.category,
      icon: def.icon,
      metricKey: def.metric_key,
      currentValue,
      threshold: def.threshold,
      unlocked: Boolean(unlockedAt),
      unlockedAt,
    });
  }

  res.json({
    success: true,
    data: {
      summary: {
        unlockedCount: achievements.filter((a) => a.unlocked).length,
        totalCount: achievements.length,
      },
      metrics: {
        completedLessons: Number(metrics.completed_lessons || 0),
        submittedAssessments: Number(metrics.submitted_assessments || 0),
        highScoreAssessments: Number(metrics.high_score_assessments || 0),
        codingSubmissions: Number(metrics.coding_submissions || 0),
        completedInterviews: Number(metrics.completed_interviews || 0),
        companyChecklistItems: Number(metrics.company_checklist_items || 0),
      },
      achievements,
    },
  });
});

export default router;
