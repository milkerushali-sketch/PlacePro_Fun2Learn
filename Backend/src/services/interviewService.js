import { z } from "zod";
import { findRoadmapNodeWithDomain } from "../repositories/assessmentRepository.js";
import {
  completeInterviewSession,
  createInterviewSession,
  findInterviewSessionForStudent,
  listInterviewSessionsForStudent,
  saveTurnEvaluationAndNext,
} from "../repositories/interviewRepository.js";
import { AppError } from "../utils/errors.js";
import {
  buildInterviewEvaluationPrompt,
  buildInterviewFirstQuestionPrompt,
  buildInterviewSummaryPrompt,
} from "./aiPrompts.js";
import { generateStructuredJson } from "./geminiService.js";

const questionZodSchema = z.object({
  questionText: z.string().min(8),
  questionKind: z.string(),
});

const evaluationZodSchema = z.object({
  clarityScore: z.number().min(1).max(5),
  technicalDepthScore: z.number().min(1).max(5),
  structureScore: z.number().min(1).max(5),
  overallRating: z.string(),
  strengths: z.array(z.string()).default([]),
  improvements: z.array(z.string()).default([]),
  feedback: z.string().min(5),
  followUpQuestion: z.string().min(8),
});

const summaryZodSchema = z.object({
  overallSummary: z.string().min(10),
  keyStrengths: z.array(z.string()).default([]),
  priorityImprovements: z.array(z.string()).default([]),
  recommendedNextSteps: z.array(z.string()).default([]),
});

function normalizeKind(raw) {
  const upper = String(raw || "").toUpperCase();
  if (["TECHNICAL", "BEHAVIORAL", "FOLLOW_UP"].includes(upper)) return upper;
  return "TECHNICAL";
}

