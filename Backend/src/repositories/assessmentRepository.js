import { pool } from "../database/client.js";
import { AppError } from "../utils/errors.js";

function requireDatabase() {
  if (!pool) {
    throw new AppError("Assessment data is unavailable while the database is not configured.", 503, "DATABASE_UNAVAILABLE");
  }
}

export async function findRoadmapNodeWithDomain(nodeId) {
  requireDatabase();
  const result = await pool.query(
    `SELECT n.id, n.parent_id, n.node_type, n.slug, n.title, n.description, n.is_published,
            p.id AS parent_node_id, p.title AS parent_title, p.slug AS parent_slug, p.node_type AS parent_type
       FROM roadmap_nodes n
       LEFT JOIN roadmap_nodes p ON p.id = n.parent_id
      WHERE n.id = $1 AND n.is_published = TRUE`,
    [nodeId],
  );
  return result.rows[0] || null;
}

export async function findExistingContentHashes(roadmapNodeId) {
  requireDatabase();
  const result = await pool.query(
    `SELECT content_hash FROM question_bank WHERE roadmap_node_id = $1`,
    [roadmapNodeId],
  );
  return new Set(result.rows.map((r) => r.content_hash));
}

export async function insertQuestionRecord(q, createdByUserId = null) {
  requireDatabase();
  const result = await pool.query(
    `INSERT INTO question_bank
       (roadmap_node_id, question_type, difficulty, prompt, options_json, correct_answer_json,
        explanation, concept_tags_json, marks, tolerance, content_hash, validation_status,
        validation_issues_json, source, created_by_user_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
     ON CONFLICT (content_hash) DO NOTHING
     RETURNING *`,
    [
      q.roadmapNodeId,
      q.questionType,
      q.difficulty,
      q.prompt,
      q.optionsJson ? JSON.stringify(q.optionsJson) : null,
      JSON.stringify(q.correctAnswerJson),
      q.explanation,
      JSON.stringify(q.conceptTagsJson || []),
      q.marks,
      q.tolerance,
      q.contentHash,
      q.validationStatus,
      q.validationIssuesJson ? JSON.stringify(q.validationIssuesJson) : null,
      q.source || "GEMINI",
      createdByUserId || null,
    ],
  );
  return result.rows[0] || null;
}

