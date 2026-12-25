import { pool } from "../database/client.js";
import { AppError } from "../utils/errors.js";

function requireDatabase() {
  if (!pool) {
    throw new AppError("Interview data is unavailable while the database is not configured.", 503, "DATABASE_UNAVAILABLE");
  }
}

export async function listInterviewSessionsForStudent(studentProfileId, { limit = 20, offset = 0 } = {}) {
  requireDatabase();
  const result = await pool.query(
    `SELECT s.id, s.roadmap_node_id, s.role_target, s.interview_type, s.difficulty,
            s.status, s.summary_json, s.created_at, s.updated_at, n.title AS topic_title,
            COUNT(t.id)::int AS turn_count,
            COUNT(t.id) FILTER (WHERE t.student_answer IS NOT NULL)::int AS answered_count
       FROM interview_sessions s
       LEFT JOIN roadmap_nodes n ON n.id = s.roadmap_node_id
       LEFT JOIN interview_turns t ON t.session_id = s.id
      WHERE s.student_profile_id = $1
      GROUP BY s.id, n.title
      ORDER BY s.created_at DESC
      LIMIT $2 OFFSET $3`,
    [studentProfileId, limit, offset],
  );
  return result.rows;
}

export async function createInterviewSession({
  studentProfileId,
  roadmapNodeId = null,
  roleTarget,
  interviewType,
  difficulty,
  firstQuestionText,
  firstQuestionKind,
}) {
  requireDatabase();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const sessionRes = await client.query(
      `INSERT INTO interview_sessions (student_profile_id, roadmap_node_id, role_target, interview_type, difficulty, status)
       VALUES ($1, $2, $3, $4, $5, 'ACTIVE')
       RETURNING *`,
      [studentProfileId, roadmapNodeId, roleTarget, interviewType, difficulty],
    );
    const session = sessionRes.rows[0];
    const turnRes = await client.query(
      `INSERT INTO interview_turns (session_id, turn_order, question_text, question_kind)
       VALUES ($1, 1, $2, $3)
       RETURNING *`,
      [session.id, firstQuestionText, firstQuestionKind],
    );
    await client.query("COMMIT");
    return { session, firstTurn: turnRes.rows[0] };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function findInterviewSessionForStudent(sessionId, studentProfileId) {
  requireDatabase();
  const sessionRes = await pool.query(
    `SELECT s.*, n.title AS topic_title
       FROM interview_sessions s
       LEFT JOIN roadmap_nodes n ON n.id = s.roadmap_node_id
      WHERE s.id = $1 AND s.student_profile_id = $2`,
    [sessionId, studentProfileId],
  );
  const session = sessionRes.rows[0];
  if (!session) return null;

  const turnsRes = await pool.query(
    `SELECT * FROM interview_turns WHERE session_id = $1 ORDER BY turn_order ASC`,
    [sessionId],
  );
  return { session, turns: turnsRes.rows };
}

export async function saveTurnEvaluationAndNext({
  sessionId,
  turnId,
  studentAnswer,
  evaluationJson,
  nextQuestionText = null,
}) {
  requireDatabase();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const updatedTurnRes = await client.query(
      `UPDATE interview_turns
          SET student_answer = $3,
              evaluation_json = $4,
              answered_at = NOW()
        WHERE id = $1 AND session_id = $2
        RETURNING *`,
      [turnId, sessionId, studentAnswer, JSON.stringify(evaluationJson)],
    );
    let nextTurn = null;
    if (nextQuestionText) {
      const orderRes = await client.query(
        `SELECT COALESCE(MAX(turn_order), 0)::int + 1 AS next_order FROM interview_turns WHERE session_id = $1`,
        [sessionId],
      );
      const nextRes = await client.query(
        `INSERT INTO interview_turns (session_id, turn_order, question_text, question_kind)
         VALUES ($1, $2, $3, 'FOLLOW_UP')
         RETURNING *`,
        [sessionId, orderRes.rows[0].next_order, nextQuestionText],
      );
      nextTurn = nextRes.rows[0];
    }
    await client.query(`UPDATE interview_sessions SET updated_at = NOW() WHERE id = $1`, [sessionId]);
    await client.query("COMMIT");
    return { updatedTurn: updatedTurnRes.rows[0], nextTurn };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function completeInterviewSession(sessionId, studentProfileId, summaryJson) {
  requireDatabase();
  const result = await pool.query(
    `UPDATE interview_sessions
        SET status = 'COMPLETED',
            summary_json = $3,
            updated_at = NOW()
      WHERE id = $1 AND student_profile_id = $2
      RETURNING *`,
    [sessionId, studentProfileId, JSON.stringify(summaryJson)],
  );
  return result.rows[0] || null;
}
