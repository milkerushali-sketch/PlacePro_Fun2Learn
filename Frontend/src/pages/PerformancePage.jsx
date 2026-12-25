import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiRequest, getApiErrorMessage } from "../services/api.js";
import Icon from "../components/common/Icon.jsx";
import LoadingState from "../components/common/LoadingState.jsx";
import EmptyState from "../components/common/EmptyState.jsx";

export default function PerformancePage() {
  const { user, ensureCsrfToken } = useAuth();
  const [analytics, setAnalytics] = useState(null);
  const [aiStatus, setAiStatus] = useState(null);
  const [recommendations, setRecommendations] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingRec, setLoadingRec] = useState(false);
  const [error, setError] = useState(null);

  const loadAnalytics = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [statusRes, analyticsRes] = await Promise.all([
        apiRequest("/api/ai/status").catch(() => ({ data: { available: false } })),
        apiRequest("/api/analytics/me"),
      ]);
      setAiStatus(statusRes.data);
      setAnalytics(analyticsRes.data);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  async function handleGenerateRecommendations() {
    setLoadingRec(true);
    setError(null);
    try {
      const token = await ensureCsrfToken();
      const res = await apiRequest("/api/analytics/recommendations", {
        method: "POST",
        headers: { "X-CSRF-Token": token },
      });
      setRecommendations(res.data.recommendations);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoadingRec(false);
    }
  }

  if (loading) {
    return (
      <section className="pr-page">
        <header className="rm-overview-header">
          <div className="rm-header-copy">
            <p className="eyebrow">Performance</p>
            <h1>My Performance</h1>
          </div>
        </header>
        <div className="rm-state-card">
          <LoadingState label="Loading performance analytics..." />
        </div>
      </section>
    );
  }

  return (
    <section className="pr-page">
      <header className="rm-overview-header">
        <div className="rm-header-copy">
          <p className="eyebrow">Performance</p>
          <h1>My Performance</h1>
          <p className="rm-subtitle">
            Deterministic performance metrics computed directly from your submitted assessments.
          </p>
        </div>
      </header>

      {error && (
        <div className="request-error" role="alert">
          <p>{error}</p>
        </div>
      )}

      {!user ? (
        <EmptyState
          title="Sign in to view your performance"
          description="Your scores, topic trends, and study recommendations are private to your student account."
          action={<Link className="primary-button" to="/signin">Sign in</Link>}
        />
      ) : !analytics?.hasData ? (
        <EmptyState
          title="No assessment data yet"
          description="Complete an assessment in Tests & Assessments to unlock your topic-wise scores, accuracy breakdown, and study recommendations."
          action={<Link className="primary-button" to="/assessments">Open Assessments</Link>}
        />
      ) : (
        <>
          <div className="pf-kpi-grid">
            <div className="rm-panel-card pf-kpi">
              <span>Completed Tests</span>
              <strong>{analytics.totalAttempts}</strong>
            </div>
            <div className="rm-panel-card pf-kpi">
              <span>Average Score</span>
              <strong>{analytics.averagePercentage}%</strong>
            </div>
            <div className="rm-panel-card pf-kpi">
              <span>Correct / Answered</span>
              <strong>{analytics.correctAnswers} / {analytics.totalQuestionsAnswered}</strong>
            </div>
            <div className="rm-panel-card pf-kpi">
              <span>Active Days (14d)</span>
              <strong>{analytics.consistencyDaysLast14}</strong>
            </div>
          </div>

          <div className="rm-secondary-grid">
            <section className="rm-panel-card">
              <h2>Topic-wise Scores</h2>
              <div className="pf-bars">
                {analytics.topicBreakdown.map((t) => (
                  <div key={t.roadmapNodeId} className="pf-bar-row">
                    <div className="pf-bar-label">
                      <span>{t.topicTitle}</span>
                      <strong>{t.averagePercentage}%</strong>
                    </div>
                    <div className="pf-bar-track">
                      <div
                        className={`pf-bar-fill ${t.averagePercentage >= 80 ? "is-strong" : t.averagePercentage < 60 ? "is-weak" : ""}`}
                        style={{ width: `${t.averagePercentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="rm-panel-card pf-insights">
              <h2>Study Focus</h2>
              <div className="pf-focus-group">
                <h3>Needs Attention (&lt;60%)</h3>
                {analytics.weakTopics.length === 0 ? (
                  <p className="ai-empty-hint">No weak topics identified yet.</p>
                ) : (
                  <div className="pf-chips">
                    {analytics.weakTopics.map((t) => (
                      <Link key={t.roadmapNodeId} to={`/practice?topic=${encodeURIComponent(t.roadmapNodeId)}`} className="status-badge status-badge-warning">
                        {t.topicTitle} ({t.averagePercentage}%)
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="pf-focus-group">
                <h3>Strong Topics (≥80%)</h3>
                {analytics.strongTopics.length === 0 ? (
                  <p className="ai-empty-hint">No strong topics recorded yet.</p>
                ) : (
                  <div className="pf-chips">
                    {analytics.strongTopics.map((t) => (
                      <span key={t.roadmapNodeId} className="status-badge status-badge-success">
                        {t.topicTitle} ({t.averagePercentage}%)
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="pf-focus-group">
                <h3>Repeated Mistake Tags</h3>
                {analytics.repeatedMistakeTags.length === 0 ? (
                  <p className="ai-empty-hint">No repeated mistake patterns detected.</p>
                ) : (
                  <div className="pf-chips">
                    {analytics.repeatedMistakeTags.map((m) => (
                      <span key={m.tag} className="status-badge status-badge-danger">{m.tag} (×{m.count})</span>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>

          <section className="rm-panel-card">
            <div className="rm-section-header">
              <div>
                <h2>AI Study Recommendations</h2>
                <p>Personalized guidance based strictly on your verified results above.</p>
              </div>
              <button
                type="button"
                className="primary-button"
                disabled={loadingRec || !aiStatus?.available}
                onClick={handleGenerateRecommendations}
              >
                {loadingRec ? "Generating..." : "Get Recommendations"}
              </button>
            </div>
            {recommendations && (
              <div className="ai-msg-body pf-rec-body">{recommendations}</div>
            )}
          </section>
        </>
      )}
    </section>
  );
}