export async function listStudentInterviews(studentProfileId, options) {
  const rows = await listInterviewSessionsForStudent(studentProfileId, options);
  return rows.map((row) => ({
    id: row.id,
    roadmapNodeId: row.roadmap_node_id,
    topicTitle: row.topic_title || null,
    roleTarget: row.role_target,
    interviewType: row.interview_type,
    difficulty: row.difficulty,
    status: row.status,
    turnCount: row.turn_count,
    answeredCount: row.answered_count,
    summary: row.summary_json || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
}

export async function startMockInterview({
  studentProfileId,
  roadmapNodeId = null,
  roleTarget,
  interviewType = "MIXED",
  difficulty = "MEDIUM",
  requestId = null,
}) {
  let topicTitle = null;
  let validNodeId = null;
  if (roadmapNodeId) {
    const node = await findRoadmapNodeWithDomain(roadmapNodeId);
    if (!node) throw new AppError("Selected roadmap topic was not found.", 404, "NOT_FOUND");
    topicTitle = node.title;
    validNodeId = node.id;
  }

  const { systemInstruction, prompt, responseJsonSchema } = buildInterviewFirstQuestionPrompt({
    roleTarget,
    interviewType,
    difficulty,
    topicTitle,
  });

  const { data } = await generateStructuredJson({
    feature: "mock_interview_start",
    systemInstruction,
    prompt,
    responseJsonSchema,
    zodSchema: questionZodSchema,
    temperature: 0.6,
    maxOutputTokens: 600,
    requestId,
    studentProfileId,
  });

  const created = await createInterviewSession({
    studentProfileId,
    roadmapNodeId: validNodeId,
    roleTarget,
    interviewType,
    difficulty,
    firstQuestionText: data.questionText.trim(),
    firstQuestionKind: normalizeKind(data.questionKind),
  });

  return {
    session: {
      id: created.session.id,
      roadmapNodeId: created.session.roadmap_node_id,
      topicTitle,
      roleTarget: created.session.role_target,
      interviewType: created.session.interview_type,
      difficulty: created.session.difficulty,
      status: created.session.status,
      summary: null,
      createdAt: created.session.created_at,
      aiAssistedLabel: "AI-assisted practice feedback (not an official hiring decision)",
    },
    turns: [
      {
        id: created.firstTurn.id,
        turnOrder: created.firstTurn.turn_order,
        questionText: created.firstTurn.question_text,
        questionKind: created.firstTurn.question_kind,
        studentAnswer: null,
        evaluation: null,
      },
    ],
  };
}

export async function getMockInterviewDetail(sessionId, studentProfileId) {
  const found = await findInterviewSessionForStudent(sessionId, studentProfileId);
  if (!found) throw new AppError("Interview session not found.", 404, "NOT_FOUND");
  const { session, turns } = found;
  return {
    session: {
      id: session.id,
      roadmapNodeId: session.roadmap_node_id,
      topicTitle: session.topic_title || null,
      roleTarget: session.role_target,
      interviewType: session.interview_type,
      difficulty: session.difficulty,
      status: session.status,
      summary: session.summary_json || null,
      createdAt: session.created_at,
      updatedAt: session.updated_at,
      aiAssistedLabel: "AI-assisted practice feedback (not an official hiring decision)",
    },
    turns: turns.map((turn) => ({
      id: turn.id,
      turnOrder: turn.turn_order,
      questionText: turn.question_text,
      questionKind: turn.question_kind,
      studentAnswer: turn.student_answer,
      evaluation: turn.evaluation_json || null,
      answeredAt: turn.answered_at,
    })),
  };
}

export async function submitInterviewAnswer({
  sessionId,
  turnId,
  studentProfileId,
  studentAnswer,
  requestId = null,
}) {
  const found = await findInterviewSessionForStudent(sessionId, studentProfileId);
  if (!found) throw new AppError("Interview session not found.", 404, "NOT_FOUND");
  const { session, turns } = found;
  if (session.status !== "ACTIVE") {
    throw new AppError("This interview session has already been completed.", 409, "INTERVIEW_COMPLETED");
  }

  const targetTurn = turns.find((t) => t.id === turnId);
  if (!targetTurn) throw new AppError("Interview question turn not found.", 404, "NOT_FOUND");
  if (targetTurn.student_answer) {
    throw new AppError("This question has already been answered.", 409, "TURN_ALREADY_ANSWERED");
  }

  const { systemInstruction, prompt, responseJsonSchema } = buildInterviewEvaluationPrompt({
    roleTarget: session.role_target,
    interviewType: session.interview_type,
    difficulty: session.difficulty,
    questionText: targetTurn.question_text,
    studentAnswer,
    turnNumber: targetTurn.turn_order,
  });

  const { data } = await generateStructuredJson({
    feature: "mock_interview_evaluate",
    systemInstruction,
    prompt,
    responseJsonSchema,
    zodSchema: evaluationZodSchema,
    temperature: 0.45,
    maxOutputTokens: 1200,
    requestId,
    studentProfileId,
  });

  const evaluation = {
    clarityScore: Math.round(data.clarityScore * 10) / 10,
    technicalDepthScore: Math.round(data.technicalDepthScore * 10) / 10,
    structureScore: Math.round(data.structureScore * 10) / 10,
    overallRating: data.overallRating,
    strengths: data.strengths,
    improvements: data.improvements,
    feedback: data.feedback,
    aiAssisted: true,
  };

  // Cap auto-follow-ups at 6 turns per session to control latency and cost
  const shouldGenerateFollowUp = turns.length < 6;
  const saved = await saveTurnEvaluationAndNext({
    sessionId,
    turnId,
    studentAnswer,
    evaluationJson: evaluation,
    nextQuestionText: shouldGenerateFollowUp ? data.followUpQuestion.trim() : null,
  });

  return {
    evaluatedTurn: {
      id: saved.updatedTurn.id,
      turnOrder: saved.updatedTurn.turn_order,
      questionText: saved.updatedTurn.question_text,
      questionKind: saved.updatedTurn.question_kind,
      studentAnswer: saved.updatedTurn.student_answer,
      evaluation: saved.updatedTurn.evaluation_json,
      answeredAt: saved.updatedTurn.answered_at,
    },
    nextTurn: saved.nextTurn
      ? {
          id: saved.nextTurn.id,
          turnOrder: saved.nextTurn.turn_order,
          questionText: saved.nextTurn.question_text,
          questionKind: saved.nextTurn.question_kind,
          studentAnswer: null,
          evaluation: null,
        }
      : null,
  };
}

export async function finishMockInterview({ sessionId, studentProfileId, requestId = null }) {
  const found = await findInterviewSessionForStudent(sessionId, studentProfileId);
  if (!found) throw new AppError("Interview session not found.", 404, "NOT_FOUND");
  const { session, turns } = found;
  if (session.status === "COMPLETED") {
    return getMockInterviewDetail(sessionId, studentProfileId);
  }

  const answeredTurns = turns.filter((t) => Boolean(t.student_answer));
  if (answeredTurns.length === 0) {
    throw new AppError("Answer at least one question before completing the interview.", 400, "NO_ANSWERS_SUBMITTED");
  }

  const { systemInstruction, prompt, responseJsonSchema } = buildInterviewSummaryPrompt({
    roleTarget: session.role_target,
    interviewType: session.interview_type,
    turns: answeredTurns,
  });

  const { data } = await generateStructuredJson({
    feature: "mock_interview_summary",
    systemInstruction,
    prompt,
    responseJsonSchema,
    zodSchema: summaryZodSchema,
    temperature: 0.4,
    maxOutputTokens: 1200,
    requestId,
    studentProfileId,
  });

  const summary = {
    ...data,
    aiAssisted: true,
    disclaimer: "AI-assisted practice feedback only — not an official hiring decision.",
    completedTurns: answeredTurns.length,
  };

  await completeInterviewSession(sessionId, studentProfileId, summary);
  return getMockInterviewDetail(sessionId, studentProfileId);
}
