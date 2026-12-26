import { z } from "zod";
import {
  appendProctoringEvent,
  createAssessmentWithQuestions,
  createAttemptRecord,
  deleteAttemptResponse,
  finalizeAttemptSubmission,
  findAssessmentWithApprovedQuestions,
  findAttemptForStudent,
  findExistingContentHashes,
  findRoadmapNodeWithDomain,
  getAttemptResponses,
  getQuestionsByIds,
  insertQuestionRecord,
  listAttemptsForStudent,
  listPublishedAssessments,
  recordProctoringConsent,
  updateAttemptNavigationState,
  upsertAttemptResponse,
} from "../repositories/assessmentRepository.js";
import { AppError } from "../utils/errors.js";
import { buildQuestionGenerationPrompt } from "./aiPrompts.js";
import {
  evaluateObjectiveResponse,
  formatQuestionForReview,
  isEmptyAnswer,
  sanitizeQuestionForAttempt,
} from "./evaluationService.js";
import { generateStructuredJson } from "./geminiService.js";
import { validateGeneratedQuestion } from "./questionValidationService.js";

const geminiQuestionsEnvelopeSchema = z.object({
  questions: z.array(z.object({
    questionType: z.string(),
    difficulty: z.string(),
    prompt: z.string(),
    options: z.array(z.object({ id: z.string(), label: z.string() })).optional(),
    correctAnswer: z.string(),
    tolerance: z.number().optional(),
    explanation: z.string(),
    conceptTags: z.array(z.string()).default([]),
    marks: z.number().default(1),
  })).min(1),
});

