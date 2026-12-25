export const DOMAIN_META = {
  personality: {
    icon: "personality",
    shortDescription: "Teamwork, agile project habits, soft skills, and peer mentoring foundations.",
    accent: "navy",
  },
  aptitude: {
    icon: "aptitude",
    shortDescription: "Quantitative problem solving, logical deduction, and analytical reasoning.",
    accent: "blue",
  },
  "programming-mcq": {
    icon: "mcq",
    shortDescription: "Architecture, APIs, cloud, DevOps, and core computer science concepts.",
    accent: "blue",
  },
  "programming-coding": {
    icon: "coding",
    shortDescription: "Data structures, algorithms, problem patterns, and implementation.",
    accent: "navy",
  },
  communication: {
    icon: "communication",
    shortDescription: "Grammar, reading comprehension, listening, and structured speaking.",
    accent: "blue",
  },
  "assessment-interview": {
    icon: "assessment",
    shortDescription: "Assessment readiness and structured interview preparation.",
    accent: "slate",
  },
};

export const AI_MOCK_INTERVIEW_SLUG = "ai-mock-interview";
export const LEARNING_DOMAINS_SLUG = "learning-domains";
export const TARGET_COMPANIES_SLUG = "target-companies";

const RECENT_HISTORY_KEY = "fun2learn-practice-history-v1";
const REFLECTION_KEY_PREFIX = "fun2learn-reflection-";

export function formatNodeType(type, slug) {
  if (slug === AI_MOCK_INTERVIEW_SLUG) return "Practice area";
  return {
    ROOT: "Career roadmap",
    BRANCH: "Navigation group",
    DOMAIN: "Learning domain",
    COMPANY: "Target company",
    TOPIC: "Topic",
  }[type] || "Roadmap item";
}

export function getDomainIcon(slug, type) {
  if (slug === AI_MOCK_INTERVIEW_SLUG) return "interview";
  if (slug === TARGET_COMPANIES_SLUG || type === "COMPANY") return "company";
  if (slug === LEARNING_DOMAINS_SLUG) return "layers";
  return DOMAIN_META[slug]?.icon || (type === "TOPIC" ? "fileText" : "compass");
}

export function getDomainDescription(node) {
  if (node?.description) return node.description;
  if (node?.slug === AI_MOCK_INTERVIEW_SLUG) {
    return "A dedicated workspace for structured interview preparation.";
  }
  if (node?.type === "COMPANY") {
    return "Company-focused preparation pathway.";
  }
  if (node?.type === "DOMAIN") {
    return DOMAIN_META[node.slug]?.shortDescription || "Structured learning domain in your career roadmap.";
  }
  return null;
}

export function extractRoadmapSections(rootNodes = []) {
  const root = rootNodes[0] || null;
  const branches = root?.children || rootNodes;
  const learningDomainsBranch = branches.find((node) => node.slug === LEARNING_DOMAINS_SLUG) || null;
  const targetCompaniesBranch = branches.find((node) => node.slug === TARGET_COMPANIES_SLUG) || null;

  const domains = learningDomainsBranch?.children || [];
  const companies = targetCompaniesBranch?.children || [];
  const aiMockInterview = findNodeBySlug(rootNodes, AI_MOCK_INTERVIEW_SLUG);
  const assessmentDomain = domains.find((node) => node.slug === "assessment-interview") || null;

  return {
    root,
    learningDomainsBranch,
    targetCompaniesBranch,
    domains,
    companies,
    aiMockInterview,
    assessmentDomain,
  };
}

export function flattenNodes(nodes = []) {
  return nodes.flatMap((node) => [node, ...flattenNodes(node.children || [])]);
}

export function findNodeById(nodes = [], id) {
  if (!id) return null;
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findNodeById(node.children || [], id);
    if (found) return found;
  }
  return null;
}

export function findNodeBySlug(nodes = [], slug) {
  if (!slug) return null;
  for (const node of nodes) {
    if (node.slug === slug) return node;
    const found = findNodeBySlug(node.children || [], slug);
    if (found) return found;
  }
  return null;
}

