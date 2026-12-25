import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiRequest, getApiErrorMessage } from "../services/api.js";
import Icon from "../components/common/Icon.jsx";
import LoadingState from "../components/common/LoadingState.jsx";
import EmptyState from "../components/common/EmptyState.jsx";
import { extractRoadmapSections } from "../components/roadmap/roadmapMeta.js";

export default function MockInterviewPage() {
  const { user, ensureCsrfToken } = useAuth();
  const [aiStatus, setAiStatus] = useState(null);
  const [domains, setDomains] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [turns, setTurns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  // Setup fields
  const [roleTarget, setRoleTarget] = useState("Software Engineer Intern");
  const [interviewType, setInterviewType] = useState("MIXED");
  const [difficulty, setDifficulty] = useState("MEDIUM");
  const [roadmapNodeId, setRoadmapNodeId] = useState("");
  const [answerDraft, setAnswerDraft] = useState("");

  const allTopics = useMemo(
    () => domains.flatMap((d) => (d.children || []).map((t) => ({ id: t.id, title: t.title, domainTitle: d.title }))),
    [domains],
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statusRes, roadmapRes] = await Promise.all([
        apiRequest("/api/ai/status").catch(() => ({ data: { available: false } })),
        apiRequest("/api/roadmap").catch(() => ({ data: { nodes: [] } })),
      ]);
      setAiStatus(statusRes.data);
      setDomains(extractRoadmapSections(roadmapRes.data.nodes || []).domains);

      if (user) {
        const listRes = await apiRequest("/api/interviews/sessions");
        setSessions(listRes.data.sessions || []);
      } else {
        setSessions([]);
      }
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleStartSession(event) {
    event.preventDefault();
    if (!roleTarget.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const token = await ensureCsrfToken();
      const res = await apiRequest("/api/interviews/sessions", {
        method: "POST",
        headers: { "X-CSRF-Token": token },
        body: JSON.stringify({
          roleTarget: roleTarget.trim(),
          interviewType,
          difficulty,
          roadmapNodeId: roadmapNodeId || null,
        }),
      });
      setActiveSession(res.data.session);
      setTurns(res.data.turns || []);
      setAnswerDraft("");
      await loadData();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function handleOpenSession(sessionId) {
    setError(null);
    try {
      const res = await apiRequest(`/api/interviews/sessions/${encodeURIComponent(sessionId)}`);
      setActiveSession(res.data.session);
      setTurns(res.data.turns || []);
      setAnswerDraft("");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  async function handleSubmitAnswer(turnId) {
    if (!answerDraft.trim() || busy || !activeSession) return;
    setBusy(true);
    setError(null);
    try {
      const token = await ensureCsrfToken();
      const res = await apiRequest(
        `/api/interviews/sessions/${encodeURIComponent(activeSession.id)}/turns/${encodeURIComponent(turnId)}/answer`,
        {
          method: "POST",
          headers: { "X-CSRF-Token": token },
          body: JSON.stringify({ answer: answerDraft.trim() }),
        },
      );
      setTurns((current) => {
        const updated = current.map((t) => (t.id === turnId ? res.data.evaluatedTurn : t));
        return res.data.nextTurn ? [...updated, res.data.nextTurn] : updated;
      });
      setAnswerDraft("");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  async function handleCompleteSession() {
    if (!activeSession || busy) return;
    setBusy(true);
    setError(null);
    try {
      const token = await ensureCsrfToken();
      const res = await apiRequest(
        `/api/interviews/sessions/${encodeURIComponent(activeSession.id)}/complete`,
        {
          method: "POST",
          headers: { "X-CSRF-Token": token },
        },
      );
      setActiveSession(res.data.session);
      setTurns(res.data.turns || []);
      await loadData();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <section className="pr-page">
        <header className="rm-overview-header">
          <div className="rm-header-copy">
            <p className="eyebrow">Interview Practice</p>
            <h1>AI Mock Interview</h1>
          </div>
        </header>
        <div className="rm-state-card">
          <LoadingState label="Loading mock interviews..." />
        </div>
      </section>
    );
  }

  if (activeSession) {
    const unansweredTurn = turns.find((t) => !t.studentAnswer);
    const answeredCount = turns.filter((t) => Boolean(t.studentAnswer)).length;

    return (
      <section className="pr-page pr-focused-page">
        <div className="rm-workspace-topbar">
          <div className="rm-breadcrumbs">
            <button type="button" className="rm-breadcrumb-btn" onClick={() => setActiveSession(null)}>
              AI Mock Interview
            </button>
            <Icon name="chevronRight" size={14} className="rm-breadcrumb-sep" />
            <span className="rm-breadcrumb-current">{activeSession.roleTarget}</span>
          </div>
          <div className="rm-topbar-actions">
            {activeSession.status === "ACTIVE" && answeredCount > 0 && (
              <button type="button" className="secondary-button" disabled={busy} onClick={handleCompleteSession}>
                Finish &amp; Summarize
              </button>
            )}
            <button type="button" className="rm-ghost-btn" onClick={() => setActiveSession(null)}>
              <Icon name="arrowLeft" size={15} />
              <span>Back</span>
            </button>
          </div>
        </div>

        <div className="rm-notice rm-notice-info" role="status">
          <Icon name="info" size={16} className="rm-notice-icon" />
          <div className="rm-notice-body">
            <strong>AI-assisted practice feedback</strong>
            <p>Rubric ratings and feedback are generated to support practice only and are not official hiring decisions.</p>
          </div>
        </div>

        {error && (
          <div className="request-error" role="alert">
            <p>{error}</p>
          </div>
        )}

        {activeSession.summary && (
          <section className="rm-panel-card iv-summary-card">
            <span className="status-badge status-badge-success">Session Summary (AI-assisted)</span>
            <h2>{activeSession.roleTarget}</h2>
            <p>{activeSession.summary.overallSummary}</p>
            <div className="iv-summary-grid">
              <div>
                <h3>Key Strengths</h3>
                <ul>{(activeSession.summary.keyStrengths || []).map((s) => <li key={s}>{s}</li>)}</ul>
              </div>
              <div>
                <h3>Areas to Improve</h3>
                <ul>{(activeSession.summary.priorityImprovements || []).map((s) => <li key={s}>{s}</li>)}</ul>
              </div>
            </div>
          </section>
        )}

        <div className="iv-turns">
          {turns.map((turn) => (
            <article key={turn.id} className="rm-panel-card iv-turn-card">
              <div className="rm-detail-eyebrow-row">
                <span className="rm-detail-type">Question {turn.turnOrder} · {turn.questionKind}</span>
                {turn.evaluation?.overallRating && (
                  <span className="status-badge status-badge-blue">{turn.evaluation.overallRating}</span>
                )}
              </div>
              <h3>{turn.questionText}</h3>

              {turn.studentAnswer ? (
                <>
                  <div className="iv-answer-box">
                    <strong>Your response</strong>
                    <p>{turn.studentAnswer}</p>
                  </div>
                  {turn.evaluation && (
                    <div className="iv-rubric-box">
                      <div className="iv-rubric-scores">
                        <span>Clarity: <strong>{turn.evaluation.clarityScore}/5</strong></span>
                        <span>Depth: <strong>{turn.evaluation.technicalDepthScore}/5</strong></span>
                        <span>Structure: <strong>{turn.evaluation.structureScore}/5</strong></span>
                      </div>
                      <p>{turn.evaluation.feedback}</p>
                    </div>
                  )}
                </>
              ) : activeSession.status === "ACTIVE" && unansweredTurn?.id === turn.id ? (
                <div className="iv-compose">
                  <textarea
                    rows={5}
                    value={answerDraft}
                    onChange={(e) => setAnswerDraft(e.target.value)}
                    placeholder="Type your interview answer clearly and concisely..."
                    maxLength={5000}
                    disabled={busy}
                  />
                  <button
                    type="button"
                    className="primary-button"
                    disabled={!answerDraft.trim() || busy}
                    onClick={() => handleSubmitAnswer(turn.id)}
                  >
                    {busy ? "Evaluating..." : "Submit Answer"}
                  </button>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="pr-page">
      <header className="rm-overview-header">
        <div className="rm-header-copy">
          <p className="eyebrow">Interview Practice</p>
          <h1>AI Mock Interview</h1>
          <p className="rm-subtitle">
            Practice role-based technical and behavioral questions with follow-ups and transparent rubric feedback.
          </p>
        </div>
        {aiStatus && !aiStatus.available && (
          <span className="status-badge status-badge-muted">AI offline</span>
        )}
      </header>

      {error && (
        <div className="request-error" role="alert">
          <p>{error}</p>
        </div>
      )}

      {!user ? (
        <EmptyState
          title="Sign in to start a mock interview"
          description="Interview sessions and rubric feedback are saved privately to your student account."
          action={<Link className="primary-button" to="/signin">Sign in</Link>}
        />
      ) : (
        <>
          <section className="rm-panel-card as-generator-card">
            <h2>Start New Interview Session</h2>
            <form className="as-gen-form" onSubmit={handleStartSession}>
              <label>
                <span>Target role</span>
                <input
                  type="text"
                  value={roleTarget}
                  onChange={(e) => setRoleTarget(e.target.value)}
                  required
                  minLength={2}
                  maxLength={160}
                />
              </label>
              <label>
                <span>Type</span>
                <select value={interviewType} onChange={(e) => setInterviewType(e.target.value)}>
                  <option value="MIXED">Mixed</option>
                  <option value="TECHNICAL">Technical</option>
                  <option value="BEHAVIORAL">Behavioral</option>
                </select>
              </label>
              <label>
                <span>Difficulty</span>
                <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                  <option value="EASY">Easy</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HARD">Hard</option>
                </select>
              </label>
              <label>
                <span>Focus topic (optional)</span>
                <select value={roadmapNodeId} onChange={(e) => setRoadmapNodeId(e.target.value)}>
                  <option value="">General</option>
                  {allTopics.map((t) => (
                    <option key={t.id} value={t.id}>{t.title}</option>
                  ))}
                </select>
              </label>
              <button type="submit" className="primary-button" disabled={busy || !aiStatus?.available}>
                {busy ? "Starting..." : "Start Interview"}
              </button>
            </form>
          </section>

          <section className="rm-section">
            <h2>Past Sessions</h2>
            {sessions.length === 0 ? (
              <EmptyState
                title="No interview sessions yet"
                description="Start your first mock interview above to build practice history."
              />
            ) : (
              <div className="pr-topic-list">
                {sessions.map((s) => (
                  <article key={s.id} className="pr-topic-row">
                    <div className="pr-topic-row-main">
                      <span className="rm-tree-icon rm-tree-icon-topic">
                        <Icon name="interview" size={16} />
                      </span>
                      <div className="pr-topic-row-copy">
                        <h3>{s.roleTarget}</h3>
                        <p>{s.interviewType} · {s.difficulty} · {s.answeredCount} answered</p>
                      </div>
                    </div>
                    <div className="pr-topic-row-right">
                      <span className={`status-badge ${s.status === "COMPLETED" ? "status-badge-success" : "status-badge-blue"}`}>
                        {s.status === "COMPLETED" ? "Completed" : "Active"}
                      </span>
                      <button
                        type="button"
                        className="secondary-button pr-row-btn"
                        onClick={() => handleOpenSession(s.id)}
                      >
                        {s.status === "COMPLETED" ? "View Summary" : "Resume"}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </section>
  );
}
