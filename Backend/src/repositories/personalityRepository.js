import { pool } from "../database/client.js";
import { AppError } from "../utils/errors.js";

function requireDatabase() {
  if (!pool) throw new AppError("Personality learning data is unavailable while the database is not configured.", 503, "DATABASE_UNAVAILABLE");
}

async function withTransaction(callback) {
  requireDatabase();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function listPersonalityTopics(studentProfileId = null) {
  requireDatabase();
  const result = await pool.query(
    `SELECT node.id, node.slug, node.title, node.sort_order, topic.overview_json,
            COUNT(lesson.id)::int AS lesson_count,
            COUNT(progress.id) FILTER (WHERE progress.status = 'COMPLETED')::int AS completed_lessons
       FROM roadmap_nodes node
       JOIN roadmap_nodes category ON category.id = node.parent_id AND category.slug = 'personality'
       JOIN learning_topics topic ON topic.roadmap_node_id = node.id AND topic.is_published = TRUE
       LEFT JOIN learning_lessons lesson ON lesson.learning_topic_id = topic.id AND lesson.is_published = TRUE
       LEFT JOIN learning_lesson_progress progress
         ON progress.learning_lesson_id = lesson.id AND progress.student_profile_id = $1
      WHERE node.node_type = 'TOPIC' AND node.is_published = TRUE
      GROUP BY node.id, topic.overview_json
      ORDER BY node.sort_order ASC, node.title ASC`,
    [studentProfileId],
  );
  return result.rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    sortOrder: row.sort_order,
    overview: row.overview_json,
    lessonCount: row.lesson_count,
    completedLessons: row.completed_lessons,
  }));
}

export async function getPersonalityTopic(topicSlug, studentProfileId = null) {
  requireDatabase();
  const topicResult = await pool.query(
    `SELECT node.id, node.slug, node.title, topic.id AS learning_topic_id, topic.overview_json
       FROM roadmap_nodes node
       JOIN roadmap_nodes category ON category.id = node.parent_id AND category.slug = 'personality'
       JOIN learning_topics topic ON topic.roadmap_node_id = node.id AND topic.is_published = TRUE
      WHERE node.slug = $1 AND node.node_type = 'TOPIC' AND node.is_published = TRUE`,
    [topicSlug],
  );
  const topic = topicResult.rows[0];
  if (!topic) return null;

  const lessonResult = await pool.query(
    `SELECT lesson.id, lesson.slug, lesson.title, lesson.sort_order, lesson.content_json,
            progress.id AS progress_id, progress.status, progress.last_position,
            progress.activity_completed_at, progress.completed_at, progress.updated_at
       FROM learning_lessons lesson
       LEFT JOIN learning_lesson_progress progress
         ON progress.learning_lesson_id = lesson.id AND progress.student_profile_id = $2
      WHERE lesson.learning_topic_id = $1 AND lesson.is_published = TRUE
      ORDER BY lesson.sort_order ASC, lesson.title ASC`,
    [topic.learning_topic_id, studentProfileId],
  );

  return {
    id: topic.id,
    slug: topic.slug,
    title: topic.title,
    overview: topic.overview_json,
    lessons: lessonResult.rows.map((lesson) => ({
      id: lesson.id,
      slug: lesson.slug,
      title: lesson.title,
      sortOrder: lesson.sort_order,
      content: lesson.content_json,
      progress: lesson.progress_id ? {
        status: lesson.status,
        lastPosition: lesson.last_position,
        activityCompletedAt: lesson.activity_completed_at,
        completedAt: lesson.completed_at,
        updatedAt: lesson.updated_at,
      } : null,
    })),
  };
}

export async function findPersonalityLesson(topicSlug, lessonSlug) {
  requireDatabase();
  const result = await pool.query(
    `SELECT lesson.id, lesson.learning_topic_id, topic.roadmap_node_id, lesson.evaluation_json
       FROM learning_lessons lesson
       JOIN learning_topics topic ON topic.id = lesson.learning_topic_id AND topic.is_published = TRUE
       JOIN roadmap_nodes node ON node.id = topic.roadmap_node_id AND node.is_published = TRUE
       JOIN roadmap_nodes category ON category.id = node.parent_id AND category.slug = 'personality'
      WHERE node.slug = $1 AND lesson.slug = $2
        AND node.node_type = 'TOPIC' AND lesson.is_published = TRUE`,
    [topicSlug, lessonSlug],
  );
  return result.rows[0] || null;
}

export async function saveLessonPosition({ studentProfileId, lessonId, roadmapNodeId, lastPosition }) {
  return withTransaction(async (client) => {
    const result = await client.query(
      `INSERT INTO learning_lesson_progress
         (student_profile_id, learning_lesson_id, status, last_position)
       VALUES ($1, $2, 'IN_PROGRESS', $3)
       ON CONFLICT (student_profile_id, learning_lesson_id) DO UPDATE
         SET last_position = EXCLUDED.last_position,
             status = CASE WHEN learning_lesson_progress.status = 'COMPLETED'
                           THEN 'COMPLETED'::roadmap_progress_status ELSE 'IN_PROGRESS'::roadmap_progress_status END,
             updated_at = NOW()
       RETURNING status, last_position, activity_completed_at, completed_at, updated_at`,
      [studentProfileId, lessonId, lastPosition],
    );
    await client.query(
      `INSERT INTO roadmap_progress (student_profile_id, roadmap_node_id, status)
       VALUES ($1, $2, 'IN_PROGRESS')
       ON CONFLICT (student_profile_id, roadmap_node_id) DO NOTHING`,
      [studentProfileId, roadmapNodeId],
    );
    return result.rows[0];
  });
}