export async function listQuestionsAdmin({ status = null, roadmapNodeId = null, limit = 50, offset = 0 }) {
  requireDatabase();
  const conditions = [];
  const params = [];
  if (status) {
    params.push(status);
    conditions.push(`q.validation_status = $${params.length}`);
  }
  if (roadmapNodeId) {
    params.push(roadmapNodeId);
    conditions.push(`q.roadmap_node_id = $${params.length}`);
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  params.push(limit, offset);
  const result = await pool.query(
    `SELECT q.*, n.title AS topic_title
       FROM question_bank q
       JOIN roadmap_nodes n ON n.id = q.roadmap_node_id
      ${where}
      ORDER BY q.created_at DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  return result.rows;
}

export async function updateQuestionValidationStatus(questionId, status) {
  requireDatabase();
  const result = await pool.query(
    `UPDATE question_bank
        SET validation_status = $2, updated_at = NOW()
      WHERE id = $1
      RETURNING *`,
    [questionId, status],
  );
  return result.rows[0] || null;
}

export async function createAssessmentWithQuestions({
  roadmapNodeId,
  title,
  description,
  difficulty = null,
  examMode = "FORMAL",
  timeLimitSeconds = 600,
  negativeMarks = 0,
  passingPercentage = 50,
  proctoringEnabled = false,
  shuffleQuestions = true,
  questionIds = [],
  createdByUserId = null,
}) {
  requireDatabase();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const created = await client.query(
      `INSERT INTO assessments
         (roadmap_node_id, title, description, difficulty, exam_mode, time_limit_seconds, negative_marks, passing_percentage, proctoring_enabled, shuffle_questions, is_published, created_by_user_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,TRUE,$11)
       RETURNING *`,
      [roadmapNodeId, title, description, difficulty, examMode, timeLimitSeconds, negativeMarks, passingPercentage, proctoringEnabled, shuffleQuestions, createdByUserId],
    );
    const assessment = created.rows[0];
    for (let i = 0; i < questionIds.length; i += 1) {
      await client.query(
        `INSERT INTO assessment_questions (assessment_id, question_id, sort_order)
         VALUES ($1,$2,$3)
         ON CONFLICT (assessment_id, question_id) DO NOTHING`,
        [assessment.id, questionIds[i], i],
      );
    }
    await client.query("COMMIT");
    return assessment;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function listPublishedAssessments({ roadmapNodeId = null, limit = 20, offset = 0 }) {
  requireDatabase();
  const params = [];
  let where = "WHERE a.is_published = TRUE AND n.is_published = TRUE";
  if (roadmapNodeId) {
    params.push(roadmapNodeId);
    where += ` AND a.roadmap_node_id = $${params.length}`;
  }
  params.push(limit, offset);
  const result = await pool.query(
    `SELECT a.id, a.roadmap_node_id, a.title, a.description, a.difficulty, a.exam_mode,
            a.time_limit_seconds, a.negative_marks, a.passing_percentage, a.proctoring_enabled,
            a.shuffle_questions, a.created_at,
            n.title AS topic_title, n.slug AS topic_slug,
            COUNT(aq.question_id) FILTER (WHERE q.validation_status = 'APPROVED')::int AS question_count
       FROM assessments a
       JOIN roadmap_nodes n ON n.id = a.roadmap_node_id
       LEFT JOIN assessment_questions aq ON aq.assessment_id = a.id
       LEFT JOIN question_bank q ON q.id = aq.question_id
      ${where}
      GROUP BY a.id, n.title, n.slug
      HAVING COUNT(aq.question_id) FILTER (WHERE q.validation_status = 'APPROVED') > 0
      ORDER BY a.created_at DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  return result.rows;
}

export async function findAssessmentWithApprovedQuestions(assessmentId) {
  requireDatabase();
  const assessmentRes = await pool.query(
    `SELECT a.*, n.title AS topic_title, n.slug AS topic_slug
       FROM assessments a
       JOIN roadmap_nodes n ON n.id = a.roadmap_node_id
      WHERE a.id = $1 AND a.is_published = TRUE`,
    [assessmentId],
  );
  const assessment = assessmentRes.rows[0];
  if (!assessment) return null;

  const questionsRes = await pool.query(
    `SELECT q.*, aq.sort_order
       FROM assessment_questions aq
       JOIN question_bank q ON q.id = aq.question_id
      WHERE aq.assessment_id = $1 AND q.validation_status = 'APPROVED'
      ORDER BY aq.sort_order ASC, q.created_at ASC`,
    [assessmentId],
  );
  return { assessment, questions: questionsRes.rows };
}

export async function createAttemptRecord({
  assessmentId,
  studentProfileId,
  roadmapNodeId,
  questionOrder,
  totalMarks,
  expiresAt,
}) {
  requireDatabase();
  const initialVisited = questionOrder.length > 0 ? [questionOrder[0]] : [];
  const result = await pool.query(
    `INSERT INTO assessment_attempts
       (assessment_id, student_profile_id, roadmap_node_id, question_order_json, visited_question_ids_json, marked_review_ids_json, status, total_marks, expires_at)
     VALUES ($1,$2,$3,$4,$5,'[]'::jsonb,'IN_PROGRESS',$6,$7)
     RETURNING *`,
    [
      assessmentId,
      studentProfileId,
      roadmapNodeId,
      JSON.stringify(questionOrder),
      JSON.stringify(initialVisited),
      totalMarks,
      expiresAt,
    ],
  );
  return result.rows[0];
}

export async function findAttemptForStudent(attemptId, studentProfileId) {
  requireDatabase();
  const result = await pool.query(
    `SELECT at.*, a.title AS assessment_title, a.description AS assessment_description,
            a.difficulty, a.exam_mode, a.time_limit_seconds, a.negative_marks,
            a.passing_percentage, a.proctoring_enabled, n.title AS topic_title
       FROM assessment_attempts at
       JOIN assessments a ON a.id = at.assessment_id
       JOIN roadmap_nodes n ON n.id = at.roadmap_node_id
      WHERE at.id = $1 AND at.student_profile_id = $2`,
    [attemptId, studentProfileId],
  );
  return result.rows[0] || null;
}

export async function recordProctoringConsent(attemptId, studentProfileId) {
  requireDatabase();
  const result = await pool.query(
    `UPDATE assessment_attempts
        SET proctoring_consent_at = COALESCE(proctoring_consent_at, NOW()),
            updated_at = NOW()
      WHERE id = $1 AND student_profile_id = $2 AND status = 'IN_PROGRESS'
      RETURNING proctoring_consent_at`,
    [attemptId, studentProfileId],
  );
  return result.rows[0] || null;
}

export async function appendProctoringEvent(attemptId, studentProfileId, eventsArray) {
  requireDatabase();
  const result = await pool.query(
    `UPDATE assessment_attempts
        SET proctoring_events_json = $3,
            updated_at = NOW()
      WHERE id = $1 AND student_profile_id = $2 AND status = 'IN_PROGRESS'
      RETURNING proctoring_events_json`,
    [attemptId, studentProfileId, JSON.stringify(eventsArray.slice(-50))],
  );
  return result.rows[0] || null;
}

export async function updateAttemptNavigationState({
  attemptId,
  studentProfileId,
  visitedQuestionIds,
  markedReviewIds,
}) {
  requireDatabase();
  const result = await pool.query(
    `UPDATE assessment_attempts
        SET visited_question_ids_json = $3,
            marked_review_ids_json = $4,
            updated_at = NOW()
      WHERE id = $1 AND student_profile_id = $2 AND status = 'IN_PROGRESS'
      RETURNING visited_question_ids_json, marked_review_ids_json`,
    [
      attemptId,
      studentProfileId,
      JSON.stringify(visitedQuestionIds),
      JSON.stringify(markedReviewIds),
    ],
  );
  return result.rows[0] || null;
}

export async function listAttemptsForStudent(studentProfileId, { limit = 20, offset = 0 } = {}) {
  requireDatabase();
  const result = await pool.query(
    `SELECT at.id, at.assessment_id, at.roadmap_node_id, at.status, at.total_marks,
            at.score, at.percentage, at.started_at, at.expires_at, at.submitted_at,
            a.title AS assessment_title, a.difficulty, n.title AS topic_title
       FROM assessment_attempts at
       JOIN assessments a ON a.id = at.assessment_id
       JOIN roadmap_nodes n ON n.id = at.roadmap_node_id
      WHERE at.student_profile_id = $1
      ORDER BY at.started_at DESC
      LIMIT $2 OFFSET $3`,
    [studentProfileId, limit, offset],
  );
  return result.rows;
}

export async function getQuestionsByIds(questionIds) {
  requireDatabase();
  if (!questionIds?.length) return [];
  const result = await pool.query(
    `SELECT * FROM question_bank WHERE id = ANY($1::uuid[])`,
    [questionIds],
  );
  const byId = new Map(result.rows.map((r) => [r.id, r]));
  return questionIds.map((id) => byId.get(id)).filter(Boolean);
}

export async function getAttemptResponses(attemptId) {
  requireDatabase();
  const result = await pool.query(
    `SELECT * FROM assessment_responses WHERE attempt_id = $1`,
    [attemptId],
  );
  return result.rows;
}

export async function upsertAttemptResponse(attemptId, questionId, studentAnswerJson) {
  requireDatabase();
  const result = await pool.query(
    `INSERT INTO assessment_responses (attempt_id, question_id, student_answer_json, answered_at)
     VALUES ($1,$2,$3,NOW())
     ON CONFLICT (attempt_id, question_id) DO UPDATE
       SET student_answer_json = EXCLUDED.student_answer_json,
           answered_at = NOW()
     RETURNING *`,
    [attemptId, questionId, JSON.stringify(studentAnswerJson)],
  );
  return result.rows[0];
}

export async function deleteAttemptResponse(attemptId, questionId) {
  requireDatabase();
  await pool.query(
    `DELETE FROM assessment_responses WHERE attempt_id = $1 AND question_id = $2`,
    [attemptId, questionId],
  );
}

export async function finalizeAttemptSubmission({ attemptId, studentProfileId, status, evaluations, score, percentage }) {
  requireDatabase();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const locked = await client.query(
      `SELECT id, status FROM assessment_attempts WHERE id = $1 AND student_profile_id = $2 FOR UPDATE`,
      [attemptId, studentProfileId],
    );
    if (!locked.rows[0]) {
      await client.query("ROLLBACK");
      return { notFound: true };
    }
    if (locked.rows[0].status !== "IN_PROGRESS") {
      await client.query("ROLLBACK");
      return { alreadySubmitted: true };
    }

    for (const item of evaluations) {
      await client.query(
        `INSERT INTO assessment_responses
           (attempt_id, question_id, student_answer_json, is_correct, marks_awarded, evaluation_method, feedback, evaluated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())
         ON CONFLICT (attempt_id, question_id) DO UPDATE
           SET is_correct = EXCLUDED.is_correct,
               marks_awarded = EXCLUDED.marks_awarded,
               evaluation_method = EXCLUDED.evaluation_method,
               feedback = EXCLUDED.feedback,
               evaluated_at = NOW()`,
        [
          attemptId,
          item.questionId,
          JSON.stringify(item.studentAnswer),
          item.isCorrect,
          item.marksAwarded,
          item.evaluationMethod,
          item.feedback,
        ],
      );
    }

    const updated = await client.query(
      `UPDATE assessment_attempts
          SET status = $2,
              score = $3,
              percentage = $4,
              submitted_at = NOW(),
              updated_at = NOW()
        WHERE id = $1
        RETURNING *`,
      [attemptId, status, score, percentage],
    );
    await client.query("COMMIT");
    return { attempt: updated.rows[0] };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function getStudentAnalyticsRaw(studentProfileId) {
  requireDatabase();
  const attemptsRes = await pool.query(
    `SELECT at.id, at.roadmap_node_id, at.score, at.total_marks, at.percentage,
            at.status, at.submitted_at, n.title AS topic_title, a.title AS assessment_title
       FROM assessment_attempts at
       JOIN roadmap_nodes n ON n.id = at.roadmap_node_id
       JOIN assessments a ON a.id = at.assessment_id
      WHERE at.student_profile_id = $1 AND at.status IN ('SUBMITTED', 'EXPIRED')
      ORDER BY at.submitted_at DESC`,
    [studentProfileId],
  );

  const responsesRes = await pool.query(
    `SELECT r.is_correct, r.marks_awarded, q.marks, q.concept_tags_json, q.roadmap_node_id,
            n.title AS topic_title, r.answered_at
       FROM assessment_responses r
       JOIN assessment_attempts at ON at.id = r.attempt_id
       JOIN question_bank q ON q.id = r.question_id
       JOIN roadmap_nodes n ON n.id = q.roadmap_node_id
      WHERE at.student_profile_id = $1 AND at.status IN ('SUBMITTED', 'EXPIRED')`,
    [studentProfileId],
  );

  return { attempts: attemptsRes.rows, responses: responsesRes.rows };
}
