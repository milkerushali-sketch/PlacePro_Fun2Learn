import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiRequest, getApiErrorMessage } from "../services/api.js";
import Icon from "../components/common/Icon.jsx";
import LoadingState from "../components/common/LoadingState.jsx";
import EmptyState from "../components/common/EmptyState.jsx";
import { extractRoadmapSections } from "../components/roadmap/roadmapMeta.js";

function formatSeconds(sec) {
  if (sec === null || sec === undefined) return "";
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function AssessmentsPage() {
  const { user, ensureCsrfToken } = useAuth();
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
  const [generating, setGenerating] = useState(false);
  const [genNotice, setGenNotice] = useState(null);

  // Active Quiz / Review state
  const [activeAttempt, setActiveAttempt] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [responses, setResponses] = useState({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(null);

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

  // Countdown timer with automatic submission on expiry
  useEffect(() => {
    if (!activeAttempt || activeAttempt.status !== "IN_PROGRESS" || !activeAttempt.expiresAt) {
      setSecondsLeft(null);
      return;
    }

    const tick = () => {
      const remaining = Math.floor((new Date(activeAttempt.expiresAt).getTime() - Date.now()) / 1000);
      setSecondsLeft(Math.max(0, remaining));
      if (remaining <= 0 && !submitting) {
        handleSubmitAttempt(true);
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [activeAttempt?.id, activeAttempt?.status, activeAttempt?.expiresAt]); // eslint-disable-line react-hooks/exhaustive-deps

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
          questionTypes: [genType],
          count: Number(genCount),
          timeLimitSeconds: Math.max(180, Number(genCount) * 90),
        }),
      });
      const summary = res.data.validationSummary;
      if (res.data.assessment) {
        setGenNotice(
          `Generated assessment with ${summary.approved} validated question${summary.approved === 1 ? "" : "s"}.`,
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
      setActiveAttempt(res.data.attempt);
      setQuestions(res.data.questions || []);
      setResponses(res.data.responses || {});
      setCurrentIdx(0);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  async function handleOpenAttempt(attemptId) {
    setError(null);
    try {
      const res = await apiRequest(`/api/assessments/attempts/${encodeURIComponent(attemptId)}`);
      setActiveAttempt(res.data.attempt);
      setQuestions(res.data.questions || []);
      setResponses(res.data.responses || {});
      setCurrentIdx(0);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  async function handleSaveAnswer(questionId, value) {
    setResponses((current) => ({ ...current, [questionId]: value }));
    if (!activeAttempt || activeAttempt.status !== "IN_PROGRESS") return;
    try {
      const token = await ensureCsrfToken();
      await apiRequest(
        `/api/assessments/attempts/${encodeURIComponent(activeAttempt.id)}/answers/${encodeURIComponent(questionId)}`,
        {
          method: "PUT",
          headers: { "X-CSRF-Token": token },
          body: JSON.stringify({ answer: value }),
        },
      );
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  async function handleSubmitAttempt(autoExpired = false) {
    if (!activeAttempt || submitting) return;
    if (!autoExpired && !window.confirm("Submit your assessment now? You will not be able to change your answers afterwards.")) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const token = await ensureCsrfToken();
      const res = await apiRequest(`/api/assessments/attempts/${encodeURIComponent(activeAttempt.id)}/submit`, {
        method: "POST",
        headers: { "X-CSRF-Token": token },
      });
      setActiveAttempt(res.data.attempt);
      setQuestions(res.data.questions || []);
      setResponses(res.data.responses || {});
      await loadData();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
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

  // ACTIVE QUIZ / POST-SUBMISSION REVIEW
  if (activeAttempt) {
    const isCompleted = activeAttempt.status === "SUBMITTED" || activeAttempt.status === "EXPIRED";
    const activeQuestion = questions[currentIdx] || null;
    const savedVal = activeQuestion ? responses[activeQuestion.id] : undefined;

    return (
      <section className="pr-page pr-focused-page">
        <div className="rm-workspace-topbar">
          <div className="rm-breadcrumbs">
            <button type="button" className="rm-breadcrumb-btn" onClick={() => setActiveAttempt(null)}>
              Tests &amp; Assessments
            </button>
            <Icon name="chevronRight" size={14} className="rm-breadcrumb-sep" />
            <span className="rm-breadcrumb-current">{activeAttempt.assessmentTitle}</span>
          </div>
          <div className="rm-topbar-actions">
            {!isCompleted && secondsLeft !== null && (
              <span className={`status-badge ${secondsLeft < 60 ? "status-badge-danger" : "status-badge-blue"}`}>
                <Icon name="clock" size={13} />
                {formatSeconds(secondsLeft)}
              </span>
            )}
            <button type="button" className="rm-ghost-btn" onClick={() => setActiveAttempt(null)}>
              <Icon name="arrowLeft" size={15} />
              <span>Exit</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="request-error" role="alert">
            <p>{error}</p>
          </div>
        )}

        {isCompleted && (
          <div className="as-score-banner">
            <div>
              <span className="rm-detail-type">Assessment Result</span>
              <h2>{activeAttempt.assessmentTitle}</h2>
              <p>{activeAttempt.topicTitle}</p>
            </div>
            <div className="as-score-metrics">
              <div className="as-score-pill">
                <strong>{activeAttempt.percentage}%</strong>
                <span>{activeAttempt.score} / {activeAttempt.totalMarks} marks</span>
              </div>
              <button
                type="button"
                className="secondary-button"
                onClick={() => handleStartAssessment(activeAttempt.assessmentId)}
              >
                Retry Assessment
              </button>
            </div>
          </div>
        )}

        <div className="pr-lesson-stepper" role="tablist" aria-label="Assessment questions">
          {questions.map((q, idx) => {
            const answered = responses[q.id] !== undefined && responses[q.id] !== null && responses[q.id] !== "";
            const passed = isCompleted && q.isCorrect === true;
            const failed = isCompleted && q.isCorrect === false;
            return (
              <button
                key={q.id}
                type="button"
                role="tab"
                aria-selected={idx === currentIdx}
                className={`pr-step-tab${idx === currentIdx ? " is-active" : ""}${passed ? " is-passed" : ""}${failed ? " is-failed" : ""}`}
                onClick={() => setCurrentIdx(idx)}
              >
                <span className="pr-step-num">{idx + 1}</span>
                {answered && !isCompleted && <span className="as-dot" aria-label="Answered" />}
              </button>
            );
          })}
        </div>

        {activeQuestion && (
          <article className="pr-lesson-card">
            <div className="pr-lesson-card-header">
              <span className="pr-lesson-kicker">
                Question {currentIdx + 1} of {questions.length} · {activeQuestion.difficulty} · {activeQuestion.marks} {activeQuestion.marks === 1 ? "mark" : "marks"}
              </span>
              <h2>{activeQuestion.prompt}</h2>
            </div>

            <div className="pr-lesson-content">
              {activeQuestion.questionType === "SINGLE_MCQ" || activeQuestion.questionType === "SCENARIO" ? (
                <div className="pr-options-group">
                  {(activeQuestion.options || []).map((opt) => {
                    const selected = savedVal === opt.id;
                    const isAnswer = isCompleted && String(activeQuestion.correctAnswer).toLowerCase() === opt.id;
                    const wrongChoice = isCompleted && selected && activeQuestion.isCorrect === false;
                    return (
                      <label
                        key={opt.id}
                        className={`pr-option-card${selected ? " is-selected" : ""}${isAnswer ? " is-correct" : ""}${wrongChoice ? " is-incorrect" : ""}`}
                      >
                        <input
                          type="radio"
                          name={`q-${activeQuestion.id}`}
                          value={opt.id}
                          checked={selected}
                          disabled={isCompleted}
                          onChange={() => handleSaveAnswer(activeQuestion.id, opt.id)}
                        />
                        <span className="pr-option-letter">{opt.id.toUpperCase()}</span>
                        <span className="pr-option-text">{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
              ) : activeQuestion.questionType === "MULTIPLE_SELECT" ? (
                <div className="pr-options-group">
                  {(activeQuestion.options || []).map((opt) => {
                    const currentArr = Array.isArray(savedVal) ? savedVal : [];
                    const checked = currentArr.includes(opt.id);
                    return (
                      <label key={opt.id} className={`pr-option-card${checked ? " is-selected" : ""}`}>
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={isCompleted}
                          onChange={() => {
                            const next = checked
                              ? currentArr.filter((id) => id !== opt.id)
                              : [...currentArr, opt.id];
                            handleSaveAnswer(activeQuestion.id, next);
                          }}
                        />
                        <span className="pr-option-letter">{opt.id.toUpperCase()}</span>
                        <span className="pr-option-text">{opt.label}</span>
                      </label>
                    );
                  })}
                </div>
              ) : activeQuestion.questionType === "TRUE_FALSE" ? (
                <div className="pr-options-group">
                  {[{ id: true, label: "True" }, { id: false, label: "False" }].map((opt) => (
                    <label key={String(opt.id)} className={`pr-option-card${savedVal === opt.id ? " is-selected" : ""}`}>
                      <input
                        type="radio"
                        name={`q-${activeQuestion.id}`}
                        checked={savedVal === opt.id}
                        disabled={isCompleted}
                        onChange={() => handleSaveAnswer(activeQuestion.id, opt.id)}
                      />
                      <span className="pr-option-text">{opt.label}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <div className="pr-reflection">
                  <label htmlFor={`ans-${activeQuestion.id}`}>Your answer</label>
                  <textarea
                    id={`ans-${activeQuestion.id}`}
                    rows={activeQuestion.questionType === "FILL_BLANK" || activeQuestion.questionType === "NUMERICAL" ? 2 : 5}
                    value={savedVal ?? ""}
                    disabled={isCompleted}
                    onChange={(event) => handleSaveAnswer(activeQuestion.id, event.target.value)}
                    placeholder={
                      activeQuestion.questionType === "NUMERICAL"
                        ? "Enter a numeric value..."
                        : "Type your answer..."
                    }
                  />
                </div>
              )}

              {isCompleted && (
                <div
                  className={`pr-feedback ${activeQuestion.isCorrect ? "pr-feedback-success" : "pr-feedback-warning"}`}
                  role="status"
                >
                  <Icon name={activeQuestion.isCorrect ? "checkCircle" : "alertCircle"} size={18} />
                  <div>
                    <strong>
                      {activeQuestion.isCorrect === true
                        ? "Correct"
                        : activeQuestion.isCorrect === false
                          ? "Incorrect"
                          : "Saved for review"}
                      {" · "}
                      {activeQuestion.marksAwarded} / {activeQuestion.marks} marks
                    </strong>
                    <p>{activeQuestion.explanation || activeQuestion.feedback}</p>
                  </div>
                </div>
              )}
            </div>

            <footer className="pr-lesson-footer">
              <button
                type="button"
                className="secondary-button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              >
                <Icon name="arrowLeft" size={15} />
                <span>Previous</span>
              </button>

              <span className="pr-footer-indicator">{currentIdx + 1} / {questions.length}</span>

              {currentIdx < questions.length - 1 ? (
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                >
                  <span>Next</span>
                  <Icon name="arrowRight" size={15} />
                </button>
              ) : !isCompleted ? (
                <button
                  type="button"
                  className="primary-button"
                  disabled={submitting}
                  onClick={() => handleSubmitAttempt(false)}
                >
                  {submitting ? "Submitting..." : "Submit Assessment"}
                </button>
              ) : (
                <button type="button" className="secondary-button" onClick={() => setActiveAttempt(null)}>
                  Done Reviewing
                </button>
              )}
            </footer>
          </article>
        )}
      </section>
    );
  }

  return (
    <section className="pr-page">
      <header className="rm-overview-header">
        <div className="rm-header-copy">
          <p className="eyebrow">Assessments</p>
          <h1>Tests &amp; Assessments</h1>
          <p className="rm-subtitle">
            Take topic-specific assessments with deterministic server-side grading, instant review, and attempt history.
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
            <strong>Assessment generation complete</strong>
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
          <form className="as-gen-form" onSubmit={handleGenerate}>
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
            description="Generate a topic assessment above once the AI service is configured, or choose another topic filter."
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
                    <p>{item.topicTitle} · {item.questionCount} questions{item.timeLimitSeconds ? ` · ${Math.round(item.timeLimitSeconds / 60)} min` : ""}</p>
                  </div>
                </div>
                <div className="pr-topic-row-right">
                  {item.difficulty && <span className="status-badge status-badge-blue">{item.difficulty}</span>}
                  {user ? (
                    <button
                      type="button"
                      className="primary-button pr-row-btn"
                      onClick={() => handleStartAssessment(item.id)}
                    >
                      Start Test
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
