import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiRequest, getApiErrorMessage } from "../services/api.js";
import Icon from "../components/common/Icon.jsx";
import LoadingState from "../components/common/LoadingState.jsx";
import EmptyState from "../components/common/EmptyState.jsx";
import CbtExamWorkspace from "../components/assessment/CbtExamWorkspace.jsx";
import { extractRoadmapSections } from "../components/roadmap/roadmapMeta.js";

function hasAnswerValue(value) {
  if (value === undefined || value === null || value === "") return false;
  if (Array.isArray(value)) return value.length > 0;
  return true;
}

export default function AssessmentsPage() {
  const { user, ensureCsrfToken } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const attemptParamId = searchParams.get("attempt");

  const [aiStatus, setAiStatus] = useState(null);
  const [domains, setDomains] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [attempts, setAttempts] = useState([]);
  const [filterTopicId, setFilterTopicId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Generation form state
  const [genTopicId, setGenTopicId] = useState("");
  const [genDifficulty, setGenDifficulty] = useState("MEDIUM");
  const [genCount, setGenCount] = useState(5);
  const [genType, setGenType] = useState("SINGLE_MCQ");
  const [genExamMode, setGenExamMode] = useState("FORMAL");
  const [genProctoring, setGenProctoring] = useState(false);
  const [genNegativeMarks, setGenNegativeMarks] = useState(0);
  const [generating, setGenerating] = useState(false);
  const [genNotice, setGenNotice] = useState(null);

  // Active CBT Exam / Post-submission Review state
  const [activeAttempt, setActiveAttempt] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [responses, setResponses] = useState({});
  const [visitedIds, setVisitedIds] = useState(() => new Set());
  const [markedReviewIds, setMarkedReviewIds] = useState(() => new Set());
  const [currentIdx, setCurrentIdx] = useState(0);
  const [savingState, setSavingState] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(null);
  const autoSubmittedRef = useRef(false);

  const allTopics = useMemo(
    () => domains.flatMap((d) => (d.children || []).map((t) => ({ id: t.id, title: t.title, domainTitle: d.title }))),
    [domains],
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statusRes, roadmapRes, assessRes] = await Promise.all([
        apiRequest("/api/ai/status").catch(() => ({ data: { available: false } })),
        apiRequest("/api/roadmap").catch(() => ({ data: { nodes: [] } })),
        apiRequest(filterTopicId ? `/api/assessments?topicId=${encodeURIComponent(filterTopicId)}` : "/api/assessments"),
      ]);
      setAiStatus(statusRes.data);
      const sections = extractRoadmapSections(roadmapRes.data.nodes || []);
      setDomains(sections.domains);
      setAssessments(assessRes.data.assessments || []);
      if (!genTopicId && sections.domains[0]?.children?.[0]) {
        setGenTopicId(sections.domains[0].children[0].id);
      }

      if (user) {
        const histRes = await apiRequest("/api/assessments/attempts");
        setAttempts(histRes.data.attempts || []);
      } else {
        setAttempts([]);
      }
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [user, filterTopicId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadData();
  }, [loadData]);

  const applyAttemptPayload = useCallback((payload, updateUrl = true) => {
    const attempt = payload.attempt;
    const loadedQuestions = payload.questions || [];
    const loadedResponses = payload.responses || {};
    const initialVisited = new Set(Array.isArray(attempt.visitedQuestionIds) ? attempt.visitedQuestionIds : []);
    if (loadedQuestions[0] && initialVisited.size === 0) {
      initialVisited.add(loadedQuestions[0].id);
    }
    const initialMarked = new Set(Array.isArray(attempt.markedReviewIds) ? attempt.markedReviewIds : []);

    autoSubmittedRef.current = false;
    setActiveAttempt(attempt);
    setQuestions(loadedQuestions);
    setResponses(loadedResponses);
    setVisitedIds(initialVisited);
    setMarkedReviewIds(initialMarked);
    setCurrentIdx(0);
    setSavingState("");
    if (updateUrl) {
      setSearchParams({ attempt: attempt.id });
    }
  }, [setSearchParams]);

  // Restore active/review attempt across browser refresh using ?attempt=<id>
  useEffect(() => {
    if (!user || !attemptParamId) return;
    if (activeAttempt?.id === attemptParamId) return;
    let active = true;
    apiRequest(`/api/assessments/attempts/${encodeURIComponent(attemptParamId)}`)
      .then((res) => {
        if (active) applyAttemptPayload(res.data, false);
      })
      .catch((requestError) => {
        if (active) {
          setError(getApiErrorMessage(requestError));
          setSearchParams({});
        }
      });
    return () => {
      active = false;
    };
  }, [user, attemptParamId, activeAttempt?.id, applyAttemptPayload, setSearchParams]);

  const submitExam = useCallback(async () => {
    if (!activeAttempt || submitting || activeAttempt.status !== "IN_PROGRESS") return;
    setSubmitting(true);
    setError(null);
    setSavingState("Submitting examination...");
    try {
      const token = await ensureCsrfToken();
      const res = await apiRequest(`/api/assessments/attempts/${encodeURIComponent(activeAttempt.id)}/submit`, {
        method: "POST",
        headers: { "X-CSRF-Token": token },
      });
      applyAttemptPayload(res.data, true);
      await loadData();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
      setSavingState("");
    } finally {
      setSubmitting(false);
    }
  }, [activeAttempt, submitting, ensureCsrfToken, applyAttemptPayload, loadData]);

  // Countdown timer with automatic server-side submission on expiry
  useEffect(() => {
    if (!activeAttempt || activeAttempt.status !== "IN_PROGRESS" || !activeAttempt.expiresAt) {
      setSecondsLeft(null);
      return;
    }

    const tick = () => {
      const remaining = Math.floor((new Date(activeAttempt.expiresAt).getTime() - Date.now()) / 1000);
      setSecondsLeft(Math.max(0, remaining));
      if (remaining <= 0 && !autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        submitExam();
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [activeAttempt?.id, activeAttempt?.status, activeAttempt?.expiresAt, submitExam]);

  const syncNavigationState = useCallback(async (patch) => {
    if (!activeAttempt || activeAttempt.status !== "IN_PROGRESS") return;
    try {
      const token = await ensureCsrfToken();
      await apiRequest(`/api/assessments/attempts/${encodeURIComponent(activeAttempt.id)}/state`, {
        method: "PUT",
        headers: { "X-CSRF-Token": token },
        body: JSON.stringify(patch),
      });
    } catch {
      // Non-blocking sync warning kept quiet unless fatal
    }
  }, [activeAttempt, ensureCsrfToken]);

  const handleSelectQuestion = useCallback((nextIdx) => {
    const targetQ = questions[nextIdx];
    if (!targetQ) return;
    setCurrentIdx(nextIdx);
    if (activeAttempt?.status === "IN_PROGRESS" && !visitedIds.has(targetQ.id)) {
      setVisitedIds((current) => {
        const next = new Set(current);
        next.add(targetQ.id);
        return next;
      });
      syncNavigationState({ visitedQuestionId: targetQ.id });
    }
  }, [questions, activeAttempt?.status, visitedIds, syncNavigationState]);

  const persistAnswer = useCallback(async (questionId, value) => {
    if (!activeAttempt || activeAttempt.status !== "IN_PROGRESS") return true;
    setSavingState("Saving...");
    try {
      const token = await ensureCsrfToken();
      if (!hasAnswerValue(value)) {
        await apiRequest(
          `/api/assessments/attempts/${encodeURIComponent(activeAttempt.id)}/answers/${encodeURIComponent(questionId)}`,
          {
            method: "DELETE",
            headers: { "X-CSRF-Token": token },
          },
        );
        setSavingState("Response cleared");
      } else {
        await apiRequest(
          `/api/assessments/attempts/${encodeURIComponent(activeAttempt.id)}/answers/${encodeURIComponent(questionId)}`,
          {
            method: "PUT",
            headers: { "X-CSRF-Token": token },
            body: JSON.stringify({ answer: value }),
          },
        );
        setSavingState("Saved");
      }
      return true;
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
      setSavingState("Save failed");
      return false;
    }
  }, [activeAttempt, ensureCsrfToken]);

  const handleDraftChange = useCallback((questionId, value) => {
    setResponses((current) => ({ ...current, [questionId]: value }));
    setVisitedIds((current) => {
      if (current.has(questionId)) return current;
      const next = new Set(current);
      next.add(questionId);
      return next;
    });
    // Persist response immediately so refreshes preserve real state
    persistAnswer(questionId, value);
  }, [persistAnswer]);

  const handleSaveAndNext = useCallback(async (questionId) => {
    const val = responses[questionId];
    const ok = await persistAnswer(questionId, hasAnswerValue(val) ? val : null);
    if (!ok) return;

    // Clear "marked for review" when saving normally
    if (markedReviewIds.has(questionId)) {
      setMarkedReviewIds((current) => {
        const next = new Set(current);
        next.delete(questionId);
        return next;
      });
      await syncNavigationState({
        visitedQuestionId: questionId,
        markedForReviewQuestionId: questionId,
        markedForReview: false,
      });
    } else {
      await syncNavigationState({ visitedQuestionId: questionId });
    }

    if (currentIdx < questions.length - 1) {
      handleSelectQuestion(currentIdx + 1);
    }
  }, [responses, persistAnswer, markedReviewIds, syncNavigationState, currentIdx, questions.length, handleSelectQuestion]);

  const handleMarkReviewAndNext = useCallback(async (questionId) => {
    const val = responses[questionId];
    if (hasAnswerValue(val)) {
      await persistAnswer(questionId, val);
    }
    setMarkedReviewIds((current) => {
      const next = new Set(current);
      next.add(questionId);
      return next;
    });
    await syncNavigationState({
      visitedQuestionId: questionId,
      markedForReviewQuestionId: questionId,
      markedForReview: true,
    });
    setSavingState("Marked for review");
    if (currentIdx < questions.length - 1) {
      handleSelectQuestion(currentIdx + 1);
    }
  }, [responses, persistAnswer, syncNavigationState, currentIdx, questions.length, handleSelectQuestion]);

  const handleClearResponse = useCallback(async (questionId) => {
    setResponses((current) => {
      const next = { ...current };
      delete next[questionId];
      return next;
    });
    await persistAnswer(questionId, null);
  }, [persistAnswer]);

  async function handleGenerate(event) {
    event.preventDefault();
    if (!genTopicId || generating) return;
    setGenerating(true);
    setError(null);
    setGenNotice(null);
    try {
      const token = await ensureCsrfToken();
      const res = await apiRequest("/api/assessments/generate", {
        method: "POST",
        headers: { "X-CSRF-Token": token },
        body: JSON.stringify({
          roadmapNodeId: genTopicId,
          difficulty: genDifficulty,
          examMode: genExamMode,
          questionTypes: [genType],
          count: Number(genCount),
          timeLimitSeconds: Math.max(180, Number(genCount) * 90),
          negativeMarks: genExamMode === "PRACTICE" ? 0 : Number(genNegativeMarks),
          proctoringEnabled: genExamMode === "FORMAL" ? genProctoring : false,
        }),
      });
      const summary = res.data.validationSummary;
      if (res.data.assessment) {
        setGenNotice(
          `Created assessment with ${summary.approved} validated question${summary.approved === 1 ? "" : "s"}.`,
        );
        await loadData();
      } else {
        setGenNotice(res.data.message || "Generated questions required review before publishing.");
      }
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setGenerating(false);
    }
  }

  async function handleStartAssessment(assessmentId) {
    setError(null);
    try {
      const token = await ensureCsrfToken();
      const res = await apiRequest(`/api/assessments/${encodeURIComponent(assessmentId)}/attempts`, {
        method: "POST",
        headers: { "X-CSRF-Token": token },
      });
      applyAttemptPayload(res.data, true);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  async function handleOpenAttempt(attemptId) {
    setError(null);
    try {
      const res = await apiRequest(`/api/assessments/attempts/${encodeURIComponent(attemptId)}`);
      applyAttemptPayload(res.data, true);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  function handleExitExam() {
    setActiveAttempt(null);
    setQuestions([]);
    setResponses({});
    setVisitedIds(new Set());
    setMarkedReviewIds(new Set());
    setSavingState("");
    setSearchParams({});
    loadData();
  }

  if (loading && !activeAttempt) {
    return (
      <section className="pr-page">
        <header className="rm-overview-header">
          <div className="rm-header-copy">
            <p className="eyebrow">Assessments</p>
            <h1>Tests &amp; Assessments</h1>
          </div>
        </header>
        <div className="rm-state-card">
          <LoadingState label="Loading assessments..." />
        </div>
      </section>
    );
  }

  // Native Fun2Learn CBT Examination Workspace (distraction-free overlay using Fun2Learn design system)
  if (activeAttempt) {
    return (
      <CbtExamWorkspace
        attempt={activeAttempt}
        questions={questions}
        responses={responses}
        visitedIds={visitedIds}
        markedReviewIds={markedReviewIds}
        candidate={user}
        secondsLeft={secondsLeft}
        savingState={savingState}
        submitting={submitting}
        error={error}
        currentIdx={currentIdx}
        onSelectQuestion={handleSelectQuestion}
        onDraftChange={handleDraftChange}
        onSaveAndNext={handleSaveAndNext}
        onMarkReviewAndNext={handleMarkReviewAndNext}
        onClearResponse={handleClearResponse}
        onSubmitExam={submitExam}
        onRetryAssessment={() => handleStartAssessment(activeAttempt.assessmentId)}
        onExit={handleExitExam}
        proctoringConsentGranted={Boolean(activeAttempt.proctoringConsentAt)}
        onGrantProctoringConsent={async () => {
          try {
            const token = await ensureCsrfToken();
            const res = await apiRequest(`/api/assessments/attempts/${encodeURIComponent(activeAttempt.id)}/proctoring-consent`, {
              method: "POST",
              headers: { "X-CSRF-Token": token },
            });
            setActiveAttempt((curr) => curr ? { ...curr, proctoringConsentAt: res.data.proctoringConsentAt } : curr);
          } catch {
            /* ignore transient error */
          }
        }}
        onLogProctoringEvent={async (eventType, detail) => {
          try {
            const token = await ensureCsrfToken();
            await apiRequest(`/api/assessments/attempts/${encodeURIComponent(activeAttempt.id)}/proctoring-events`, {
              method: "POST",
              headers: { "X-CSRF-Token": token },
              body: JSON.stringify({ eventType, detail }),
            });
          } catch {
            /* ignore transient error */
          }
        }}
      />
    );
  }

  return (
    <section className="pr-page">
      <header className="rm-overview-header">
        <div className="rm-header-copy">
          <p className="eyebrow">Assessments</p>
          <h1>Tests &amp; Assessments</h1>
          <p className="rm-subtitle">
            Take topic-specific CBT examinations with server-side grading, instant review, and attempt history.
          </p>
        </div>
      </header>

      {error && (
        <div className="request-error" role="alert">
          <p>{error}</p>
          <button type="button" className="secondary-button" onClick={loadData}>Retry</button>
        </div>
      )}

      {genNotice && (
        <div className="pr-feedback pr-feedback-success" role="status">
          <Icon name="checkCircle" size={17} />
          <div>
            <strong>Assessment ready</strong>
            <p>{genNotice}</p>
          </div>
        </div>
      )}

      {/* AI Assessment Generator */}
      <section className="rm-panel-card as-generator-card">
        <div className="rm-section-header">
          <div>
            <h2>Generate Topic Assessment</h2>
            <p>Create a validated assessment aligned to any roadmap topic using Gemini AI.</p>
          </div>
          {aiStatus && !aiStatus.available && (
            <span className="status-badge status-badge-muted">AI offline</span>
          )}
        </div>

        {!user ? (
          <div className="as-inline-signin">
            <p>Sign in to generate topic assessments and track your scores.</p>
            <Link className="primary-button" to="/signin">Sign in</Link>
          </div>
        ) : (
          <form className="as-gen-form as-gen-form-wide" onSubmit={handleGenerate}>
            <label>
              <span>Topic</span>
              <select value={genTopicId} onChange={(e) => setGenTopicId(e.target.value)} required>
                {allTopics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.domainTitle} — {topic.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Difficulty</span>
              <select value={genDifficulty} onChange={(e) => setGenDifficulty(e.target.value)}>
                <option value="EASY">Easy</option>
                <option value="MEDIUM">Medium</option>
                <option value="HARD">Hard</option>
              </select>
            </label>
            <label>
              <span>Question Type</span>
              <select value={genType} onChange={(e) => setGenType(e.target.value)}>
                <option value="SINGLE_MCQ">Single-select MCQ</option>
                <option value="MULTIPLE_SELECT">Multiple-select MCQ</option>
                <option value="TRUE_FALSE">True / False</option>
                <option value="FILL_BLANK">Fill in the blanks</option>
                <option value="NUMERICAL">Numerical</option>
                <option value="SCENARIO">Scenario MCQ</option>
              </select>
            </label>
            <label>
              <span>Questions</span>
              <select value={genCount} onChange={(e) => setGenCount(Number(e.target.value))}>
                <option value={3}>3</option>
                <option value={5}>5</option>
                <option value={10}>10</option>
              </select>
            </label>
            <label>
              <span>Mode</span>
              <select value={genExamMode} onChange={(e) => setGenExamMode(e.target.value)}>
                <option value="FORMAL">Formal Exam (Timed)</option>
                <option value="PRACTICE">Practice Mode (Untimed)</option>
              </select>
            </label>
            {genExamMode === "FORMAL" && (
              <label className="as-check-inline">
                <input
                  type="checkbox"
                  checked={genProctoring}
                  onChange={(e) => setGenProctoring(e.target.checked)}
                />
                <span>Consent-based monitoring</span>
              </label>
            )}
            <label>
              <span>Negative Marking</span>
              <select
                value={genNegativeMarks}
                onChange={(e) => setGenNegativeMarks(Number(e.target.value))}
                disabled={genExamMode === "PRACTICE"}
              >
                <option value={0}>None</option>
                <option value={0.25}>−0.25</option>
                <option value={0.5}>−0.50</option>
                <option value={1}>−1.00</option>
              </select>
            </label>
            <button
              type="submit"
              className="primary-button"
              disabled={generating || !genTopicId || !aiStatus?.available}
            >
              {generating ? "Generating..." : "Generate Assessment"}
            </button>
          </form>
        )}
      </section>

      {/* Published assessments list */}
      <section className="rm-section">
        <div className="pr-list-toolbar">
          <h2>Available Assessments</h2>
          <select
            className="as-filter-select"
            value={filterTopicId}
            onChange={(e) => setFilterTopicId(e.target.value)}
            aria-label="Filter assessments by topic"
          >
            <option value="">All topics</option>
            {allTopics.map((t) => (
              <option key={t.id} value={t.id}>{t.title}</option>
            ))}
          </select>
        </div>

        {assessments.length === 0 ? (
          <EmptyState
            title="No assessments available yet"
            description="Generate a topic assessment above to start practicing, or select another topic filter."
          />
        ) : (
          <div className="pr-topic-list">
            {assessments.map((item) => (
              <article key={item.id} className="pr-topic-row">
                <div className="pr-topic-row-main">
                  <span className="rm-tree-icon rm-tree-icon-topic is-ready">
                    <Icon name="assessment" size={16} />
                  </span>
                  <div className="pr-topic-row-copy">
                    <h3>{item.title}</h3>
                    <p>
                      {item.topicTitle} · {item.questionCount} questions
                      {item.timeLimitSeconds ? ` · ${Math.round(item.timeLimitSeconds / 60)} min` : ""}
                      {item.negativeMarks > 0 ? ` · −${item.negativeMarks} negative marking` : ""}
                    </p>
                  </div>
                </div>
                <div className="pr-topic-row-right">
                  <span className={`status-badge ${item.examMode === "PRACTICE" ? "status-badge-muted" : "status-badge-blue"}`}>
                    {item.examMode === "PRACTICE" ? "Practice" : "Formal Exam"}
                  </span>
                  {item.difficulty && <span className="status-badge status-badge-muted">{item.difficulty}</span>}
                  {user ? (
                    <button
                      type="button"
                      className="primary-button pr-row-btn"
                      onClick={() => handleStartAssessment(item.id)}
                    >
                      {item.examMode === "PRACTICE" ? "Start Practice" : "Start Examination"}
                    </button>
                  ) : (
                    <Link to="/signin" className="secondary-button pr-row-btn">Sign in to Start</Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Previous attempts */}
      {user && attempts.length > 0 && (
        <section className="rm-section">
          <h2>Your Recent Attempts</h2>
          <div className="as-table-wrap">
            <table className="as-table">
              <thead>
                <tr>
                  <th>Assessment</th>
                  <th>Topic</th>
                  <th>Status</th>
                  <th>Score</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {attempts.map((a) => (
                  <tr key={a.id}>
                    <td>{a.assessmentTitle}</td>
                    <td>{a.topicTitle}</td>
                    <td>
                      <span className={`status-badge ${a.status === "IN_PROGRESS" ? "status-badge-warning" : "status-badge-success"}`}>
                        {a.status === "IN_PROGRESS" ? "In progress" : a.status === "EXPIRED" ? "Expired" : "Submitted"}
                      </span>
                    </td>
                    <td>{a.percentage !== null ? `${a.percentage}% (${a.score}/${a.totalMarks})` : "—"}</td>
                    <td>
                      <button type="button" className="secondary-button pr-row-btn" onClick={() => handleOpenAttempt(a.id)}>
                        {a.status === "IN_PROGRESS" ? "Resume" : "Review"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </section>
  );
}
