import { pool } from "../database/client.js";
import { AppError } from "../utils/errors.js";

function requireDatabase() {
  if (!pool) {
    throw new AppError("Chat history is unavailable while the database is not configured.", 503, "DATABASE_UNAVAILABLE");
  }
}

export async function listConversationsForStudent(studentProfileId, { limit = 25, offset = 0 } = {}) {
  requireDatabase();
  const result = await pool.query(
    `SELECT c.id, c.roadmap_node_id, c.title, c.context_type, c.created_at, c.updated_at,
            n.title AS topic_title
       FROM chat_conversations c
       LEFT JOIN roadmap_nodes n ON n.id = c.roadmap_node_id
      WHERE c.student_profile_id = $1
      ORDER BY c.updated_at DESC
      LIMIT $2 OFFSET $3`,
    [studentProfileId, limit, offset],
  );
  return result.rows;
}

export async function createConversation({ studentProfileId, roadmapNodeId = null, title = "New conversation", contextType = "GENERAL" }) {
  requireDatabase();
  const result = await pool.query(
    `INSERT INTO chat_conversations (student_profile_id, roadmap_node_id, title, context_type)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [studentProfileId, roadmapNodeId, String(title).slice(0, 160), String(contextType).slice(0, 40)],
  );
  return result.rows[0];
}

export async function findConversationForStudent(conversationId, studentProfileId) {
  requireDatabase();
  const result = await pool.query(
    `SELECT c.*, n.title AS topic_title, n.description AS topic_description
       FROM chat_conversations c
       LEFT JOIN roadmap_nodes n ON n.id = c.roadmap_node_id
      WHERE c.id = $1 AND c.student_profile_id = $2`,
    [conversationId, studentProfileId],
  );
  return result.rows[0] || null;
}

export async function listMessagesForConversation(conversationId, limit = 50) {
  requireDatabase();
  const result = await pool.query(
    `SELECT id, conversation_id, role, content, metadata_json, created_at
       FROM chat_messages
      WHERE conversation_id = $1
      ORDER BY created_at ASC
      LIMIT $2`,
    [conversationId, limit],
  );
  return result.rows;
}

export async function insertChatMessage({ conversationId, role, content, metadataJson = null }) {
  requireDatabase();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const inserted = await client.query(
      `INSERT INTO chat_messages (conversation_id, role, content, metadata_json)
       VALUES ($1, $2, $3, $4)
       RETURNING id, conversation_id, role, content, metadata_json, created_at`,
      [conversationId, role, content, metadataJson ? JSON.stringify(metadataJson) : null],
    );
    await client.query(
      `UPDATE chat_conversations SET updated_at = NOW() WHERE id = $1`,
      [conversationId],
    );
    await client.query("COMMIT");
    return inserted.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateConversationTitle(conversationId, title) {
  requireDatabase();
  await pool.query(
    `UPDATE chat_conversations SET title = $2, updated_at = NOW() WHERE id = $1`,
    [conversationId, String(title).slice(0, 160)],
  );
}
