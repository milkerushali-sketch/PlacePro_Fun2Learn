import { findRoadmapNodeWithDomain } from "../repositories/assessmentRepository.js";
import { AppError } from "../utils/errors.js";
import { buildCodingTutorPrompt } from "./aiPrompts.js";
import { generateText } from "./geminiService.js";

export async function runCodingTutor({
  mode,
  roadmapNodeId = null,
  problemStatement,
  studentCode = "",
  language = "JavaScript",
  studentProfileId = null,
  requestId = null,
}) {
  let topicTitle = "Programming & Data Structures";
  if (roadmapNodeId) {
    const node = await findRoadmapNodeWithDomain(roadmapNodeId);
    if (!node) throw new AppError("Selected coding topic was not found.", 404, "NOT_FOUND");
    topicTitle = node.title;
  }

  const { systemInstruction, prompt } = buildCodingTutorPrompt({
    mode,
    topicTitle,
    problemStatement,
    studentCode,
    language,
  });

  const result = await generateText({
    feature: `coding_${mode}`,
    systemInstruction,
    prompt,
    temperature: 0.4,
    maxOutputTokens: 1400,
    requestId,
    studentProfileId,
  });

  return {
    mode,
    topicTitle,
    language,
    guidance: result.text,
    aiAssisted: true,
    executionPerformed: false,
    note: "AI-assisted conceptual guidance only. Automated test-case execution is not performed on this server.",
  };
}
