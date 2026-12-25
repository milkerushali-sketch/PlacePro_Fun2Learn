import { pool } from "../database/client.js";
import { AppError } from "../utils/errors.js";

function requireDatabase() {
  if (!pool) throw new AppError("Roadmap data is unavailable while the database is not configured.", 503, "DATABASE_UNAVAILABLE");
}

export async function listRoadmapNodes({ includeUnpublished = false } = {}) {
  requireDatabase();
  const result = await pool.query(
    `SELECT id, parent_id, node_type, slug, title, description, sort_order, is_published,
            created_at, updated_at
       FROM roadmap_nodes
      ${includeUnpublished ? "" : "WHERE is_published = TRUE"}
      ORDER BY sort_order ASC, title ASC`,
  );
  return result.rows;
}

export async function findRoadmapNode(id) {
  requireDatabase();
  const result = await pool.query(
    `SELECT id, parent_id, node_type, slug, title, description, sort_order, is_published,
            created_at, updated_at
       FROM roadmap_nodes
      WHERE id = $1`,
    [id],
  );
  return result.rows[0] || null;
}

export async function insertRoadmapNode(node) {
  requireDatabase();
  const result = await pool.query(
    `INSERT INTO roadmap_nodes
       (parent_id, node_type, slug, title, description, sort_order, is_published)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING id, parent_id, node_type, slug, title, description, sort_order, is_published,
               created_at, updated_at`,
    [node.parentId, node.nodeType, node.slug, node.title, node.description, node.sortOrder, node.isPublished],
  );
  return result.rows[0];
}

export async function updateRoadmapNode(id, changes) {
  requireDatabase();
  const columns = {
    title: "title",
    description: "description",
    sortOrder: "sort_order",
    isPublished: "is_published",
  };
  const entries = Object.entries(changes).filter(([key]) => columns[key]);
  const assignments = entries.map(([key], index) => `${columns[key]} = $${index + 2}`);
  const values = entries.map(([, value]) => value);
  const result = await pool.query(
    `UPDATE roadmap_nodes
        SET ${assignments.join(", ")}, updated_at = NOW()
      WHERE id = $1
      RETURNING id, parent_id, node_type, slug, title, description, sort_order, is_published,
                created_at, updated_at`,
    [id, ...values],
  );
  return result.rows[0] || null;
}

export async function setRoadmapNodeUnpublished(id) {
  requireDatabase();
  const result = await pool.query(
    `UPDATE roadmap_nodes
        SET is_published = FALSE, updated_at = NOW()
      WHERE id = $1
      RETURNING id, parent_id, node_type, slug, title, description, sort_order, is_published,
                created_at, updated_at`,
    [id],
  );
  return result.rows[0] || null;
}

export async function listStudentRoadmapProgress(studentProfileId) {
  requireDatabase();
  const result = await pool.query(
    `SELECT p.roadmap_node_id, p.status, p.started_at, p.completed_at, p.updated_at,
            n.title, n.slug, n.node_type
       FROM roadmap_progress p
       JOIN roadmap_nodes n ON n.id = p.roadmap_node_id
      WHERE p.student_profile_id = $1 AND n.is_published = TRUE
      ORDER BY p.updated_at DESC, n.title ASC`,
    [studentProfileId],
  );
  return result.rows;
}

export async function startStudentRoadmapNode(studentProfileId, roadmapNodeId) {
  requireDatabase();
  const inserted = await pool.query(
    `INSERT INTO roadmap_progress (student_profile_id, roadmap_node_id, status)
     VALUES ($1, $2, 'IN_PROGRESS')
     ON CONFLICT (student_profile_id, roadmap_node_id) DO NOTHING
     RETURNING roadmap_node_id, status, started_at, completed_at, updated_at`,
    [studentProfileId, roadmapNodeId],
  );
  if (inserted.rows[0]) return inserted.rows[0];

  const existing = await pool.query(
    `SELECT roadmap_node_id, status, started_at, completed_at, updated_at
       FROM roadmap_progress
      WHERE student_profile_id = $1 AND roadmap_node_id = $2`,
    [studentProfileId, roadmapNodeId],
  );
  return existing.rows[0];
}