export async function recordLessonActivity({ studentProfileId, lessonId, roadmapNodeId, isCorrect }) {
  return withTransaction(async (client) => {
    const result = await client.query(
      `INSERT INTO learning_lesson_progress
         (student_profile_id, learning_lesson_id, status, activity_completed_at)
       VALUES ($1, $2, 'IN_PROGRESS', CASE WHEN $3 THEN NOW() ELSE NULL END)
       ON CONFLICT (student_profile_id, learning_lesson_id) DO UPDATE
         SET activity_completed_at = CASE
               WHEN $3 THEN COALESCE(learning_lesson_progress.activity_completed_at, NOW())
               ELSE learning_lesson_progress.activity_completed_at
             END,
             updated_at = NOW()
       RETURNING status, last_position, activity_completed_at, completed_at, updated_at`,
      [studentProfileId, lessonId, isCorrect],
    );
    await client.query(
      `INSERT INTO roadmap_progress (student_profile_id, roadmap_node_id, status)
       VALUES ($1, $2, 'IN_PROGRESS')
       ON CONFLICT (student_profile_id, roadmap_node_id) DO NOTHING`,
      [studentProfileId, roadmapNodeId],
    );
    return result.rows[0];
  });
}

export async function completeLesson({ studentProfileId, lesson }) {
  return withTransaction(async (client) => {
    const lessonProgress = await client.query(
      `UPDATE learning_lesson_progress
          SET status = 'COMPLETED', completed_at = COALESCE(completed_at, NOW()), updated_at = NOW()
        WHERE student_profile_id = $1 AND learning_lesson_id = $2
          AND activity_completed_at IS NOT NULL AND last_position >= 80
        RETURNING status, last_position, activity_completed_at, completed_at, updated_at`,
      [studentProfileId, lesson.id],
    );
    if (!lessonProgress.rows[0]) {
      throw new AppError(
        "Review at least 80% of the lesson and complete its activity before marking it complete.",
        409,
        "LESSON_COMPLETION_REQUIREMENTS_NOT_MET",
      );
    }

    const counts = await client.query(
      `SELECT COUNT(lesson.id)::int AS total_lessons,
              COUNT(progress.id) FILTER (WHERE progress.status = 'COMPLETED')::int AS completed_lessons
         FROM learning_lessons lesson
         LEFT JOIN learning_lesson_progress progress
           ON progress.learning_lesson_id = lesson.id AND progress.student_profile_id = $1
        WHERE lesson.learning_topic_id = $2 AND lesson.is_published = TRUE`,
      [studentProfileId, lesson.learning_topic_id],
    );
    const totalLessons = counts.rows[0].total_lessons;
    const completedLessons = counts.rows[0].completed_lessons;
    const topicStatus = totalLessons > 0 && completedLessons === totalLessons ? "COMPLETED" : "IN_PROGRESS";

    await client.query(
      `INSERT INTO roadmap_progress (student_profile_id, roadmap_node_id, status, completed_at)
       VALUES ($1, $2, $3::roadmap_progress_status, CASE WHEN $3::text = 'COMPLETED' THEN NOW() ELSE NULL END)
       ON CONFLICT (student_profile_id, roadmap_node_id) DO UPDATE
         SET status = EXCLUDED.status,
             completed_at = EXCLUDED.completed_at,
             updated_at = NOW()`,
      [studentProfileId, lesson.roadmap_node_id, topicStatus],
    );

    return {
      lessonProgress: lessonProgress.rows[0],
      topicProgress: { status: topicStatus, completedLessons, totalLessons },
    };
  });
}

export async function listPersonalityLearningHistory(studentProfileId) {
  requireDatabase();
  const result = await pool.query(
    `SELECT node.slug AS topic_slug, node.title AS topic_title,
            lesson.slug AS lesson_slug, lesson.title AS lesson_title,
            progress.status, progress.last_position, progress.activity_completed_at,
            progress.completed_at, progress.updated_at
       FROM learning_lesson_progress progress
       JOIN learning_lessons lesson ON lesson.id = progress.learning_lesson_id
       JOIN learning_topics topic ON topic.id = lesson.learning_topic_id
       JOIN roadmap_nodes node ON node.id = topic.roadmap_node_id
      WHERE progress.student_profile_id = $1 AND node.is_published = TRUE
      ORDER BY progress.updated_at DESC, node.sort_order, lesson.sort_order`,
    [studentProfileId],
  );
  return result.rows.map((row) => ({
    topic: { slug: row.topic_slug, title: row.topic_title },
    lesson: { slug: row.lesson_slug, title: row.lesson_title },
    status: row.status,
    lastPosition: row.last_position,
    activityCompletedAt: row.activity_completed_at,
    completedAt: row.completed_at,
    updatedAt: row.updated_at,
  }));
}
