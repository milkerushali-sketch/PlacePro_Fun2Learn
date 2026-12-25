import { getStudentAnalyticsRaw } from "../repositories/assessmentRepository.js";
import { buildRecommendationsPrompt } from "./aiPrompts.js";
import { generateText } from "./geminiService.js";

/**
 * Pure deterministic analytics calculation over real assessment attempts & responses.
 * Returns empty honest arrays/zeros when a student has no completed assessments.
 */
export function computeDeterministicAnalytics({ attempts = [], responses = [] }) {
  if (attempts.length === 0) {
    return {
      hasData: false,
      totalAttempts: 0,
      totalQuestionsAnswered: 0,
      correctAnswers: 0,
      incorrectAnswers: 0,
      averagePercentage: 0,
      topicBreakdown: [],
      weakTopics: [],
      strongTopics: [],
      repeatedMistakeTags: [],
      consistencyDaysLast14: 0,
      recentAttempts: [],
    };
  }

  const totalAttempts = attempts.length;
  const averagePercentage = Math.round(
    attempts.reduce((sum, a) => sum + Number(a.percentage || 0), 0) / totalAttempts,
  );

  let correctAnswers = 0;
  let incorrectAnswers = 0;
  const topicMap = new Map();
  const mistakeTagCounts = new Map();

  for (const r of responses) {
    const topicId = r.roadmap_node_id;
    if (!topicMap.has(topicId)) {
      topicMap.set(topicId, {
        roadmapNodeId: topicId,
        topicTitle: r.topic_title,
        answered: 0,
        correct: 0,
        incorrect: 0,
        marksAwarded: 0,
        marksPossible: 0,
      });
    }
    const entry = topicMap.get(topicId);
    entry.answered += 1;
    entry.marksAwarded += Number(r.marks_awarded || 0);
    entry.marksPossible += Number(r.marks || 1);

    if (r.is_correct === true) {
      correctAnswers += 1;
      entry.correct += 1;
    } else if (r.is_correct === false) {
      incorrectAnswers += 1;
      entry.incorrect += 1;
      const tags = Array.isArray(r.concept_tags_json) ? r.concept_tags_json : [];
      for (const tag of tags) {
        const cleanTag = String(tag || "").trim();
        if (!cleanTag) continue;
        mistakeTagCounts.set(cleanTag, (mistakeTagCounts.get(cleanTag) || 0) + 1);
      }
    }
  }

  const topicBreakdown = [...topicMap.values()]
    .map((entry) => ({
      roadmapNodeId: entry.roadmapNodeId,
      topicTitle: entry.topicTitle,
      answered: entry.answered,
      correct: entry.correct,
      incorrect: entry.incorrect,
      averagePercentage: entry.marksPossible > 0
        ? Math.round((entry.marksAwarded / entry.marksPossible) * 100)
        : 0,
    }))
    .sort((a, b) => a.averagePercentage - b.averagePercentage);

  const weakTopics = topicBreakdown.filter((t) => t.averagePercentage < 60);
  const strongTopics = topicBreakdown.filter((t) => t.averagePercentage >= 80).reverse();

  const repeatedMistakeTags = [...mistakeTagCounts.entries()]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([tag, count]) => ({ tag, count }));

  const fourteenDaysAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
  const activeDays = new Set();
  for (const a of attempts) {
    if (!a.submitted_at) continue;
    const t = new Date(a.submitted_at).getTime();
    if (t >= fourteenDaysAgo) {
      activeDays.add(new Date(t).toISOString().slice(0, 10));
    }
  }

  return {
    hasData: true,
    totalAttempts,
    totalQuestionsAnswered: responses.length,
    correctAnswers,
    incorrectAnswers,
    averagePercentage,
    topicBreakdown,
    weakTopics,
    strongTopics,
    repeatedMistakeTags,
    consistencyDaysLast14: activeDays.size,
    recentAttempts: attempts.slice(0, 10).map((a) => ({
      id: a.id,
      roadmapNodeId: a.roadmap_node_id,
      topicTitle: a.topic_title,
      assessmentTitle: a.assessment_title,
      score: Number(a.score || 0),
      totalMarks: Number(a.total_marks || 0),
      percentage: Number(a.percentage || 0),
      status: a.status,
      submittedAt: a.submitted_at,
    })),
  };
}

export async function getStudentAnalytics(studentProfileId) {
  const raw = await getStudentAnalyticsRaw(studentProfileId);
  return computeDeterministicAnalytics(raw);
}

export async function generateStudentStudyRecommendations(studentProfileId, requestId = null) {
  const analytics = await getStudentAnalytics(studentProfileId);
  if (!analytics.hasData) {
    return {
      hasData: false,
      aiGenerated: false,
      recommendations: null,
      message: "Complete at least one assessment to generate personalized study recommendations.",
    };
  }

  const { systemInstruction, prompt } = buildRecommendationsPrompt({
    totalAttempts: analytics.totalAttempts,
    averagePercentage: analytics.averagePercentage,
    weakTopics: analytics.weakTopics,
    strongTopics: analytics.strongTopics,
    repeatedMistakeTags: analytics.repeatedMistakeTags,
    consistencyDaysLast14: analytics.consistencyDaysLast14,
  });

  const result = await generateText({
    feature: "analytics_recommendations",
    systemInstruction,
    prompt,
    temperature: 0.4,
    maxOutputTokens: 900,
    requestId,
    studentProfileId,
  });

  return {
    hasData: true,
    aiGenerated: true,
    recommendations: result.text,
    generatedAt: new Date().toISOString(),
  };
}