export function getNodePath(nodes = [], targetId) {
  if (!targetId) return [];
  for (const node of nodes) {
    if (node.id === targetId) return [node];
    const subPath = getNodePath(node.children || [], targetId);
    if (subPath.length > 0) return [node, ...subPath];
  }
  return [];
}

/**
 * Returns a clean factual topic count label only when real child topics exist.
 * Never exposes internal expected/supplied/missing inventory counts.
 */
export function getTopicCountLabel(node) {
  if (!node || node.slug === "assessment-interview" || node.slug === AI_MOCK_INTERVIEW_SLUG) {
    return null;
  }
  const count = node.children?.length || 0;
  if (count === 0) return null;
  return `${count} ${count === 1 ? "topic" : "topics"}`;
}

/**
 * Returns an availability badge only when interactive practice content exists.
 */
export function getDomainPracticeStatus(domain, practiceTopicsByNodeId, practiceTopicsBySlug) {
  if (!domain || domain.slug === AI_MOCK_INTERVIEW_SLUG) return null;

  const children = domain.children || [];
  let availableCount = 0;
  for (const child of children) {
    if (practiceTopicsByNodeId.has(child.id) || practiceTopicsBySlug.has(child.slug)) {
      availableCount += 1;
    }
  }

  if (availableCount === 0) return null;

  return {
    label: `${availableCount} interactive ${availableCount === 1 ? "topic" : "topics"}`,
    tone: "success",
    availableCount,
  };
}

export function findPracticeSummaryForNode(node, practiceTopicsByNodeId, practiceTopicsBySlug) {
  if (!node) return null;
  if (practiceTopicsByNodeId.has(node.id)) return practiceTopicsByNodeId.get(node.id);
  if (practiceTopicsBySlug.has(node.slug)) return practiceTopicsBySlug.get(node.slug);
  return null;
}

export function getPreferredDomainOrder(domains = []) {
  const order = [
    "personality",
    "aptitude",
    "programming-mcq",
    "programming-coding",
    "communication",
    "assessment-interview",
  ];
  return [...domains].sort((a, b) => {
    const idxA = order.indexOf(a.slug);
    const idxB = order.indexOf(b.slug);
    if (idxA === -1 && idxB === -1) return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    if (idxA === -1) return 1;
    if (idxB === -1) return -1;
    return idxA - idxB;
  });
}

/* Real local practice history — strictly populated when a student submits an activity */
export function loadRecentPracticeHistory() {
  try {
    const raw = localStorage.getItem(RECENT_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item.topicId === "string" && typeof item.timestamp === "string");
  } catch {
    return [];
  }
}

export function recordPracticeAttempt({ topicId, topicSlug, topicTitle, domainId, domainTitle, lessonSlug, lessonTitle, isCorrect }) {
  try {
    const current = loadRecentPracticeHistory();
    const filtered = current.filter((item) => !(item.topicId === topicId && item.lessonSlug === lessonSlug));
    const entry = {
      topicId,
      topicSlug,
      topicTitle,
      domainId,
      domainTitle,
      lessonSlug,
      lessonTitle,
      isCorrect: Boolean(isCorrect),
      timestamp: new Date().toISOString(),
    };
    const next = [entry, ...filtered].slice(0, 12);
    localStorage.setItem(RECENT_HISTORY_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

export function loadLessonReflection(topicSlug, lessonSlug) {
  try {
    return localStorage.getItem(`${REFLECTION_KEY_PREFIX}${topicSlug}-${lessonSlug}`) || "";
  } catch {
    return "";
  }
}

export function saveLessonReflection(topicSlug, lessonSlug, value) {
  try {
    localStorage.setItem(`${REFLECTION_KEY_PREFIX}${topicSlug}-${lessonSlug}`, value);
  } catch {
    /* ignore storage quota issues */
  }
}

export function formatRelativeTime(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