function shuffleArray(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function generateValidatedAssessment({
  roadmapNodeId,
  difficulty = "MEDIUM",
  examMode = "FORMAL",
  questionTypes = ["SINGLE_MCQ"],
  count = 5,
  timeLimitSeconds = 600,
  negativeMarks = 0,
  passingPercentage = 50,
  proctoringEnabled = false,
  createdByUserId = null,
  studentProfileId = null,
  requestId = null,
}) {
  const node = await findRoadmapNodeWithDomain(roadmapNodeId);
  if (!node) {
    throw new AppError("The selected roadmap topic was not found.", 404, "NOT_FOUND");
  }

  const existingHashes = await findExistingContentHashes(roadmapNodeId);
  const { systemInstruction, prompt, responseJsonSchema } = buildQuestionGenerationPrompt({
    domainTitle: node.parent_title || "Learning Domains",
    topicTitle: node.title,
    difficulty,
    questionTypes,
    count,
  });

  const { data } = await generateStructuredJson({
    feature: "question_generation",
    systemInstruction,
    prompt,
    responseJsonSchema,
    zodSchema: geminiQuestionsEnvelopeSchema,
    temperature: 0.45,
    maxOutputTokens: 6000,
    requestId,
    studentProfileId,
  });

  const seenInBatch = new Set(existingHashes);
  const approvedIds = [];
  let needsReviewCount = 0;
  let rejectedCount = 0;

  for (const rawQuestion of data.questions) {
    const validation = validateGeneratedQuestion({
      raw: rawQuestion,
      roadmapNodeId,
      existingHashes: seenInBatch,
      expectedDifficulty: difficulty,
    });

    if (validation.normalized?.contentHash) {
      seenInBatch.add(validation.normalized.contentHash);
    }

    if (validation.validationStatus === "REJECTED") {
      rejectedCount += 1;
      if (validation.normalized) {
        await insertQuestionRecord(validation.normalized, createdByUserId);
      }
      continue;
    }

    const inserted = await insertQuestionRecord(validation.normalized, createdByUserId);
    if (!inserted) {
      rejectedCount += 1;
      continue;
    }

    if (validation.validationStatus === "APPROVED") {
      approvedIds.push(inserted.id);
    } else {
      needsReviewCount += 1;
    }
  }

  if (approvedIds.length === 0) {
    return {
      assessment: null,
      validationSummary: {
        generated: data.questions.length,
        approved: 0,
        needsReview: needsReviewCount,
        rejected: rejectedCount,
      },
      message: "No generated questions passed automatic approval. Items requiring manual review have been queued.",
    };
  }

  const effectiveTimeLimit = examMode === "PRACTICE" ? null : timeLimitSeconds;
  const effectiveNegative = examMode === "PRACTICE" ? 0 : negativeMarks;
  const effectiveProctoring = examMode === "FORMAL" ? Boolean(proctoringEnabled) : false;

  const assessment = await createAssessmentWithQuestions({
    roadmapNodeId,
    title: `${node.title} — ${difficulty.charAt(0) + difficulty.slice(1).toLowerCase()} ${examMode === "PRACTICE" ? "Practice Quiz" : "Examination"}`,
    description: `Auto-validated ${examMode === "PRACTICE" ? "practice quiz" : "timed examination"} covering ${node.title}.`,
    difficulty,
    examMode,
    timeLimitSeconds: effectiveTimeLimit,
    negativeMarks: effectiveNegative,
    passingPercentage,
    proctoringEnabled: effectiveProctoring,
    shuffleQuestions: true,
    questionIds: approvedIds,
    createdByUserId,
  });

  return {
    assessment: {
      id: assessment.id,
      roadmapNodeId: assessment.roadmap_node_id,
      title: assessment.title,
      description: assessment.description,
      difficulty: assessment.difficulty,
      examMode: assessment.exam_mode,
      timeLimitSeconds: assessment.time_limit_seconds,
      negativeMarks: Number(assessment.negative_marks || 0),
      passingPercentage: Number(assessment.passing_percentage || 50),
      proctoringEnabled: Boolean(assessment.proctoring_enabled),
      questionCount: approvedIds.length,
      topicTitle: node.title,
    },
    validationSummary: {
      generated: data.questions.length,
      approved: approvedIds.length,
      needsReview: needsReviewCount,
      rejected: rejectedCount,
    },
  };
}

export async function getPublishedAssessmentsList({ roadmapNodeId = null, limit = 20, offset = 0 }) {
  const rows = await listPublishedAssessments({ roadmapNodeId, limit, offset });
  return rows.map((row) => ({
    id: row.id,
    roadmapNodeId: row.roadmap_node_id,
    topicTitle: row.topic_title,
    topicSlug: row.topic_slug,
    title: row.title,
    description: row.description,
    difficulty: row.difficulty,
    examMode: row.exam_mode || "FORMAL",
    timeLimitSeconds: row.time_limit_seconds,
    negativeMarks: Number(row.negative_marks || 0),
    passingPercentage: Number(row.passing_percentage || 50),
    proctoringEnabled: Boolean(row.proctoring_enabled),
    questionCount: row.question_count,
    createdAt: row.created_at,
  }));
}

export async function getAssessmentMetadata(assessmentId) {
  const found = await findAssessmentWithApprovedQuestions(assessmentId);
  if (!found) throw new AppError("Assessment not found.", 404, "NOT_FOUND");
  const { assessment, questions } = found;
  const totalMarks = questions.reduce((sum, q) => sum + Number(q.marks || 1), 0);
  return {
    id: assessment.id,
    roadmapNodeId: assessment.roadmap_node_id,
    topicTitle: assessment.topic_title,
    title: assessment.title,
    description: assessment.description,
    difficulty: assessment.difficulty,
    timeLimitSeconds: assessment.time_limit_seconds,
    negativeMarks: Number(assessment.negative_marks || 0),
    questionCount: questions.length,
    totalMarks,
  };
}

export async function startAssessmentAttempt(assessmentId, studentProfileId) {
  const found = await findAssessmentWithApprovedQuestions(assessmentId);
  if (!found || found.questions.length === 0) {
    throw new AppError("This assessment is not available.", 404, "NOT_FOUND");
  }
  const { assessment, questions } = found;
  const orderedQuestions = assessment.shuffle_questions ? shuffleArray(questions) : questions;
  const questionOrder = orderedQuestions.map((q) => q.id);
  const totalMarks = orderedQuestions.reduce((sum, q) => sum + Number(q.marks || 1), 0);
  const negativeMarks = Number(assessment.negative_marks || 0);
  const expiresAt = assessment.time_limit_seconds
    ? new Date(Date.now() + assessment.time_limit_seconds * 1000)
    : null;

  const attempt = await createAttemptRecord({
    assessmentId: assessment.id,
    studentProfileId,
    roadmapNodeId: assessment.roadmap_node_id,
    questionOrder,
    totalMarks,
    expiresAt,
  });

  return {
    attempt: {
      id: attempt.id,
      assessmentId: attempt.assessment_id,
      assessmentTitle: assessment.title,
      topicTitle: assessment.topic_title,
      difficulty: assessment.difficulty,
      examMode: assessment.exam_mode || "FORMAL",
      proctoringEnabled: Boolean(assessment.proctoring_enabled),
      proctoringConsentAt: null,
      proctoringEvents: [],
      passingPercentage: Number(assessment.passing_percentage || 50),
      status: attempt.status,
      totalMarks: Number(attempt.total_marks),
      negativeMarks,
      visitedQuestionIds: questionOrder.length > 0 ? [questionOrder[0]] : [],
      markedReviewIds: [],
      startedAt: attempt.started_at,
      expiresAt: attempt.expires_at,
    },
    questions: orderedQuestions.map((q) => sanitizeQuestionForAttempt(q, negativeMarks)),
    responses: {},
  };
}

export async function recordAttemptProctoringConsent(attemptId, studentProfileId) {
  const attempt = await findAttemptForStudent(attemptId, studentProfileId);
  if (!attempt) throw new AppError("Assessment attempt not found.", 404, "NOT_FOUND");
  if (attempt.status !== "IN_PROGRESS") {
    throw new AppError("This assessment attempt has already been submitted.", 409, "ATTEMPT_LOCKED");
  }
  const updated = await recordProctoringConsent(attemptId, studentProfileId);
  return { proctoringConsentAt: updated?.proctoring_consent_at || null };
}

export async function recordAttemptProctoringEvent({ attemptId, studentProfileId, eventType, detail = "" }) {
  const attempt = await findAttemptForStudent(attemptId, studentProfileId);
  if (!attempt) throw new AppError("Assessment attempt not found.", 404, "NOT_FOUND");
  if (attempt.status !== "IN_PROGRESS") {
    throw new AppError("This assessment attempt has already been submitted.", 409, "ATTEMPT_LOCKED");
  }
  const currentEvents = Array.isArray(attempt.proctoring_events_json) ? attempt.proctoring_events_json : [];
  const nextEvents = [
    ...currentEvents,
    {
      type: eventType,
      detail: String(detail || "").slice(0, 160),
      timestamp: new Date().toISOString(),
    },
  ];
  const updated = await appendProctoringEvent(attemptId, studentProfileId, nextEvents);
  return { proctoringEvents: updated?.proctoring_events_json || nextEvents };
}

export async function saveAttemptAnswer({ attemptId, questionId, studentProfileId, answer }) {
  const attempt = await findAttemptForStudent(attemptId, studentProfileId);
  if (!attempt) throw new AppError("Assessment attempt not found.", 404, "NOT_FOUND");
  if (attempt.status !== "IN_PROGRESS") {
    throw new AppError("This assessment attempt has already been submitted.", 409, "ATTEMPT_LOCKED");
  }

  if (attempt.expires_at && new Date(attempt.expires_at).getTime() <= Date.now()) {
    await submitAssessmentAttempt(attemptId, studentProfileId, { expired: true });
    throw new AppError("Time has expired and your attempt was submitted automatically.", 409, "ATTEMPT_EXPIRED");
  }

  const questionOrder = Array.isArray(attempt.question_order_json) ? attempt.question_order_json : [];
  if (!questionOrder.includes(questionId)) {
    throw new AppError("This question does not belong to the active attempt.", 400, "INVALID_QUESTION");
  }

  if (isEmptyAnswer(answer)) {
    await deleteAttemptResponse(attemptId, questionId);
    return {
      questionId,
      studentAnswer: null,
      cleared: true,
      answeredAt: null,
    };
  }

  const saved = await upsertAttemptResponse(attemptId, questionId, answer);
  return {
    questionId: saved.question_id,
    studentAnswer: saved.student_answer_json,
    cleared: false,
    answeredAt: saved.answered_at,
  };
}

export async function clearAttemptAnswer({ attemptId, questionId, studentProfileId }) {
  return saveAttemptAnswer({ attemptId, questionId, studentProfileId, answer: null });
}

export async function saveAttemptNavigationState({
  attemptId,
  studentProfileId,
  visitedQuestionId = null,
  markedForReviewQuestionId = null,
  markedForReview = null,
}) {
  const attempt = await findAttemptForStudent(attemptId, studentProfileId);
  if (!attempt) throw new AppError("Assessment attempt not found.", 404, "NOT_FOUND");
  if (attempt.status !== "IN_PROGRESS") {
    throw new AppError("This assessment attempt has already been submitted.", 409, "ATTEMPT_LOCKED");
  }

  const questionOrder = Array.isArray(attempt.question_order_json) ? attempt.question_order_json : [];
  const visitedSet = new Set(Array.isArray(attempt.visited_question_ids_json) ? attempt.visited_question_ids_json : []);
  const markedSet = new Set(Array.isArray(attempt.marked_review_ids_json) ? attempt.marked_review_ids_json : []);

  if (visitedQuestionId) {
    if (!questionOrder.includes(visitedQuestionId)) {
      throw new AppError("This question does not belong to the active attempt.", 400, "INVALID_QUESTION");
    }
    visitedSet.add(visitedQuestionId);
  }

  if (markedForReviewQuestionId) {
    if (!questionOrder.includes(markedForReviewQuestionId)) {
      throw new AppError("This question does not belong to the active attempt.", 400, "INVALID_QUESTION");
    }
    visitedSet.add(markedForReviewQuestionId);
    if (markedForReview === true) markedSet.add(markedForReviewQuestionId);
    else if (markedForReview === false) markedSet.delete(markedForReviewQuestionId);
  }

  const updated = await updateAttemptNavigationState({
    attemptId,
    studentProfileId,
    visitedQuestionIds: [...visitedSet],
    markedReviewIds: [...markedSet],
  });

  return {
    visitedQuestionIds: updated?.visited_question_ids_json || [...visitedSet],
    markedReviewIds: updated?.marked_review_ids_json || [...markedSet],
  };
}

export async function submitAssessmentAttempt(attemptId, studentProfileId, { expired = false } = {}) {
  const attempt = await findAttemptForStudent(attemptId, studentProfileId);
  if (!attempt) throw new AppError("Assessment attempt not found.", 404, "NOT_FOUND");
  if (attempt.status !== "IN_PROGRESS") {
    throw new AppError("This assessment attempt has already been submitted.", 409, "ATTEMPT_ALREADY_SUBMITTED");
  }

  const questionOrder = Array.isArray(attempt.question_order_json) ? attempt.question_order_json : [];
  const questions = await getQuestionsByIds(questionOrder);
  const savedResponses = await getAttemptResponses(attemptId);
  const responseByQid = new Map(savedResponses.map((r) => [r.question_id, r]));
  const negativeMarks = Number(attempt.negative_marks || 0);

  let rawScore = 0;
  let totalMarks = 0;
  const evaluations = questions.map((question) => {
    const saved = responseByQid.get(question.id);
    const studentAnswer = saved ? saved.student_answer_json : null;
    const evalResult = evaluateObjectiveResponse(question, studentAnswer, { negativeMarks });
    totalMarks += Number(question.marks || 1);
    rawScore += Number(evalResult.marksAwarded || 0);
    return {
      questionId: question.id,
      studentAnswer,
      isCorrect: evalResult.isCorrect,
      marksAwarded: evalResult.marksAwarded,
      evaluationMethod: evalResult.evaluationMethod,
      feedback: evalResult.feedback,
    };
  });

  const score = Math.max(0, Math.round((rawScore + Number.EPSILON) * 100) / 100);
  const percentage = totalMarks > 0 ? Math.max(0, Math.round((score / totalMarks) * 100)) : 0;
  const isTimeExpired = expired || Boolean(attempt.expires_at && new Date(attempt.expires_at).getTime() <= Date.now());
  const finalStatus = isTimeExpired ? "EXPIRED" : "SUBMITTED";

  const finalized = await finalizeAttemptSubmission({
    attemptId,
    studentProfileId,
    status: finalStatus,
    evaluations,
    score,
    percentage,
  });

  if (finalized.notFound) throw new AppError("Assessment attempt not found.", 404, "NOT_FOUND");
  if (finalized.alreadySubmitted) {
    throw new AppError("This assessment attempt has already been submitted.", 409, "ATTEMPT_ALREADY_SUBMITTED");
  }

  return getAttemptDetails(attemptId, studentProfileId);
}

export async function getAttemptDetails(attemptId, studentProfileId) {
  const attempt = await findAttemptForStudent(attemptId, studentProfileId);
  if (!attempt) throw new AppError("Assessment attempt not found.", 404, "NOT_FOUND");

  const questionOrder = Array.isArray(attempt.question_order_json) ? attempt.question_order_json : [];
  const questions = await getQuestionsByIds(questionOrder);
  const responses = await getAttemptResponses(attemptId);
  const responseByQid = new Map(responses.map((r) => [r.question_id, r]));
  const negativeMarks = Number(attempt.negative_marks || 0);

  const isCompleted = attempt.status === "SUBMITTED" || attempt.status === "EXPIRED";

  return {
    attempt: {
      id: attempt.id,
      assessmentId: attempt.assessment_id,
      assessmentTitle: attempt.assessment_title,
      topicTitle: attempt.topic_title,
      roadmapNodeId: attempt.roadmap_node_id,
      difficulty: attempt.difficulty,
      examMode: attempt.exam_mode || "FORMAL",
      proctoringEnabled: Boolean(attempt.proctoring_enabled),
      proctoringConsentAt: attempt.proctoring_consent_at || null,
      proctoringEvents: Array.isArray(attempt.proctoring_events_json) ? attempt.proctoring_events_json : [],
      passingPercentage: Number(attempt.passing_percentage || 50),
      status: attempt.status,
      totalMarks: Number(attempt.total_marks || 0),
      negativeMarks,
      visitedQuestionIds: Array.isArray(attempt.visited_question_ids_json) ? attempt.visited_question_ids_json : [],
      markedReviewIds: Array.isArray(attempt.marked_review_ids_json) ? attempt.marked_review_ids_json : [],
      score: isCompleted ? Number(attempt.score || 0) : null,
      percentage: isCompleted ? Number(attempt.percentage || 0) : null,
      startedAt: attempt.started_at,
      expiresAt: attempt.expires_at,
      submittedAt: attempt.submitted_at,
    },
    questions: isCompleted
      ? questions.map((q) => formatQuestionForReview(q, responseByQid.get(q.id), negativeMarks))
      : questions.map((q) => sanitizeQuestionForAttempt(q, negativeMarks)),
    responses: Object.fromEntries(responses.map((r) => [r.question_id, r.student_answer_json])),
  };
}

export async function getStudentAttemptHistory(studentProfileId, { limit = 20, offset = 0 } = {}) {
  const rows = await listAttemptsForStudent(studentProfileId, { limit, offset });
  return rows.map((row) => ({
    id: row.id,
    assessmentId: row.assessment_id,
    assessmentTitle: row.assessment_title,
    roadmapNodeId: row.roadmap_node_id,
    topicTitle: row.topic_title,
    difficulty: row.difficulty,
    status: row.status,
    totalMarks: Number(row.total_marks || 0),
    score: row.score !== null ? Number(row.score) : null,
    percentage: row.percentage !== null ? Number(row.percentage) : null,
    startedAt: row.started_at,
    submittedAt: row.submitted_at,
  }));
}
