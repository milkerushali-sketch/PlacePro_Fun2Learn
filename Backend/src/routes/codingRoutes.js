import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { pool } from "../database/client.js";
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

const submissionSchema = z.object({
  problemId: z.string().uuid().optional().nullable(),
  roadmapNodeId: z.string().uuid().optional().nullable(),
  language: z.enum(["JavaScript", "Python", "Java", "C++", "C", "TypeScript"]),
  sourceCode: z.string().trim().min(5).max(16000),
}).strict();

function requireDatabase() {
  if (!pool) throw new AppError("Coding data is unavailable while the database is not configured.", 503, "DATABASE_UNAVAILABLE");
}

router.get("/problems", async (req, res) => {
  requireDatabase();
  const difficulty = req.query.difficulty && ["EASY", "MEDIUM", "HARD"].includes(String(req.query.difficulty).toUpperCase())
    ? String(req.query.difficulty).toUpperCase()
    : null;
  const params = [];
  let where = "WHERE cp.is_published = TRUE";
  if (difficulty) {
    params.push(difficulty);
    where += ` AND cp.difficulty = $${params.length}`;
  }
  const result = await pool.query(
    `SELECT cp.id, cp.roadmap_node_id, cp.slug, cp.title, cp.difficulty, cp.description,
            cp.constraints, cp.examples_json, cp.starter_code_json, cp.hints_json,
            cp.expected_complexity, n.title AS topic_title
       FROM coding_problems cp
       JOIN roadmap_nodes n ON n.id = cp.roadmap_node_id
      ${where}
      ORDER BY CASE cp.difficulty WHEN 'EASY' THEN 0 WHEN 'MEDIUM' THEN 1 ELSE 2 END, cp.title ASC`,
    params,
  );
  res.json({
    success: true,
    data: {
      problems: result.rows.map((row) => ({
        id: row.id,
        roadmapNodeId: row.roadmap_node_id,
        topicTitle: row.topic_title,
        slug: row.slug,
        title: row.title,
        difficulty: row.difficulty,
        description: row.description,
        constraints: row.constraints,
        examples: row.examples_json || [],
        starterCode: row.starter_code_json || {},
        hints: row.hints_json || [],
        expectedComplexity: row.expected_complexity,
      })),
      executionSandboxAvailable: false,
      executionNote: "Isolated automated code execution is not configured on this server. Submissions are persisted safely and can be reviewed conceptually with Gemini AI.",
    },
  });
});

router.get("/submissions", requireAuth, async (req, res) => {
  requireDatabase();
  const result = await pool.query(
    `SELECT s.id, s.problem_id, s.roadmap_node_id, s.language, s.source_code, s.status,
            s.ai_review_json, s.submitted_at, cp.title AS problem_title
       FROM coding_submissions s
       LEFT JOIN coding_problems cp ON cp.id = s.problem_id
      WHERE s.student_profile_id = $1
      ORDER BY s.submitted_at DESC
      LIMIT 30`,
    [req.user.profileId],
  );
  res.json({
    success: true,
    data: {
      submissions: result.rows.map((r) => ({
        id: r.id,
        problemId: r.problem_id,
        problemTitle: r.problem_title || "Custom Problem",
        roadmapNodeId: r.roadmap_node_id,
        language: r.language,
        sourceCode: r.source_code,
        status: r.status,
        aiReview: r.ai_review_json,
        submittedAt: r.submitted_at,
      })),
    },
  });
});

router.post("/submissions", requireAuth, requireCsrf, async (req, res) => {
  requireDatabase();
  const parsed = submissionSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError("Please provide valid code and language.", 400, "VALIDATION_ERROR", parsed.error.issues);
  }
  const inserted = await pool.query(
    `INSERT INTO coding_submissions (student_profile_id, problem_id, roadmap_node_id, language, source_code, status)
     VALUES ($1, $2, $3, $4, $5, 'SAVED_PENDING_SANDBOX')
     RETURNING id, problem_id, roadmap_node_id, language, source_code, status, submitted_at`,
    [
      req.user.profileId,
      parsed.data.problemId || null,
      parsed.data.roadmapNodeId || null,
      parsed.data.language,
      parsed.data.sourceCode,
    ],
  );
  const row = inserted.rows[0];
  res.status(201).json({
    success: true,
    data: {
      submission: {
        id: row.id,
        problemId: row.problem_id,
        roadmapNodeId: row.roadmap_node_id,
        language: row.language,
        sourceCode: row.source_code,
        status: row.status,
        submittedAt: row.submitted_at,
      },
      note: "Code saved securely. Automated hidden test execution requires an isolated execution sandbox.",
    },
  });
});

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
