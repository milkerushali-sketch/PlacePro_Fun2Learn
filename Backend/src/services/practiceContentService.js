import { readFileSync } from "node:fs";
import { pool } from "../database/client.js";

const personalityModule = JSON.parse(
  readFileSync(new URL("../data/personalityModule.json", import.meta.url), "utf8"),
);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sanitizeLesson(lesson) {
  return {
    slug: lesson.slug,
    title: lesson.title,
    sortOrder: lesson.sortOrder,
    content: lesson.content,
  };
}

function sanitizeTopicSummary(topic, nodeMeta) {
  return {
    roadmapNodeId: nodeMeta?.id || null,
    domainSlug: "personality",
    domainTitle: "Personality",
    slug: topic.slug,
    title: topic.title,
    overview: topic.overview,
    objectives: topic.objectives,
    lessonCount: topic.lessons.length,
    lessons: topic.lessons.map((lesson) => ({
      slug: lesson.slug,
      title: lesson.title,
      sortOrder: lesson.sortOrder,
    })),
    availability: "available",
  };
}

function sanitizeTopicDetail(topic, nodeMeta) {
  return {
    ...sanitizeTopicSummary(topic, nodeMeta),
    lessons: topic.lessons.map(sanitizeLesson),
  };
}

async function fetchPersonalityNodeMap() {
  if (!pool) return new Map();
  try {
    const result = await pool.query(
      `SELECT node.id, node.slug
         FROM roadmap_nodes node
         JOIN roadmap_nodes parent ON parent.id = node.parent_id
        WHERE parent.slug = 'personality'
          AND node.node_type = 'TOPIC'
          AND node.is_published = TRUE`,
    );
    return new Map(result.rows.map((row) => [row.slug, row]));
  } catch {
    return new Map();
  }
}

export async function listPracticeTopics() {
  const nodeMap = await fetchPersonalityNodeMap();
  return [...personalityModule.topics]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((topic) => sanitizeTopicSummary(topic, nodeMap.get(topic.slug)));
}

export async function getPracticeTopic(slugOrId) {
  const nodeMap = await fetchPersonalityNodeMap();
  const isUuid = UUID_REGEX.test(slugOrId);

  const topic = personalityModule.topics.find((item) => {
    if (isUuid) {
      return nodeMap.get(item.slug)?.id === slugOrId;
    }
    return item.slug === slugOrId;
  });

  if (!topic) return null;
  return sanitizeTopicDetail(topic, nodeMap.get(topic.slug));
}

export async function evaluatePracticeActivity(slugOrId, lessonSlug, optionId) {
  const nodeMap = await fetchPersonalityNodeMap();
  const isUuid = UUID_REGEX.test(slugOrId);

  const topic = personalityModule.topics.find((item) => {
    if (isUuid) {
      return nodeMap.get(item.slug)?.id === slugOrId;
    }
    return item.slug === slugOrId;
  });
  if (!topic) return null;

  const lesson = topic.lessons.find((item) => item.slug === lessonSlug);
  if (!lesson) return null;

  const validOption = lesson.content?.activity?.options?.some((option) => option.id === optionId);
  if (!validOption) return { invalidOption: true };

  const evaluation = lesson.evaluation || {};
  const isCorrect = optionId === evaluation.correctOptionId;
  const feedback = evaluation.feedbackByOption?.[optionId]
    || (isCorrect ? "Good choice." : "Review the lesson concepts and try another option.");

  return {
    roadmapNodeId: nodeMap.get(topic.slug)?.id || null,
    topicSlug: topic.slug,
    lessonSlug: lesson.slug,
    optionId,
    isCorrect,
    feedback,
  };
}
