import { Type } from "@google/genai";
import { wrapUntrustedInput } from "./geminiService.js";

/* =========================================================================
   1. Question Bank Generation
   ========================================================================= */

export const QUESTION_GENERATION_JSON_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          questionType: {
            type: Type.STRING,
            description: "One of: SINGLE_MCQ, MULTIPLE_SELECT, TRUE_FALSE, FILL_BLANK, NUMERICAL, CONCEPTUAL, SCENARIO, CODING",
          },
          difficulty: {
            type: Type.STRING,
            description: "One of: EASY, MEDIUM, HARD",
          },
          prompt: {
            type: Type.STRING,
            description: "Clear, original, unambiguous question statement.",
          },
          options: {
            type: Type.ARRAY,
            description: "Required for SINGLE_MCQ, MULTIPLE_SELECT, and option-based SCENARIO questions. Omit or empty for others.",
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                label: { type: Type.STRING },
              },
              required: ["id", "label"],
            },
          },
          correctAnswer: {
            type: Type.STRING,
            description: "JSON-encoded answer: for SINGLE_MCQ/SCENARIO option id string (e.g. '\"b\"'); for MULTIPLE_SELECT JSON array of ids (e.g. '[\"a\",\"c\"]'); for TRUE_FALSE 'true' or 'false'; for FILL_BLANK JSON array of accepted strings; for NUMERICAL number string (e.g. '42.5'); for CONCEPTUAL/CODING JSON object with rubric or starter notes.",
          },
          tolerance: {
            type: Type.NUMBER,
            description: "Optional numeric tolerance for NUMERICAL questions.",
          },
          explanation: {
            type: Type.STRING,
            description: "Clear step-by-step explanation of why the correct answer is right.",
          },
          conceptTags: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          marks: {
            type: Type.NUMBER,
          },
        },
        required: ["questionType", "difficulty", "prompt", "correctAnswer", "explanation", "conceptTags", "marks"],
      },
    },
  },
  required: ["questions"],
};

export function buildQuestionGenerationPrompt({
  domainTitle,
  topicTitle,
  objectives = [],
  difficulty = "MEDIUM",
  questionTypes = ["SINGLE_MCQ"],
  count = 5,
}) {
  const systemInstruction = [
    "You are an expert educational assessment author for Fun2Learn by PlacePro.",
    "Generate original, accurate, unambiguous, placement-preparation assessment questions.",
    "Every objective question must have exactly one verifiable answer (or exact set for MULTIPLE_SELECT).",
    "For SINGLE_MCQ and MULTIPLE_SELECT provide 4 distinct options with ids 'a', 'b', 'c', 'd'.",
    "Avoid trick wording, cultural bias, ambiguous phrasing, or duplicate concepts.",
    "Encode correctAnswer as valid JSON text inside the string field.",
    "Provide clear, educational explanations.",
  ].join(" ");

  const objectivesText = objectives.length > 0
    ? `Learning objectives:\n${objectives.map((o) => `- ${o}`).join("\n")}`
    : "Align questions with core placement-readiness fundamentals for this topic.";

  const prompt = [
    `Generate ${count} original assessment questions.`,
    `Domain: ${domainTitle || "General"}`,
    `Topic: ${topicTitle}`,
    `Target difficulty: ${difficulty}`,
    `Allowed question types: ${questionTypes.join(", ")}`,
    objectivesText,
    "Ensure every question tests meaningful understanding and has a concise, accurate explanation.",
  ].join("\n\n");

  return { systemInstruction, prompt, responseJsonSchema: QUESTION_GENERATION_JSON_SCHEMA };
}

/* =========================================================================
   2. AI Learning Chatbot / Assistant
   ========================================================================= */

