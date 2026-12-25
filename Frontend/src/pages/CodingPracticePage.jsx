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
  { id: "review", label: "Review My Code" },
];

export default function CodingPracticePage() {
  const { user, ensureCsrfToken } = useAuth();
  const [aiStatus, setAiStatus] = useState(null);
  const [codingTopics, setCodingTopics] = useState([]);
  const [selectedTopicId, setSelectedTopicId] = useState("");
  const [language, setLanguage] = useState("JavaScript");
  const [problemStatement, setProblemStatement] = useState("");
  const [studentCode, setStudentCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [assisting, setAssisting] = useState(false);
  const [response, setResponse] = useState(null);
  const [error, setError] = useState(null);

  const loadContext = useCallback(async () => {
    setLoading(true);
    try {
      const [statusRes, roadmapRes] = await Promise.all([
        apiRequest("/api/ai/status").catch(() => ({ data: { available: false } })),
        apiRequest("/api/roadmap").catch(() => ({ data: { nodes: [] } })),
      ]);
      setAiStatus(statusRes.data);
      const sections = extractRoadmapSections(roadmapRes.data.nodes || []);
      const codingDomain = sections.domains.find((d) => d.slug === "programming-coding");
      const topics = codingDomain?.children || [];
      setCodingTopics(topics);
      if (topics[0]) setSelectedTopicId(topics[0].id);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadContext();
  }, [loadContext]);

  const activeTopic = useMemo(
    () => codingTopics.find((t) => t.id === selectedTopicId) || null,
    [codingTopics, selectedTopicId],
  );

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
          <LoadingState label="Loading coding topics..." />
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
            Work through programming topics with AI-assisted hints, problem breakdowns, complexity analysis, and code review.
          </p>
        </div>
        {aiStatus && !aiStatus.available && (
          <span className="status-badge status-badge-muted">AI offline</span>
        )}
      </header>

      <div className="rm-notice rm-notice-info" role="status">
        <Icon name="info" size={16} className="rm-notice-icon" />
        <div className="rm-notice-body">
          <strong>Conceptual AI assistance only</strong>
          <p>Automated code execution against hidden test cases is not performed inside this server.</p>
        </div>
      </div>

      <div className="cp-layout">
        <div className="rm-panel-card cp-editor-panel">
          <div className="cp-controls-row">
            <label>
              <span>Topic</span>
              <select value={selectedTopicId} onChange={(e) => setSelectedTopicId(e.target.value)}>
                {codingTopics.map((topic) => (
                  <option key={topic.id} value={topic.id}>{topic.title}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Language</span>
              <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                <option value="JavaScript">JavaScript</option>
                <option value="Python">Python</option>
                <option value="Java">Java</option>
                <option value="C++">C++</option>
                <option value="C">C</option>
                <option value="TypeScript">TypeScript</option>
              </select>
            </label>
          </div>

          <label className="cp-field">
            <span>Problem statement</span>
            <textarea
              rows={4}
              value={problemStatement}
              onChange={(e) => setProblemStatement(e.target.value)}
              placeholder="Paste or describe the coding problem you are solving..."
              maxLength={6000}
            />
          </label>

          <label className="cp-field">
            <span>Your code (optional for hints/explanation)</span>
            <textarea
              rows={10}
              className="cp-code-input"
              value={studentCode}
              onChange={(e) => setStudentCode(e.target.value)}
              placeholder={`// Write your ${language} solution here...`}
              maxLength={12000}
            />
          </label>

          {!user ? (
            <div className="as-inline-signin">
              <p>Sign in to request AI coding guidance.</p>
              <Link className="primary-button" to="/signin">Sign in</Link>
            </div>
          ) : (
            <div className="cp-action-bar">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={m.id === "review" ? "primary-button" : "secondary-button"}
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
          {error && (
            <div className="request-error" role="alert">
              <p>{error}</p>
            </div>
          )}
          {!assisting && !error && !response && (
            <p className="rm-detail-desc">
              Enter a problem statement and choose a guidance mode to receive step-by-step hints, complexity analysis, or conceptual feedback.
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
    </section>
  );
}
