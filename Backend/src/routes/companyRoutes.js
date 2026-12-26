import { Router } from "express";
import { z } from "zod";
import { pool } from "../database/client.js";
import { requireAuth, requireCsrf } from "../middleware/auth.js";
import { AppError } from "../utils/errors.js";

const router = Router();
const toggleSchema = z.object({ isCompleted: z.boolean() }).strict();

function requireDatabase() {
  if (!pool) throw new AppError("Company preparation data is unavailable while the database is not configured.", 503, "DATABASE_UNAVAILABLE");
}

router.get("/", async (req, res) => {
  requireDatabase();
  const studentProfileId = req.user?.profileId || null;
  const result = await pool.query(
    `SELECT cp.id, cp.roadmap_node_id, cp.slug, n.title AS name, cp.industry, cp.overview,
            cp.hiring_pattern, cp.difficulty, cp.focus_areas_json, cp.rounds_json,
            cp.checklist_json, cp.resources_json,
            COUNT(p.id) FILTER (WHERE p.is_completed = TRUE)::int AS completed_items
       FROM company_profiles cp
       JOIN roadmap_nodes n ON n.id = cp.roadmap_node_id
       LEFT JOIN company_prep_progress p
         ON p.company_profile_id = cp.id AND p.student_profile_id = $1
      WHERE n.is_published = TRUE
      GROUP BY cp.id, n.title, n.sort_order
      ORDER BY n.sort_order ASC, n.title ASC`,
    [studentProfileId],
  );
  res.json({
    success: true,
    data: {
      companies: result.rows.map((r) => ({
        id: r.id,
        roadmapNodeId: r.roadmap_node_id,
        slug: r.slug,
        name: r.name,
        industry: r.industry,
        overview: r.overview,
        hiringPattern: r.hiring_pattern,
        difficulty: r.difficulty,
        focusAreas: r.focus_areas_json || [],
        rounds: r.rounds_json || [],
        checklist: r.checklist_json || [],
        resources: r.resources_json || [],
        totalChecklistItems: Array.isArray(r.checklist_json) ? r.checklist_json.length : 0,
        completedChecklistItems: studentProfileId ? r.completed_items : 0,
      })),
    },
  });
});

router.get("/:slug", async (req, res) => {
  requireDatabase();
  const studentProfileId = req.user?.profileId || null;
  const result = await pool.query(
    `SELECT cp.*, n.title AS name
       FROM company_profiles cp
       JOIN roadmap_nodes n ON n.id = cp.roadmap_node_id
      WHERE cp.slug = $1 AND n.is_published = TRUE`,
    [req.params.slug],
  );
  const row = result.rows[0];
  if (!row) throw new AppError("Company preparation guide not found.", 404, "NOT_FOUND");

  let completedKeys = [];
  if (studentProfileId) {
    const progRes = await pool.query(
      `SELECT item_key FROM company_prep_progress
        WHERE student_profile_id = $1 AND company_profile_id = $2 AND is_completed = TRUE`,
      [studentProfileId, row.id],
    );
    completedKeys = progRes.rows.map((p) => p.item_key);
  }

  res.json({
    success: true,
    data: {
      company: {
        id: row.id,
        roadmapNodeId: row.roadmap_node_id,
        slug: row.slug,
        name: row.name,
        industry: row.industry,
        overview: row.overview,
        hiringPattern: row.hiring_pattern,
        difficulty: row.difficulty,
        focusAreas: row.focus_areas_json || [],
        rounds: row.rounds_json || [],
        checklist: row.checklist_json || [],
        resources: row.resources_json || [],
        completedKeys,
      },
    },
  });
});

router.put("/:slug/checklist/:itemKey", requireAuth, requireCsrf, async (req, res) => {
  requireDatabase();
  const parsed = toggleSchema.safeParse(req.body);
  if (!parsed.success) throw new AppError("Invalid checklist update.", 400, "VALIDATION_ERROR");

  const compRes = await pool.query(
    `SELECT id, checklist_json FROM company_profiles WHERE slug = $1`,
    [req.params.slug],
  );
  const company = compRes.rows[0];
  if (!company) throw new AppError("Company not found.", 404, "NOT_FOUND");

  const validKeys = new Set((company.checklist_json || []).map((item) => item.key));
  if (!validKeys.has(req.params.itemKey)) {
    throw new AppError("Checklist item not found for this company.", 404, "NOT_FOUND");
  }

  const saved = await pool.query(
    `INSERT INTO company_prep_progress (student_profile_id, company_profile_id, item_key, is_completed, updated_at)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (student_profile_id, company_profile_id, item_key) DO UPDATE
       SET is_completed = EXCLUDED.is_completed, updated_at = NOW()
     RETURNING item_key, is_completed, updated_at`,
    [req.user.profileId, company.id, req.params.itemKey, parsed.data.isCompleted],
  );

  res.json({ success: true, data: { item: saved.rows[0] } });
});

export default router;