export function buildChatbotSystemPrompt({ topicContext = null, analyticsContext = null } = {}) {
  const sections = [
    "You are a concise, encouraging, accurate tutor for university students preparing for campus placements.",
    "Explain programming, aptitude, communication, personality, and interview concepts step-by-step using beginner-friendly language when appropriate.",
    "Use short paragraphs, bullet points, or clean code snippets only when helpful.",
    "If you are asked for something outside your verified context (such as a student's hidden test cases, official grades, or company hiring decisions), clearly state that you cannot provide that.",
  ];

  if (topicContext) {
    sections.push(
      `Current student topic context:\n${wrapUntrustedInput("untrusted_content", `Domain: ${topicContext.domainTitle || "Unknown"}\nTopic: ${topicContext.title}\nDescription: ${topicContext.description || ""}`)}`,
    );
  }

  if (analyticsContext && analyticsContext.totalAttempts > 0) {
    const weakList = analyticsContext.weakTopics?.slice(0, 3).map((t) => `${t.topicTitle} (${t.averagePercentage}%)`).join(", ") || "None identified";
    const strongList = analyticsContext.strongTopics?.slice(0, 3).map((t) => `${t.topicTitle} (${t.averagePercentage}%)`).join(", ") || "None yet";
    sections.push(
      `Verified student performance summary (use only to personalize advice; never invent numbers):\nCompleted attempts: ${analyticsContext.totalAttempts}\nOverall average: ${analyticsContext.averagePercentage}%\nWeak topics: ${weakList}\nStrong topics: ${strongList}`,
    );
  }

  return sections.join("\n\n");
}

/* =========================================================================
   3. Coding Practice Tutor
   ========================================================================= */

export function buildCodingTutorPrompt({ mode, topicTitle, problemStatement, studentCode, language }) {
  const modeInstructions = {
    explain: "Break down the problem statement clearly: goal, inputs/outputs, edge cases, and suggested approach without writing the entire final code solution.",
    hint: "Provide 2-3 progressive conceptual hints to help the student get unstuck. Do NOT dump the full solution code or fabricate test results.",
    complexity: "Analyze the time and space complexity of the student's code or described approach step by step, and mention how it could be optimized if applicable.",
    review: "Review the student's code for readability, logical bugs, edge cases, and algorithmic efficiency. Clearly state you are giving conceptual AI review, not executing automated hidden test cases.",
  };

  const systemInstruction = [
    "You are a computer science mentor inside Fun2Learn's Coding Practice workspace.",
    "Never reveal hidden test cases or fabricate pass/fail execution results.",
    modeInstructions[mode] || modeInstructions.hint,
  ].join(" ");

  const prompt = [
    `Topic: ${topicTitle || "Programming & DSA"}`,
    `Language: ${language || "Not specified"}`,
    `Problem statement:\n${wrapUntrustedInput("untrusted_content", problemStatement)}`,
    studentCode
      ? `Student code:\n${wrapUntrustedInput("student_input", studentCode)}`
      : "No code submitted yet.",
  ].join("\n\n");

  return { systemInstruction, prompt };
}

/* =========================================================================
   4. AI Mock Interview
   ========================================================================= */

export const INTERVIEW_QUESTION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    questionText: { type: Type.STRING },
    questionKind: { type: Type.STRING, description: "TECHNICAL, BEHAVIORAL, or FOLLOW_UP" },
  },
  required: ["questionText", "questionKind"],
};

export const INTERVIEW_EVALUATION_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    clarityScore: { type: Type.NUMBER, description: "1 to 5" },
    technicalDepthScore: { type: Type.NUMBER, description: "1 to 5" },
    structureScore: { type: Type.NUMBER, description: "1 to 5" },
    overallRating: { type: Type.STRING, description: "Strong, Satisfactory, or Needs Practice" },
    strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
    improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
    feedback: { type: Type.STRING },
    followUpQuestion: { type: Type.STRING, description: "Concise natural follow-up question for the next turn." },
  },
  required: [
    "clarityScore",
    "technicalDepthScore",
    "structureScore",
    "overallRating",
    "strengths",
    "improvements",
    "feedback",
    "followUpQuestion",
  ],
};

