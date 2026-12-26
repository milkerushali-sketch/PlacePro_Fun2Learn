import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiRequest, getApiErrorMessage } from "../services/api.js";
import LoadingState from "../components/common/LoadingState.jsx";
import EmptyState from "../components/common/EmptyState.jsx";
import Icon from "../components/common/Icon.jsx";
import {
  AI_MOCK_INTERVIEW_SLUG,
  extractRoadmapSections,
  findNodeById,
  findPracticeSummaryForNode,
  formatNodeType,
  formatRelativeTime,
  getDomainDescription,
  getDomainIcon,
  getDomainPracticeStatus,
  getNodePath,
  getPreferredDomainOrder,
  getTopicCountLabel,
  loadLessonReflection,
  loadRecentPracticeHistory,
  recordPracticeAttempt,
  saveLessonReflection,
} from "../components/roadmap/roadmapMeta.js";

function TopicLearningWorkspace({
  topicNode,
  domainNode,
  practiceDetail,
  loadingDetail,
  detailError,
  onRetryDetail,
  onRecordHistory,
  user,
  ensureCsrfToken,
  onDbProgressUpdated,
}) {
  const lessons = practiceDetail?.lessons || [];
  const [activeLessonIndex, setActiveLessonIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [completedSlugs, setCompletedSlugs] = useState(() => new Set());
  const [completionMessage, setCompletionMessage] = useState("");
  const [submitError, setSubmitError] = useState(null);
  const [feedbackByLesson, setFeedbackByLesson] = useState({});
  const [reflection, setReflection] = useState("");

  const activeLesson = lessons[activeLessonIndex] || null;
  const lessonFeedback = activeLesson ? feedbackByLesson[activeLesson.slug] || null : null;

  useEffect(() => {
    setActiveLessonIndex(0);
    setSelectedOption("");
    setSubmitError(null);
    setCompletionMessage("");
    setFeedbackByLesson({});
  }, [practiceDetail?.slug]);

  useEffect(() => {
    if (!activeLesson || !practiceDetail) {
      setReflection("");
      return;
    }
    setReflection(loadLessonReflection(practiceDetail.slug, activeLesson.slug));
    setSelectedOption(feedbackByLesson[activeLesson.slug]?.optionId || "");
    setSubmitError(null);
    setCompletionMessage("");
  }, [activeLesson?.slug, practiceDetail?.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleMarkLessonComplete() {
    if (!user || !activeLesson || !practiceDetail || completing) return;
    setCompleting(true);
    setSubmitError(null);
    setCompletionMessage("");
    try {
      const token = await ensureCsrfToken();
      await apiRequest(
        `/api/practice/topics/${encodeURIComponent(practiceDetail.slug)}/lessons/${encodeURIComponent(activeLesson.slug)}/position`,
        {
          method: "PUT",
          headers: { "X-CSRF-Token": token },
          body: JSON.stringify({ lastPosition: 100 }),
        },
      );
      await apiRequest(
        `/api/practice/topics/${encodeURIComponent(practiceDetail.slug)}/lessons/${encodeURIComponent(activeLesson.slug)}/complete`,
        {
          method: "POST",
          headers: { "X-CSRF-Token": token },
        },
      );
      setCompletedSlugs((prev) => new Set([...prev, activeLesson.slug]));
      setCompletionMessage("Lesson marked complete and saved to your account.");
      onDbProgressUpdated?.();
    } catch (requestError) {
      setSubmitError(getApiErrorMessage(requestError));
    } finally {
      setCompleting(false);
    }
  }

  function handleReflectionChange(value) {
    setReflection(value);
    if (practiceDetail && activeLesson) {
      saveLessonReflection(practiceDetail.slug, activeLesson.slug, value);
    }
  }

  async function handleSubmitAnswer(event) {
    event.preventDefault();
    if (!selectedOption || !activeLesson || !practiceDetail) return;

    setSubmitting(true);
    setSubmitError(null);
    try {
      const response = await apiRequest(
        `/api/practice/topics/${encodeURIComponent(topicNode.id)}/lessons/${encodeURIComponent(activeLesson.slug)}/check`,
        {
          method: "POST",
          body: JSON.stringify({ optionId: selectedOption }),
        },
      );
      const result = response.data.result;
      setFeedbackByLesson((current) => ({
        ...current,
        [activeLesson.slug]: result,
      }));
      const updated = recordPracticeAttempt({
        topicId: topicNode.id,
        topicSlug: topicNode.slug,
        topicTitle: topicNode.title,
        domainId: domainNode?.id || "",
        domainTitle: domainNode?.title || "Practice",
        lessonSlug: activeLesson.slug,
        lessonTitle: activeLesson.title,
        isCorrect: result.isCorrect,
      });
      onRecordHistory(updated);
    } catch (requestError) {
      setSubmitError(getApiErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  function handleRetryActivity() {
    if (!activeLesson) return;
    setSelectedOption("");
    setSubmitError(null);
    setFeedbackByLesson((current) => {
      const next = { ...current };
      delete next[activeLesson.slug];
      return next;
    });
  }

  if (loadingDetail) {
    return (
      <div className="rm-state-card">
        <LoadingState label={`Loading ${topicNode.title}...`} />
      </div>
    );
  }

  if (detailError) {
    return (
      <div className="request-error" role="alert">
        <p>{detailError}</p>
        <button type="button" className="secondary-button" onClick={onRetryDetail}>Try again</button>
      </div>
    );
  }

  if (!practiceDetail) {
    const isAiMock = topicNode.slug === AI_MOCK_INTERVIEW_SLUG;
    return (
      <div className="pr-unavailable-panel">
        <div className="pr-unavailable-icon">
          <Icon name={isAiMock ? "interview" : "clock"} size={24} />
        </div>
        <h2>{topicNode.title}</h2>
        <p className="pr-unavailable-copy">
          {isAiMock
            ? "Mock interview practice is not available right now. Check back later or continue with an available topic."
            : "Lessons and practice exercises for this topic are not available right now. Return to the roadmap or explore an available topic."}
        </p>
        <div className="pr-unavailable-actions">
          <Link to={`/roadmap?node=${encodeURIComponent(topicNode.id)}`} className="secondary-button">
            <Icon name="arrowLeft" size={15} />
            <span>Return to Roadmap</span>
          </Link>
          <Link to="/practice" className="primary-button">
            <span>Browse Available Practice</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="pr-workspace">
      {/* Focused topic header */}
      <header className="pr-workspace-header">
        <div className="pr-workspace-title-block">
          <div className="rm-detail-eyebrow-row">
            <span className="rm-detail-type">{domainNode?.title || practiceDetail.domainTitle}</span>
            <span className="status-badge status-badge-success">Interactive lesson</span>
          </div>
          <h1>{topicNode.title}</h1>
          <p className="pr-workspace-overview">{practiceDetail.overview}</p>
        </div>

        {/* Learning objectives */}
        {practiceDetail.objectives?.length > 0 && (
          <div className="pr-objectives-card">
            <div className="pr-objectives-header">
              <Icon name="target" size={16} />
              <strong>Learning Objectives</strong>
            </div>
            <ul>
              {practiceDetail.objectives.map((item) => (
                <li key={item}>
                  <Icon name="checkCircle" size={14} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </header>

      {/* Exercise / Lesson switcher */}
      <div className="pr-lesson-stepper" role="tablist" aria-label="Lessons in this topic">
        {lessons.map((lesson, idx) => {
          const isCurrent = idx === activeLessonIndex;
          const feedback = feedbackByLesson[lesson.slug];
          const passed = feedback?.isCorrect;
          return (
            <button
              key={lesson.slug}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              className={`pr-step-tab${isCurrent ? " is-active" : ""}${passed ? " is-passed" : ""}`}
              onClick={() => setActiveLessonIndex(idx)}
            >
              <span className="pr-step-num">
                {passed ? <Icon name="checkCircle" size={14} /> : idx + 1}
              </span>
              <span className="pr-step-label">{lesson.title}</span>
            </button>
          );
        })}
      </div>

      {/* Focused active lesson content */}
      {activeLesson && (
        <article className="pr-lesson-card">
          <div className="pr-lesson-card-header">
            <span className="pr-lesson-kicker">
              Lesson {activeLessonIndex + 1} of {lessons.length}
            </span>
            <h2>{activeLesson.title}</h2>
          </div>

          <div className="pr-lesson-content">
            {/* Concept explanation sections */}
            {activeLesson.content?.sections?.map((section) => (
              <section key={section.heading} className="pr-concept-section">
                <h3>{section.heading}</h3>
                {section.paragraphs?.map((paragraph, pIdx) => (
                  <p key={pIdx}>{paragraph}</p>
                ))}
              </section>
            ))}

            {/* Practical example */}
            {activeLesson.content?.practicalExample && (
              <div className="pr-callout pr-callout-example">
                <div className="pr-callout-head">
                  <Icon name="lightbulb" size={16} />
                  <strong>Practical Example</strong>
                </div>
                <p>{activeLesson.content.practicalExample}</p>
              </div>
            )}

            {/* Key takeaways */}
            {activeLesson.content?.keyTakeaways?.length > 0 && (
              <div className="pr-takeaways">
                <h3>Key Takeaways</h3>
                <ul>
                  {activeLesson.content.keyTakeaways.map((point) => (
                    <li key={point}>
                      <Icon name="checkCircle" size={15} />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Reflection prompt (stored locally only) */}
            {activeLesson.content?.reflectionPrompt && (
              <div className="pr-reflection">
                <label htmlFor={`reflection-${activeLesson.slug}`}>
                  <strong>Quick Reflection</strong>
                  <span>{activeLesson.content.reflectionPrompt}</span>
                </label>
                <textarea
                  id={`reflection-${activeLesson.slug}`}
                  rows={3}
                  value={reflection}
                  onChange={(event) => handleReflectionChange(event.target.value)}
                  placeholder="Write a brief note for yourself (saved only on this device)..."
                />
              </div>
            )}

            {/* Practice activity with submit & feedback */}
            {activeLesson.content?.activity && (
              <form className="pr-activity" onSubmit={handleSubmitAnswer}>
                <div className="pr-activity-header">
                  <span className="status-badge status-badge-blue">Practice Activity</span>
                  {activeLesson.content.scenario && (
                    <p className="pr-scenario-box">
                      <strong>Scenario: </strong>
                      {activeLesson.content.scenario}
                    </p>
                  )}
                  <h3>{activeLesson.content.activity.prompt}</h3>
                </div>

                <fieldset className="pr-options-group" disabled={submitting}>
                  <legend className="sr-only">Choose the best response</legend>
                  {activeLesson.content.activity.options.map((option) => {
                    const checked = selectedOption === option.id;
                    const isSubmittedOption = lessonFeedback?.optionId === option.id;
                    const stateClass = isSubmittedOption
                      ? lessonFeedback.isCorrect
                        ? " is-correct"
                        : " is-incorrect"
                      : "";

                    return (
                      <label
                        key={option.id}
                        className={`pr-option-card${checked ? " is-selected" : ""}${stateClass}`}
                      >
                        <input
                          type="radio"
                          name={`activity-${activeLesson.slug}`}
                          value={option.id}
                          checked={checked}
                          onChange={() => {
                            setSelectedOption(option.id);
                            setSubmitError(null);
                          }}
                        />
                        <span className="pr-option-letter">{option.id.toUpperCase()}</span>
                        <span className="pr-option-text">{option.label}</span>
                      </label>
                    );
                  })}
                </fieldset>

                {submitError && (
                  <div className="request-error pr-inline-error" role="alert">
                    <p>{submitError}</p>
                  </div>
                )}

                {lessonFeedback && (
                  <div
                    className={`pr-feedback ${lessonFeedback.isCorrect ? "pr-feedback-success" : "pr-feedback-warning"}`}
                    role="status"
                  >
                    <Icon name={lessonFeedback.isCorrect ? "checkCircle" : "alertCircle"} size={18} />
                    <div>
                      <strong>{lessonFeedback.isCorrect ? "Strong response" : "Consider another approach"}</strong>
                      <p>{lessonFeedback.feedback}</p>
                    </div>
                  </div>
                )}

                <div className="pr-activity-actions">
                  <button
                    type="submit"
                    className="primary-button"
                    disabled={!selectedOption || submitting}
                  >
                    {submitting ? "Checking..." : lessonFeedback ? "Check Answer Again" : "Submit Answer"}
                  </button>
                  {user && lessonFeedback?.isCorrect && !completedSlugs.has(activeLesson.slug) && (
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={completing}
                      onClick={handleMarkLessonComplete}
                    >
                      <Icon name="checkCircle" size={15} />
                      <span>{completing ? "Saving..." : "Mark Lesson Complete"}</span>
                    </button>
                  )}
                  {(lessonFeedback || selectedOption) && (
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={handleRetryActivity}
                    >
                      <Icon name="refresh" size={15} />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
                {completionMessage && (
                  <div className="pr-feedback pr-feedback-success" role="status">
                    <Icon name="checkCircle" size={16} />
                    <p>{completionMessage}</p>
                  </div>
                )}
              </form>
            )}
          </div>

          {/* Exercise footer navigation */}
          <footer className="pr-lesson-footer">
            <button
              type="button"
              className="secondary-button"
              disabled={activeLessonIndex === 0}
              onClick={() => setActiveLessonIndex((current) => Math.max(0, current - 1))}
            >
              <Icon name="arrowLeft" size={15} />
              <span>Previous Lesson</span>
            </button>

            <span className="pr-footer-indicator">
              {activeLessonIndex + 1} / {lessons.length}
            </span>

            {activeLessonIndex < lessons.length - 1 ? (
              <button
                type="button"
                className="primary-button"
                onClick={() => setActiveLessonIndex((current) => Math.min(lessons.length - 1, current + 1))}
              >
                <span>Next Lesson</span>
                <Icon name="arrowRight" size={15} />
              </button>
            ) : domainNode ? (
              <Link className="primary-button" to={`/practice?domain=${encodeURIComponent(domainNode.id)}`}>
                <span>Back to {domainNode.title}</span>
                <Icon name="arrowRight" size={15} />
              </Link>
            ) : (
              <Link className="primary-button" to="/practice">
                <span>All Practice Domains</span>
              </Link>
            )}
          </footer>
        </article>
      )}
    </div>
  );
}

export default function PracticePage() {
  const { user, ensureCsrfToken } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const topicParamId = searchParams.get("topic");
  const domainParamId = searchParams.get("domain");

  const [nodes, setNodes] = useState([]);
  const [practiceTopics, setPracticeTopics] = useState([]);
  const [dbHistory, setDbHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchText, setSearchText] = useState("");
  const [recentHistory, setRecentHistory] = useState(() => loadRecentPracticeHistory());

  const [topicDetail, setTopicDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState(null);

  const loadDbHistory = useCallback(async () => {
    if (!user) {
      setDbHistory([]);
      return;
    }
    try {
      const res = await apiRequest("/api/practice/history");
      setDbHistory(res.data?.history || []);
    } catch {
      setDbHistory([]);
    }
  }, [user]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [roadmapRes, practiceRes] = await Promise.all([
        apiRequest("/api/roadmap"),
        apiRequest("/api/practice/topics").catch(() => ({ data: { topics: [] } })),
      ]);
      setNodes(roadmapRes.data.nodes || []);
      setPracticeTopics(practiceRes.data?.topics || []);
      await loadDbHistory();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [loadDbHistory]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sections = useMemo(() => extractRoadmapSections(nodes), [nodes]);
  const orderedDomains = useMemo(
    () => getPreferredDomainOrder(sections.domains),
    [sections.domains],
  );

  const practiceTopicsByNodeId = useMemo(() => {
    const map = new Map();
    for (const topic of practiceTopics) {
      if (topic.roadmapNodeId) map.set(topic.roadmapNodeId, topic);
    }
    return map;
  }, [practiceTopics]);

  const practiceTopicsBySlug = useMemo(
    () => new Map(practiceTopics.map((topic) => [topic.slug, topic])),
    [practiceTopics],
  );

  const selectedTopicNode = useMemo(
    () => (topicParamId ? findNodeById(nodes, topicParamId) : null),
    [nodes, topicParamId],
  );

  const selectedDomainNode = useMemo(() => {
    if (domainParamId) return findNodeById(nodes, domainParamId);
    if (selectedTopicNode) {
      const path = getNodePath(nodes, selectedTopicNode.id);
      return path.find((n) => n.type === "DOMAIN") || null;
    }
    return null;
  }, [nodes, domainParamId, selectedTopicNode]);

  const selectedTopicHasContent = useMemo(
    () => Boolean(selectedTopicNode && findPracticeSummaryForNode(selectedTopicNode, practiceTopicsByNodeId, practiceTopicsBySlug)),
    [selectedTopicNode, practiceTopicsByNodeId, practiceTopicsBySlug],
  );

  const loadTopicDetail = useCallback(async () => {
    if (!selectedTopicNode || !selectedTopicHasContent) {
      setTopicDetail(null);
      setDetailError(null);
      setLoadingDetail(false);
      return;
    }
    setLoadingDetail(true);
    setDetailError(null);
    try {
      const response = await apiRequest(`/api/practice/topics/${encodeURIComponent(selectedTopicNode.id)}`);
      setTopicDetail(response.data.topic);
    } catch (requestError) {
      setDetailError(getApiErrorMessage(requestError));
      setTopicDetail(null);
    } finally {
      setLoadingDetail(false);
    }
  }, [selectedTopicNode, selectedTopicHasContent]);

  useEffect(() => {
    loadTopicDetail();
  }, [loadTopicDetail]);

  const normalizedQuery = searchText.trim().toLocaleLowerCase();

  const matchingTopicsAcrossDomains = useMemo(() => {
    if (!normalizedQuery) return [];
    const results = [];
    for (const domain of orderedDomains) {
      for (const topic of domain.children || []) {
        if (`${topic.title} ${domain.title}`.toLocaleLowerCase().includes(normalizedQuery)) {
          results.push({ topic, domain });
        }
      }
    }
    return results;
  }, [normalizedQuery, orderedDomains]);

  const filteredDomains = useMemo(() => {
    if (!normalizedQuery) return orderedDomains;
    return orderedDomains.filter((domain) => {
      if (domain.title.toLocaleLowerCase().includes(normalizedQuery)) return true;
      return (domain.children || []).some((topic) => topic.title.toLocaleLowerCase().includes(normalizedQuery));
    });
  }, [normalizedQuery, orderedDomains]);

  const filteredDomainTopics = useMemo(() => {
    if (!selectedDomainNode) return [];
    const children = selectedDomainNode.children || [];
    if (!normalizedQuery) return children;
    return children.filter((topic) => topic.title.toLocaleLowerCase().includes(normalizedQuery));
  }, [selectedDomainNode, normalizedQuery]);

  // Prefer persisted PostgreSQL history when authenticated
  const validRecentHistory = useMemo(() => {
    if (user && dbHistory.length > 0) {
      return dbHistory.map((item) => {
        const matchedNode = nodes.flatMap((n) => n.children || []).flatMap((b) => b.children || []).flatMap((d) => d.children || []).find((t) => t.slug === item.topic.slug);
        return {
          topicId: matchedNode?.id || item.topic.slug,
          topicTitle: item.topic.title,
          lessonSlug: item.lesson.slug,
          lessonTitle: item.lesson.title,
          isCorrect: item.status === "COMPLETED" || Boolean(item.activityCompletedAt),
          timestamp: item.updatedAt,
          completed: item.status === "COMPLETED",
        };
      });
    }
    return recentHistory.filter((entry) => Boolean(findNodeById(nodes, entry.topicId)));
  }, [user, dbHistory, recentHistory, nodes]);

  if (loading) {
    return (
      <section className="pr-page">
        <header className="rm-overview-header">
          <div className="rm-header-copy">
            <p className="eyebrow">Learning Workspace</p>
            <h1>Practice &amp; Learn</h1>
            <p className="rm-subtitle">Loading available learning domains and practice topics.</p>
          </div>
        </header>
        <div className="rm-state-card">
          <LoadingState label="Loading practice workspace..." />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="pr-page">
        <header className="rm-overview-header">
          <div className="rm-header-copy">
            <p className="eyebrow">Learning Workspace</p>
            <h1>Practice &amp; Learn</h1>
          </div>
        </header>
        <div className="request-error" role="alert">
          <p>{error}</p>
          <button type="button" className="secondary-button" onClick={loadData}>Try again</button>
        </div>
      </section>
    );
  }

  if (orderedDomains.length === 0) {
    return (
      <section className="pr-page">
        <header className="rm-overview-header">
          <div className="rm-header-copy">
            <p className="eyebrow">Learning Workspace</p>
            <h1>Practice &amp; Learn</h1>
          </div>
        </header>
        <EmptyState
          title="Practice workspace unavailable"
          description="No published learning domains are available yet."
        />
      </section>
    );
  }

  // Handle invalid/stale topic UUID gracefully
  if (topicParamId && !selectedTopicNode) {
    return (
      <section className="pr-page">
        <EmptyState
          title="Topic not found"
          description="We could not locate that topic in the published roadmap."
          action={<Link className="primary-button" to="/practice">Return to Practice &amp; Learn</Link>}
        />
      </section>
    );
  }

  // 1. FOCUSED TOPIC LEARNING WORKSPACE
  if (selectedTopicNode) {
    return (
      <section className="pr-page pr-focused-page">
        <div className="rm-workspace-topbar">
          <nav className="rm-breadcrumbs" aria-label="Breadcrumb">
            <Link className="rm-breadcrumb-btn" to="/practice">Practice &amp; Learn</Link>
            {selectedDomainNode && (
              <>
                <Icon name="chevronRight" size={14} className="rm-breadcrumb-sep" />
                <Link
                  className="rm-breadcrumb-btn"
                  to={`/practice?domain=${encodeURIComponent(selectedDomainNode.id)}`}
                >
                  {selectedDomainNode.title}
                </Link>
              </>
            )}
            <Icon name="chevronRight" size={14} className="rm-breadcrumb-sep" />
            <span className="rm-breadcrumb-current" aria-current="page">{selectedTopicNode.title}</span>
          </nav>

          <div className="rm-topbar-actions">
            <Link
              className="rm-ghost-btn"
              to={`/roadmap?node=${encodeURIComponent(selectedTopicNode.id)}`}
            >
              <Icon name="roadmap" size={15} />
              <span>Return to Roadmap</span>
            </Link>
          </div>
        </div>

        <TopicLearningWorkspace
          topicNode={selectedTopicNode}
          domainNode={selectedDomainNode}
          practiceDetail={topicDetail}
          loadingDetail={loadingDetail}
          detailError={detailError}
          onRetryDetail={loadTopicDetail}
          onRecordHistory={(next) => {
            setRecentHistory(next);
            loadDbHistory();
          }}
          user={user}
          ensureCsrfToken={ensureCsrfToken}
          onDbProgressUpdated={loadDbHistory}
        />
      </section>
    );
  }

  // 2. DOMAIN PRACTICE VIEW
  if (selectedDomainNode) {
    const domainTopicCount = getTopicCountLabel(selectedDomainNode);
    const domainStatus = getDomainPracticeStatus(selectedDomainNode, practiceTopicsByNodeId, practiceTopicsBySlug);

    return (
      <section className="pr-page">
        <div className="rm-workspace-topbar">
          <nav className="rm-breadcrumbs" aria-label="Breadcrumb">
            <Link className="rm-breadcrumb-btn" to="/practice">Practice &amp; Learn</Link>
            <Icon name="chevronRight" size={14} className="rm-breadcrumb-sep" />
            <span className="rm-breadcrumb-current" aria-current="page">{selectedDomainNode.title}</span>
          </nav>

          <div className="rm-topbar-actions">
            <Link
              className="rm-ghost-btn"
              to={`/roadmap?node=${encodeURIComponent(selectedDomainNode.id)}`}
            >
              <Icon name="roadmap" size={15} />
              <span>Return to Roadmap</span>
            </Link>
          </div>
        </div>

        <header className="pr-domain-hero">
          <div className="pr-domain-hero-left">
            <span className={`rm-domain-icon rm-accent-${selectedDomainNode.slug === "assessment-interview" ? "slate" : "blue"}`}>
              <Icon name={getDomainIcon(selectedDomainNode.slug, selectedDomainNode.type)} size={22} />
            </span>
            <div>
              <div className="rm-detail-eyebrow-row">
                <span className="rm-detail-type">{formatNodeType(selectedDomainNode.type, selectedDomainNode.slug)}</span>
                {domainStatus && (
                  <span className={`status-badge status-badge-${domainStatus.tone}`}>{domainStatus.label}</span>
                )}
              </div>
              <h1>{selectedDomainNode.title}</h1>
              <p className="rm-subtitle">{getDomainDescription(selectedDomainNode)}</p>
            </div>
          </div>

          {domainTopicCount && (
            <div className="pr-domain-hero-meta">
              <span className="rm-section-count">{domainTopicCount}</span>
            </div>
          )}
        </header>

        {/* Domain topic list */}
        <section className="rm-section">
          <div className="pr-list-toolbar">
            <h2>Topics in {selectedDomainNode.title}</h2>
            {(selectedDomainNode.children?.length || 0) > 0 && (
              <label className="rm-search-field pr-search-compact">
                <Icon name="search" size={15} className="rm-search-icon" />
                <input
                  type="search"
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                  placeholder={`Search ${selectedDomainNode.title} topics...`}
                  aria-label="Search domain topics"
                />
              </label>
            )}
          </div>

          {filteredDomainTopics.length === 0 ? (
            <EmptyState
              title={searchText.trim() ? "No matching topics" : "No topics listed yet"}
              description={
                searchText.trim()
                  ? `No topics in ${selectedDomainNode.title} match "${searchText.trim()}".`
                  : "Topic labels for this domain have not been added yet."
              }
            />
          ) : (
            <div className="pr-topic-list">
              {filteredDomainTopics.map((topic) => {
                const practiceInfo = findPracticeSummaryForNode(topic, practiceTopicsByNodeId, practiceTopicsBySlug);
                return (
                  <article key={topic.id} className="pr-topic-row">
                    <div className="pr-topic-row-main">
                      <span className={`rm-tree-icon rm-tree-icon-topic${practiceInfo ? " is-ready" : ""}`}>
                        <Icon name={practiceInfo ? "bookOpen" : getDomainIcon(topic.slug, topic.type)} size={16} />
                      </span>
                      <div className="pr-topic-row-copy">
                        <h3>{topic.title}</h3>
                        <p>
                          {practiceInfo
                            ? practiceInfo.overview
                            : "Practice materials are not available right now."}
                        </p>
                      </div>
                    </div>

                    <div className="pr-topic-row-right">
                      {practiceInfo ? (
                        <>
                          <span className="status-badge status-badge-success">
                            {practiceInfo.lessonCount} {practiceInfo.lessonCount === 1 ? "lesson" : "lessons"}
                          </span>
                          <Link
                            to={`/practice?topic=${encodeURIComponent(topic.id)}`}
                            className="primary-button pr-row-btn"
                          >
                            <span>Start Practice</span>
                            <Icon name="arrowRight" size={14} />
                          </Link>
                        </>
                      ) : (
                        <Link
                          to={`/practice?topic=${encodeURIComponent(topic.id)}`}
                          className="secondary-button pr-row-btn"
                        >
                          <span>View topic</span>
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </section>
    );
  }

  // 3. INITIAL PRACTICE & LEARN WORKSPACE
  return (
    <section className="pr-page">
      <header className="rm-overview-header">
        <div className="rm-header-copy">
          <p className="eyebrow">Learning Workspace</p>
          <h1>Practice &amp; Learn</h1>
          <p className="rm-subtitle">
            Select a domain to review structured lessons and interactive activities, or search directly for a topic from your roadmap.
          </p>
        </div>
        <div className="rm-overview-actions">
          <Link to="/roadmap" className="secondary-button">
            <Icon name="roadmap" size={16} />
            <span>Open Roadmap</span>
          </Link>
        </div>
      </header>

      {/* Search bar */}
      <div className="pr-search-bar">
        <label className="rm-search-field pr-search-large">
          <Icon name="search" size={17} className="rm-search-icon" />
          <input
            type="search"
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Search domains or topics (e.g., Algebra, Agile, Linked Lists)..."
            aria-label="Search practice domains and topics"
          />
          {searchText && (
            <button
              type="button"
              className="pr-search-clear"
              aria-label="Clear search"
              onClick={() => setSearchText("")}
            >
              <Icon name="x" size={15} />
            </button>
          )}
        </label>
      </div>

      {/* Live topic search results */}
      {normalizedQuery && (
        <section className="rm-section" aria-label="Matching topics">
          <div className="rm-section-header">
            <div>
              <h2>Matching Topics</h2>
              <p>Results matching &ldquo;{searchText.trim()}&rdquo; across all domains.</p>
            </div>
            <span className="rm-section-count">{matchingTopicsAcrossDomains.length} found</span>
          </div>

          {matchingTopicsAcrossDomains.length === 0 ? (
            <EmptyState
              title="No matching topics found"
              description="Try another keyword such as Agile, Algebra, Arrays, or Grammar."
            />
          ) : (
            <div className="pr-topic-list">
              {matchingTopicsAcrossDomains.map(({ topic, domain }) => {
                const practiceInfo = findPracticeSummaryForNode(topic, practiceTopicsByNodeId, practiceTopicsBySlug);
                return (
                  <article key={topic.id} className="pr-topic-row">
                    <div className="pr-topic-row-main">
                      <span className="rm-tree-icon rm-tree-icon-topic">
                        <Icon name={getDomainIcon(domain.slug, domain.type)} size={16} />
                      </span>
                      <div className="pr-topic-row-copy">
                        <h3>{topic.title}</h3>
                        <p>{domain.title}</p>
                      </div>
                    </div>
                    <div className="pr-topic-row-right">
                      {practiceInfo ? (
                        <>
                          <span className="status-badge status-badge-success">Interactive</span>
                          <Link to={`/practice?topic=${encodeURIComponent(topic.id)}`} className="primary-button pr-row-btn">
                            <span>Start Practice</span>
                            <Icon name="arrowRight" size={14} />
                          </Link>
                        </>
                      ) : (
                        <Link to={`/practice?topic=${encodeURIComponent(topic.id)}`} className="secondary-button pr-row-btn">
                          <span>View topic</span>
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Recently attempted — ONLY shown when real attempt history exists */}
      {!normalizedQuery && validRecentHistory.length > 0 && (
        <section className="rm-section" aria-labelledby="recent-heading">
          <div className="rm-section-header">
            <div>
              <h2 id="recent-heading">Recently Attempted</h2>
              <p>Topics where you have submitted a practice response on this device.</p>
            </div>
          </div>
          <div className="pr-recent-grid">
            {validRecentHistory.slice(0, 4).map((entry) => (
              <Link
                key={`${entry.topicId}-${entry.lessonSlug}`}
                to={`/practice?topic=${encodeURIComponent(entry.topicId)}`}
                className="pr-recent-card"
              >
                <div className="pr-recent-top">
                  <span className={`status-badge ${entry.isCorrect ? "status-badge-success" : "status-badge-warning"}`}>
                    {entry.isCorrect ? "Strong response" : "Needs review"}
                  </span>
                  <span className="pr-recent-time">{formatRelativeTime(entry.timestamp)}</span>
                </div>
                <strong>{entry.topicTitle}</strong>
                <span>{entry.lessonTitle}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Ready to practice spotlight (only real authored content) */}
      {!normalizedQuery && practiceTopics.length > 0 && (
        <section className="rm-section" aria-labelledby="available-practice-heading">
          <div className="rm-section-header">
            <div>
              <h2 id="available-practice-heading">Available Practice Topics</h2>
              <p>Guided lessons and scenario activities ready to start.</p>
            </div>
            <span className="status-badge status-badge-success">{practiceTopics.length} available</span>
          </div>

          <div className="pr-ready-grid">
            {practiceTopics.map((topic) => {
              const targetId = topic.roadmapNodeId || topic.slug;
              return (
                <article key={topic.slug} className="pr-ready-card">
                  <div className="pr-ready-card-top">
                    <span className="rm-domain-icon rm-accent-navy">
                      <Icon name="personality" size={18} />
                    </span>
                    <span className="status-badge status-badge-blue">
                      {topic.lessonCount} {topic.lessonCount === 1 ? "lesson" : "lessons"}
                    </span>
                  </div>
                  <div className="pr-ready-card-body">
                    <span className="pr-ready-domain">{topic.domainTitle}</span>
                    <h3>{topic.title}</h3>
                    <p>{topic.overview}</p>
                  </div>
                  <div className="pr-ready-card-footer">
                    <Link
                      to={`/practice?topic=${encodeURIComponent(targetId)}`}
                      className="primary-button full-width"
                    >
                      <span>Start Practice</span>
                      <Icon name="arrowRight" size={15} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Learning Domain Navigation (matches Roadmap) */}
      <section className="rm-section" aria-labelledby="practice-domains-heading">
        <div className="rm-section-header">
          <div>
            <h2 id="practice-domains-heading">Browse by Learning Domain</h2>
            <p>Explore topics across each learning domain.</p>
          </div>
          <span className="rm-section-count">{filteredDomains.length} domains</span>
        </div>

        <div className="rm-domain-grid">
          {filteredDomains.map((domain) => {
            const topicCountLabel = getTopicCountLabel(domain);
            const practiceStatus = getDomainPracticeStatus(domain, practiceTopicsByNodeId, practiceTopicsBySlug);
            const iconName = getDomainIcon(domain.slug, domain.type);

            return (
              <article key={domain.id} className="rm-domain-card">
                <div className="rm-domain-card-top">
                  <span className={`rm-domain-icon rm-accent-${domain.slug === "assessment-interview" ? "slate" : "blue"}`}>
                    <Icon name={iconName} size={20} />
                  </span>
                  {practiceStatus && (
                    <span className={`status-badge status-badge-${practiceStatus.tone}`}>
                      {practiceStatus.label}
                    </span>
                  )}
                </div>

                <div className="rm-domain-card-body">
                  <h3>{domain.title}</h3>
                  <p>{getDomainDescription(domain)}</p>
                </div>

                {topicCountLabel && (
                  <div className="rm-domain-card-meta">
                    <span className="rm-inventory-tag">{topicCountLabel}</span>
                  </div>
                )}

                <div className="rm-domain-card-footer">
                  <button
                    type="button"
                    className="rm-card-action"
                    onClick={() => setSearchParams({ domain: domain.id })}
                  >
                    <span>Open domain</span>
                    <Icon name="chevronRight" size={16} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </section>
  );
}
