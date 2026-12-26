function normalizeTextAnswer(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function roundMarks(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function isEmptyAnswer(studentAnswer) {
  if (studentAnswer === undefined || studentAnswer === null || studentAnswer === "") return true;
  if (Array.isArray(studentAnswer) && studentAnswer.length === 0) return true;
  return false;
}

/**
 * Deterministic server-side evaluation for objective question types.
 * Never trusts client-provided scores and never executes arbitrary student code on the main server.
 * Unanswered questions receive 0 marks (no negative penalty).
 */
export function evaluateObjectiveResponse(question, studentAnswer, { negativeMarks = 0 } = {}) {
  const maxMarks = Number(question.marks || 1);
  const penalty = Math.max(0, Number(negativeMarks || 0));
  const type = question.question_type || question.questionType;
  const expected = question.correct_answer_json ?? question.correctAnswerJson;
  const explanation = question.explanation || "";

  if (isEmptyAnswer(studentAnswer)) {
    return {
      isCorrect: false,
      marksAwarded: 0,
      evaluationMethod: "UNANSWERED",
      feedback: `No answer submitted. ${explanation}`.trim(),
    };
  }

  switch (type) {
    case "SINGLE_MCQ": {
      const selected = String(studentAnswer).trim().toLowerCase();
      const target = String(expected).trim().toLowerCase();
      const isCorrect = selected === target;
      return {
        isCorrect,
        marksAwarded: isCorrect ? roundMarks(maxMarks) : roundMarks(-penalty),
        evaluationMethod: "DETERMINISTIC_MCQ",
        feedback: explanation,
      };
    }

    case "SCENARIO": {
      const hasOptions = Array.isArray(question.options_json ?? question.optionsJson)
        && (question.options_json ?? question.optionsJson).length >= 2;
      if (hasOptions) {
        const selected = String(studentAnswer).trim().toLowerCase();
        const target = String(expected).trim().toLowerCase();
        const isCorrect = selected === target;
        return {
          isCorrect,
          marksAwarded: isCorrect ? roundMarks(maxMarks) : roundMarks(-penalty),
          evaluationMethod: "DETERMINISTIC_SCENARIO",
          feedback: explanation,
        };
      }
      return {
        isCorrect: null,
        marksAwarded: 0,
        evaluationMethod: "MANUAL_REVIEW_PENDING",
        feedback: "Open-ended scenario response saved for rubric review.",
      };
    }

    case "MULTIPLE_SELECT": {
      const studentSet = Array.isArray(studentAnswer)
        ? [...new Set(studentAnswer.map((v) => String(v).trim().toLowerCase()).filter(Boolean))].sort()
        : [];
      const expectedSet = Array.isArray(expected)
        ? [...new Set(expected.map((v) => String(v).trim().toLowerCase()).filter(Boolean))].sort()
        : [];
      const isCorrect = studentSet.length > 0
        && studentSet.length === expectedSet.length
        && studentSet.every((value, idx) => value === expectedSet[idx]);
      return {
        isCorrect,
        marksAwarded: isCorrect ? roundMarks(maxMarks) : roundMarks(-penalty),
        evaluationMethod: "DETERMINISTIC_MULTI_SELECT",
        feedback: explanation,
      };
    }

    case "TRUE_FALSE": {
      const parsedStudent = typeof studentAnswer === "boolean"
        ? studentAnswer
        : ["true", "false"].includes(String(studentAnswer).toLowerCase())
          ? String(studentAnswer).toLowerCase() === "true"
          : null;
      const parsedExpected = Boolean(expected);
      const isCorrect = parsedStudent !== null && parsedStudent === parsedExpected;
      return {
        isCorrect,
        marksAwarded: isCorrect ? roundMarks(maxMarks) : roundMarks(-penalty),
        evaluationMethod: "DETERMINISTIC_BOOLEAN",
        feedback: explanation,
      };
    }

    case "FILL_BLANK": {
      const acceptedList = (Array.isArray(expected) ? expected : [expected]).map(normalizeTextAnswer).filter(Boolean);
      const normalized = normalizeTextAnswer(studentAnswer);
      const isCorrect = normalized.length > 0 && acceptedList.includes(normalized);
      return {
        isCorrect,
        marksAwarded: isCorrect ? roundMarks(maxMarks) : roundMarks(-penalty),
        evaluationMethod: "DETERMINISTIC_TEXT_NORMALIZED",
        feedback: explanation,
      };
    }

    case "NUMERICAL": {
      const numericStudent = Number(String(studentAnswer).trim());
      const numericExpected = Number(expected);
      const tolerance = Number.isFinite(Number(question.tolerance)) ? Number(question.tolerance) : 0.01;
      const isCorrect = Number.isFinite(numericStudent)
        && Number.isFinite(numericExpected)
        && Math.abs(numericStudent - numericExpected) <= tolerance;
      return {
        isCorrect,
        marksAwarded: isCorrect ? roundMarks(maxMarks) : roundMarks(-penalty),
        evaluationMethod: "DETERMINISTIC_NUMERICAL",
        feedback: explanation,
      };
    }

    case "CODING":
      return {
        isCorrect: null,
        marksAwarded: 0,
        evaluationMethod: "SANDBOX_NOT_CONFIGURED",
        feedback: "Code submission saved. Automated hidden test-case execution requires an isolated execution sandbox.",
      };

    case "CONCEPTUAL":
    default:
      return {
        isCorrect: null,
        marksAwarded: 0,
        evaluationMethod: "MANUAL_REVIEW_PENDING",
        feedback: "Conceptual response saved for rubric-based review.",
      };
  }
}

export function sanitizeQuestionForAttempt(question, negativeMarks = 0) {
  return {
    id: question.id,
    roadmapNodeId: question.roadmap_node_id,
    questionType: question.question_type,
    difficulty: question.difficulty,
    prompt: question.prompt,
    options: question.options_json || null,
    conceptTags: question.concept_tags_json || [],
    marks: Number(question.marks || 1),
    negativeMarks: Math.max(0, Number(negativeMarks || 0)),
    // STRICT SECURITY: correctAnswerJson and explanation are NEVER included before submission.
  };
}

export function formatQuestionForReview(question, response = null, negativeMarks = 0) {
  return {
    id: question.id,
    roadmapNodeId: question.roadmap_node_id,
    questionType: question.question_type,
    difficulty: question.difficulty,
    prompt: question.prompt,
    options: question.options_json || null,
    conceptTags: question.concept_tags_json || [],
    marks: Number(question.marks || 1),
    negativeMarks: Math.max(0, Number(negativeMarks || 0)),
    correctAnswer: question.correct_answer_json,
    explanation: question.explanation,
    studentAnswer: response ? response.student_answer_json : null,
    isCorrect: response ? response.is_correct : false,
    marksAwarded: response ? roundMarks(response.marks_awarded || 0) : 0,
    evaluationMethod: response ? response.evaluation_method : "UNANSWERED",
    feedback: response ? response.feedback : "No answer submitted.",
  };
}
