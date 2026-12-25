import crypto from "node:crypto";

export const VALID_QUESTION_TYPES = new Set([
  "SINGLE_MCQ",
  "MULTIPLE_SELECT",
  "TRUE_FALSE",
  "FILL_BLANK",
  "NUMERICAL",
  "CONCEPTUAL",
  "SCENARIO",
  "CODING",
]);

export const VALID_DIFFICULTIES = new Set(["EASY", "MEDIUM", "HARD"]);

export function computeQuestionContentHash(roadmapNodeId, questionType, prompt) {
  const normalizedPrompt = String(prompt || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  return crypto
    .createHash("sha256")
    .update(`${roadmapNodeId}::${questionType}::${normalizedPrompt}`)
    .digest("hex");
}

function parseMaybeJson(value) {
  if (typeof value !== "string") return { ok: true, value };
  const trimmed = value.trim();
  if (!trimmed) return { ok: false, value: null };
  try {
    return { ok: true, value: JSON.parse(trimmed) };
  } catch {
    return { ok: true, value: trimmed };
  }
}

function normalizeOptions(rawOptions) {
  if (!Array.isArray(rawOptions)) return [];
  return rawOptions
    .filter((opt) => opt && typeof opt.id === "string" && typeof opt.label === "string")
    .map((opt) => ({
      id: opt.id.trim().toLowerCase(),
      label: opt.label.trim(),
    }))
    .filter((opt) => opt.id.length > 0 && opt.label.length > 0);
}

/**
 * Deterministic validator for Gemini-generated or authored questions.
 * Invalid questions are marked REJECTED; ambiguous/subjective ones are marked NEEDS_REVIEW.
 * Only cleanly validated questions become APPROVED.
 */
export function validateGeneratedQuestion({
  raw,
  roadmapNodeId,
  existingHashes = new Set(),
  expectedDifficulty = null,
}) {
  const issues = [];
  let needsReview = false;

  if (!raw || typeof raw !== "object") {
    return {
      validationStatus: "REJECTED",
      issues: ["Question payload is not an object."],
      normalized: null,
    };
  }

  const questionType = String(raw.questionType || "").trim().toUpperCase();
  if (!VALID_QUESTION_TYPES.has(questionType)) {
    issues.push(`Unsupported question type: ${questionType || "missing"}`);
  }

  const difficulty = String(raw.difficulty || expectedDifficulty || "MEDIUM").trim().toUpperCase();
  if (!VALID_DIFFICULTIES.has(difficulty)) {
    issues.push(`Unsupported difficulty: ${difficulty}`);
  } else if (expectedDifficulty && difficulty !== expectedDifficulty) {
    needsReview = true;
  }

  const prompt = String(raw.prompt || "").trim();
  if (prompt.length < 12) {
    issues.push("Question prompt is too short or missing.");
  }

  const explanation = String(raw.explanation || "").trim();
  if (explanation.length < 10) {
    issues.push("Explanation is missing or too brief.");
  }

  const marks = Number(raw.marks ?? 1);
  if (!Number.isFinite(marks) || marks <= 0 || marks > 100) {
    issues.push("Marks must be a positive number up to 100.");
  }

  const conceptTags = Array.isArray(raw.conceptTags)
    ? [...new Set(raw.conceptTags.map((t) => String(t || "").trim()).filter(Boolean))].slice(0, 8)
    : [];

  const contentHash = computeQuestionContentHash(roadmapNodeId, questionType, prompt);
  if (existingHashes.has(contentHash)) {
    issues.push("Duplicate question detected for this topic.");
  }

  const options = normalizeOptions(raw.options);
  const parsedAnswer = parseMaybeJson(raw.correctAnswer);
  if (!parsedAnswer.ok) {
    issues.push("Correct answer could not be parsed.");
  }

  let correctAnswerJson = parsedAnswer.value;
  let tolerance = null;

  if (VALID_QUESTION_TYPES.has(questionType) && issues.length === 0) {
    switch (questionType) {
      case "SINGLE_MCQ": {
        if (options.length < 2) {
          issues.push("SINGLE_MCQ requires at least 2 options.");
          break;
        }
        const uniqueIds = new Set(options.map((o) => o.id));
        if (uniqueIds.size !== options.length) {
          issues.push("Option IDs must be unique.");
          break;
        }
        const uniqueLabels = new Set(options.map((o) => o.label.toLowerCase()));
        if (uniqueLabels.size !== options.length) {
          issues.push("Option labels must be distinct.");
          break;
        }
        const answerId = typeof correctAnswerJson === "string"
          ? correctAnswerJson.trim().toLowerCase()
          : "";
        if (!uniqueIds.has(answerId)) {
          issues.push(`Answer option '${answerId}' does not exist in options.`);
        } else {
          correctAnswerJson = answerId;
        }
        break;
      }

      case "MULTIPLE_SELECT": {
        if (options.length < 3) {
          issues.push("MULTIPLE_SELECT requires at least 3 options.");
          break;
        }
        const uniqueIds = new Set(options.map((o) => o.id));
        if (uniqueIds.size !== options.length) {
          issues.push("Option IDs must be unique.");
          break;
        }
        if (!Array.isArray(correctAnswerJson) || correctAnswerJson.length === 0) {
          issues.push("MULTIPLE_SELECT answer must be a non-empty array of option IDs.");
          break;
        }
        const normalizedAnswers = [...new Set(correctAnswerJson.map((v) => String(v).trim().toLowerCase()))].sort();
        if (!normalizedAnswers.every((id) => uniqueIds.has(id))) {
          issues.push("MULTIPLE_SELECT answer contains an invalid option ID.");
        } else {
          correctAnswerJson = normalizedAnswers;
        }
        break;
      }

      case "TRUE_FALSE": {
        if (typeof correctAnswerJson === "boolean") {
          // ok
        } else if (typeof correctAnswerJson === "string" && ["true", "false"].includes(correctAnswerJson.toLowerCase())) {
          correctAnswerJson = correctAnswerJson.toLowerCase() === "true";
        } else {
          issues.push("TRUE_FALSE answer must be a boolean.");
        }
        break;
      }

      case "FILL_BLANK": {
        const accepted = Array.isArray(correctAnswerJson)
          ? correctAnswerJson
          : typeof correctAnswerJson === "string"
            ? [correctAnswerJson]
            : [];
        const cleaned = [...new Set(accepted.map((v) => String(v || "").trim()).filter(Boolean))];
        if (cleaned.length === 0) {
          issues.push("FILL_BLANK requires at least one accepted answer string.");
        } else {
          correctAnswerJson = cleaned;
        }
        break;
      }

      case "NUMERICAL": {
        const numeric = Number(correctAnswerJson);
        if (!Number.isFinite(numeric)) {
          issues.push("NUMERICAL answer must be a finite number.");
          break;
        }
        const parsedTol = raw.tolerance === undefined || raw.tolerance === null ? 0.01 : Number(raw.tolerance);
        if (!Number.isFinite(parsedTol) || parsedTol < 0) {
          issues.push("NUMERICAL tolerance must be a non-negative number.");
          break;
        }
        correctAnswerJson = numeric;
        tolerance = parsedTol;
        break;
      }

      case "SCENARIO": {
        if (options.length >= 2) {
          const uniqueIds = new Set(options.map((o) => o.id));
          const answerId = typeof correctAnswerJson === "string"
            ? correctAnswerJson.trim().toLowerCase()
            : "";
          if (!uniqueIds.has(answerId)) {
            issues.push("SCENARIO answer option does not exist in options.");
          } else {
            correctAnswerJson = answerId;
          }
        } else {
          // Open-ended scenario needs review before automated grading
          needsReview = true;
          correctAnswerJson = typeof correctAnswerJson === "object" && correctAnswerJson !== null
            ? correctAnswerJson
            : { rubric: String(correctAnswerJson || explanation) };
        }
        break;
      }

      case "CONCEPTUAL":
      case "CODING": {
        // Subjective/coding questions require rubric or isolated sandbox review — never blindly auto-approved as objective MCQs
        needsReview = true;
        correctAnswerJson = typeof correctAnswerJson === "object" && correctAnswerJson !== null
          ? correctAnswerJson
          : { rubric: String(correctAnswerJson || explanation) };
        break;
      }

      default:
        issues.push("Unsupported question type.");
    }
  }

  const validationStatus = issues.length > 0
    ? "REJECTED"
    : needsReview
      ? "NEEDS_REVIEW"
      : "APPROVED";

  return {
    validationStatus,
    issues,
    normalized: {
      roadmapNodeId,
      questionType,
      difficulty,
      prompt,
      optionsJson: options.length > 0 ? options : null,
      correctAnswerJson,
      explanation,
      conceptTagsJson: conceptTags,
      marks,
      tolerance,
      contentHash,
      validationStatus,
      validationIssuesJson: issues.length > 0 ? issues : null,
      source: "GEMINI",
    },
  };
}
