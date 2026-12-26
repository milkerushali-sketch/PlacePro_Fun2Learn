import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiRequest, getApiErrorMessage } from "../services/api.js";
import Icon from "../components/common/Icon.jsx";
import LoadingState from "../components/common/LoadingState.jsx";
import { extractRoadmapSections } from "../components/roadmap/roadmapMeta.js";

const MODES = [
  { id: "explain", label: "Explain Problem" },
  { id: "hint", label: "Conceptual Hints" },
  { id: "complexity", label: "Complexity Analysis" },
  { id: "review", label: "AI Code Review" },
];

export default function CodingPracticePage() {
  const { user, ensureCsrfToken } = useAuth();
  const [aiStatus, setAiStatus] = useState(null);
  const [codingTopics, setCodingTopics] = useState([]);
  const [problems, setProblems] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [selectedProblemId, setSelectedProblemId] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState("");
  const [language, setLanguage] = useState("JavaScript");
  const [problemStatement, setProblemStatement] = useState("");
  const [studentCode, setStudentCode] = useState("");
  const [showHints, setShowHints] = useState(false);
  const [loading, setLoading] = useState(true);
  const [assisting, setAssisting] = useState(false);
  const [savingCode, setSavingCode] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [response, setResponse] = useState(null);
  const [error, setError] = useState(null);

  const loadContext = useCallback(async () => {
    setLoading(true);
    try {
      const [statusRes, roadmapRes, problemsRes] = await Promise.all([
        apiRequest("/api/ai/status").catch(() => ({ data: { available: false } })),
        apiRequest("/api/roadmap").catch(() => ({ data: { nodes: [] } })),
        apiRequest("/api/coding/problems").catch(() => ({ data: { problems: [] } })),
      ]);
      setAiStatus(statusRes.data);
      const sections = extractRoadmapSections(roadmapRes.data.nodes || []);
      const codingDomain = sections.domains.find((d) => d.slug === "programming-coding");
      const topics = codingDomain?.children || [];
      setCodingTopics(topics);
      const loadedProblems = problemsRes.data?.problems || [];
      setProblems(loadedProblems);

      if (loadedProblems[0]) {
        const first = loadedProblems[0];
        setSelectedProblemId(first.id);
        setSelectedTopicId(first.roadmapNodeId);
        setProblemStatement(first.description);
        setStudentCode(first.starterCode?.JavaScript || "");
      } else if (topics[0]) {
        setSelectedTopicId(topics[0].id);
      }

      if (user) {
        const subRes = await apiRequest("/api/coding/submissions").catch(() => ({ data: { submissions: [] } }));
        setSubmissions(subRes.data?.submissions || []);
      } else {
        setSubmissions([]);
      }
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadContext();
  }, [loadContext]);

  const activeProblem = useMemo(
    () => problems.find((p) => p.id === selectedProblemId) || null,
    [problems, selectedProblemId],
  );

  const activeTopic = useMemo(
    () => codingTopics.find((t) => t.id === selectedTopicId) || null,
    [codingTopics, selectedTopicId],
  );

  function handleSelectProblem(problem) {
    setSelectedProblemId(problem.id);
    setSelectedTopicId(problem.roadmapNodeId);
    setProblemStatement(problem.description);
    setStudentCode(problem.starterCode?.[language] || problem.starterCode?.JavaScript || "");
    setShowHints(false);
    setResponse(null);
    setSaveMessage("");
    setError(null);
  }

  function handleLanguageChange(nextLang) {
    setLanguage(nextLang);
    if (activeProblem?.starterCode?.[nextLang] && !studentCode.trim()) {
      setStudentCode(activeProblem.starterCode[nextLang]);
    }
  }

  async function handleSaveSubmission() {
    if (!user || !studentCode.trim() || savingCode) return;
    setSavingCode(true);
    setSaveMessage("");
    setError(null);
    try {
      const token = await ensureCsrfToken();
      const res = await apiRequest("/api/coding/submissions", {
        method: "POST",
        headers: { "X-CSRF-Token": token },
        body: JSON.stringify({
          problemId: activeProblem?.id || null,
          roadmapNodeId: selectedTopicId || null,
          language,
          sourceCode: studentCode,
        }),
      });
      setSaveMessage(res.data.note || "Code saved.");
      const subRes = await apiRequest("/api/coding/submissions").catch(() => null);
      if (subRes?.data?.submissions) setSubmissions(subRes.data.submissions);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSavingCode(false);
    }
  }

  async function handleAssist(mode) {
    if (!problemStatement.trim() || assisting) return;
    setAssisting(true);
    setError(null);
    setResponse(null);
    try {
      const token = await ensureCsrfToken();
      const res = await apiRequest("/api/coding/assist", {
        method: "POST",
        headers: { "X-CSRF-Token": token },
        body: JSON.stringify({
          mode,
          roadmapNodeId: selectedTopicId || null,
          problemStatement: problemStatement.trim(),
          studentCode,
          language,
        }),
      });
      setResponse(res.data);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setAssisting(false);
    }
  }

  if (loading) {
    return (
      <section className="pr-page">
        <header className="rm-overview-header">
          <div className="rm-header-copy">
            <p className="eyebrow">Coding Practice</p>
            <h1>Coding Practice</h1>
          </div>
        </header>
        <div className="rm-state-card">
          <LoadingState label="Loading coding problems..." />
        </div>
      </section>
    );
  }

  return (
    <section className="pr-page">
      <header className="rm-overview-header">
        <div className="rm-header-copy">
          <p className="eyebrow">Coding Practice</p>
          <h1>Coding Practice</h1>
          <p className="rm-subtitle">
            Solve curated placement problems, save your solutions, and request conceptual AI guidance or complexity reviews.
          </p>
        </div>
        {aiStatus && !aiStatus.available && (
          <span className="status-badge status-badge-muted">AI offline</span>
        )}
      </header>

      <div className="rm-notice rm-notice-info" role="status">
        <Icon name="info" size={16} className="rm-notice-icon" />
        <div className="rm-notice-body">
          <strong>Execution sandbox not configured</strong>
          <p>To keep the backend secure, arbitrary code is never executed inside the Express server. Submissions are saved safely in PostgreSQL for review and AI-assisted feedback.</p>
        </div>
      </div>

      {/* Curated problem selector */}
      {problems.length > 0 && (
        <div className="cp-problem-strip" role="tablist" aria-label="Curated coding problems">
          {problems.map((p) => (
            <button
              key={p.id}
              type="button"
              role="tab"
              aria-selected={p.id === selectedProblemId}
              className={`pr-step-tab${p.id === selectedProblemId ? " is-active" : ""}`}
              onClick={() => handleSelectProblem(p)}
            >
              <span>{p.title}</span>
              <span className="status-badge status-badge-muted">{p.difficulty}</span>
            </button>
          ))}
        </div>
      )}

      <div className="cp-layout">
        <div className="rm-panel-card cp-editor-panel">
          {activeProblem && (
            <div className="cp-problem-brief">
              <div className="rm-detail-eyebrow-row">
                <span className="rm-detail-type">{activeProblem.topicTitle}</span>
                <span className="status-badge status-badge-blue">{activeProblem.difficulty}</span>
                {activeProblem.expectedComplexity && (
                  <span className="status-badge status-badge-muted">{activeProblem.expectedComplexity}</span>
                )}
              </div>
              <h2>{activeProblem.title}</h2>
              <p>{activeProblem.description}</p>
              {activeProblem.constraints && (
                <pre className="cp-constraints">{activeProblem.constraints}</pre>
              )}
              {(activeProblem.examples || []).map((ex, idx) => (
                <div key={idx} className="cp-example">
                  <strong>Example {idx + 1}</strong>
                  <div><code>Input: {ex.input}</code></div>
                  <div><code>Output: {ex.output}</code></div>
                  {ex.explanation && <p>{ex.explanation}</p>}
                </div>
              ))}
              {(activeProblem.hints || []).length > 0 && (
                <div>
                  <button
                    type="button"
                    className="rm-text-link cp-hints-btn"
                    onClick={() => setShowHints((v) => !v)}
                  >
                    <Icon name="lightbulb" size={14} />
                    <span>{showHints ? "Hide hints" : "Show hints"}</span>
                  </button>
                  {showHints && (
                    <ul className="cp-hints-list">
                      {activeProblem.hints.map((h) => <li key={h}>{h}</li>)}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="cp-controls-row">
            <label>
              <span>Topic</span>
              <select
                value={selectedTopicId}
                onChange={(e) => {
                  setSelectedTopicId(e.target.value);
                  setSelectedProblemId("");
                }}
              >
                {codingTopics.map((topic) => (
                  <option key={topic.id} value={topic.id}>{topic.title}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Language</span>
              <select value={language} onChange={(e) => handleLanguageChange(e.target.value)}>
                <option value="JavaScript">JavaScript</option>
                <option value="Python">Python</option>
                <option value="Java">Java</option>
                <option value="C++">C++</option>
                <option value="C">C</option>
                <option value="TypeScript">TypeScript</option>
              </select>
            </label>
          </div>

          {!activeProblem && (
            <label className="cp-field">
              <span>Custom problem statement</span>
              <textarea
                rows={4}
                value={problemStatement}
                onChange={(e) => setProblemStatement(e.target.value)}
                placeholder="Paste or describe the coding problem you are solving..."
                maxLength={6000}
              />
            </label>
          )}

          <label className="cp-field">
            <span>Your solution ({language})</span>
            <textarea
              rows={11}
              className="cp-code-input"
              value={studentCode}
              onChange={(e) => setStudentCode(e.target.value)}
              placeholder={`// Write your ${language} solution here...`}
              maxLength={16000}
            />
          </label>

          {saveMessage && (
            <div className="pr-feedback pr-feedback-success" role="status">
              <Icon name="checkCircle" size={16} />
              <p>{saveMessage}</p>
            </div>
          )}

          {!user ? (
            <div className="as-inline-signin">
              <p>Sign in to save solutions and request AI coding guidance.</p>
              <Link className="primary-button" to="/signin">Sign in</Link>
            </div>
          ) : (
            <div className="cp-action-bar">
              <button
                type="button"
                className="primary-button"
                disabled={!studentCode.trim() || savingCode}
                onClick={handleSaveSubmission}
              >
                {savingCode ? "Saving..." : "Save Solution"}
              </button>
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="secondary-button"
                  disabled={!problemStatement.trim() || assisting || !aiStatus?.available}
                  onClick={() => handleAssist(m.id)}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <aside className="rm-panel-card cp-feedback-panel" aria-live="polite">
          <div className="rm-detail-eyebrow-row">
            <span className="rm-detail-type">{activeTopic?.title || "Coding Tutor"}</span>
            {response && <span className="status-badge status-badge-blue">AI-assisted</span>}
          </div>
          <h2>Guidance</h2>

          {assisting && <LoadingState label="Analyzing with Gemini AI..." />}
          {error && <div className="request-error" role="alert"><p>{error}</p></div>}
          {!assisting && !error && !response && (
            <p className="rm-detail-desc">
              Save your solution or request hints, complexity analysis, or conceptual AI code review.
            </p>
          )}
          {response && (
            <div className="cp-response-body">
              <div className="ai-msg-body">{response.guidance}</div>
              <p className="cp-note">{response.note}</p>
            </div>
          )}
        </aside>
      </div>

      {/* Real saved submission history */}
      {user && submissions.length > 0 && (
        <section className="rm-section">
          <h2>Your Saved Submissions</h2>
          <div className="as-table-wrap">
            <table className="as-table">
              <thead>
                <tr>
                  <th>Problem</th>
                  <th>Language</th>
                  <th>Status</th>
                  <th>Submitted</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {submissions.map((sub) => (
                  <tr key={sub.id}>
                    <td>{sub.problemTitle}</td>
                    <td>{sub.language}</td>
                    <td><span className="status-badge status-badge-muted">Saved (awaiting sandbox)</span></td>
                    <td>{new Date(sub.submittedAt).toLocaleString()}</td>
                    <td>
                      <button
                        type="button"
                        className="secondary-button pr-row-btn"
                        onClick={() => {
                          setLanguage(sub.language);
                          setStudentCode(sub.sourceCode);
                        }}
                      >
                        Load code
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