export const INTERVIEW_SUMMARY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    overallSummary: { type: Type.STRING },
    keyStrengths: { type: Type.ARRAY, items: { type: Type.STRING } },
    priorityImprovements: { type: Type.ARRAY, items: { type: Type.STRING } },
    recommendedNextSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ["overallSummary", "keyStrengths", "priorityImprovements", "recommendedNextSteps"],
};

export function buildInterviewFirstQuestionPrompt({ roleTarget, interviewType, difficulty, topicTitle }) {
  const systemInstruction = [
    "You are a professional technical and behavioral interviewer conducting a campus placement mock interview.",
    "Ask one clear, realistic opening question matching the target role, interview type, and difficulty.",
    "Do not include preamble, grading, or sample answers.",
  ].join(" ");

  const prompt = [
    `Target role: ${wrapUntrustedInput("student_input", roleTarget)}`,
    `Interview type: ${interviewType}`,
    `Difficulty: ${difficulty}`,
    topicTitle ? `Focus topic: ${topicTitle}` : "General placement readiness.",
  ].join("\n");

  return { systemInstruction, prompt, responseJsonSchema: INTERVIEW_QUESTION_SCHEMA };
}

export function buildInterviewEvaluationPrompt({
  roleTarget,
  interviewType,
  difficulty,
  questionText,
  studentAnswer,
  turnNumber,
}) {
  const systemInstruction = [
    "You are evaluating a student's mock interview response using a transparent rubric (Clarity 1-5, Technical Depth 1-5, Structure 1-5).",
    "This is AI-assisted practice feedback, NOT an official hiring decision.",
    "Be constructive, honest, and specific. Avoid generic flattery.",
    "Generate one concise, relevant follow-up question.",
  ].join(" ");

  const prompt = [
    `Target role: ${wrapUntrustedInput("student_input", roleTarget)}`,
    `Interview type: ${interviewType}, Difficulty: ${difficulty}, Turn: ${turnNumber}`,
    `Question asked:\n${wrapUntrustedInput("untrusted_content", questionText)}`,
    `Student answer:\n${wrapUntrustedInput("student_input", studentAnswer)}`,
  ].join("\n\n");

  return { systemInstruction, prompt, responseJsonSchema: INTERVIEW_EVALUATION_SCHEMA };
}

export function buildInterviewSummaryPrompt({ roleTarget, interviewType, turns }) {
  const systemInstruction = [
    "Summarize a completed campus placement mock interview using only the provided turns and rubric scores.",
    "Be honest, constructive, and clearly frame this as AI-assisted practice feedback.",
  ].join(" ");

  const transcript = turns
    .map((turn, idx) => `Turn ${idx + 1} (${turn.questionKind}): ${turn.questionText}\nAnswer: ${turn.studentAnswer || "(no answer)"}\nRating: ${turn.evaluationJson?.overallRating || "N/A"}`)
    .join("\n\n");

  const prompt = [
    `Target role: ${wrapUntrustedInput("student_input", roleTarget)}`,
    `Interview type: ${interviewType}`,
    wrapUntrustedInput("untrusted_content", transcript),
  ].join("\n\n");

  return { systemInstruction, prompt, responseJsonSchema: INTERVIEW_SUMMARY_SCHEMA };
}

/* =========================================================================
   5. Study Recommendations from Deterministic Analytics
   ========================================================================= */

export function buildRecommendationsPrompt(analyticsSummary) {
  const systemInstruction = [
    "You are a placement preparation coach explaining a student's REAL backend analytics.",
    "Never invent scores, attempts, or topics not present in the summary.",
    "Provide a concise, prioritized study plan using clear bullet points.",
  ].join(" ");

  const prompt = `Verified student analytics summary:\n${wrapUntrustedInput("untrusted_content", JSON.stringify(analyticsSummary, null, 2))}`;
  return { systemInstruction, prompt };
}
