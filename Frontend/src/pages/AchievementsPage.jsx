import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiRequest, getApiErrorMessage } from "../services/api.js";
import Icon from "../components/common/Icon.jsx";
import LoadingState from "../components/common/LoadingState.jsx";
import EmptyState from "../components/common/EmptyState.jsx";

export default function AchievementsPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAchievements = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest("/api/achievements/me");
      setData(res.data);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadAchievements();
  }, [loadAchievements]);

  if (loading) {
    return (
      <section className="pr-page">
        <header className="rm-overview-header">
          <div className="rm-header-copy">
            <p className="eyebrow">Achievements</p>
            <h1>Achievements</h1>
          </div>
        </header>
        <div className="rm-state-card">
          <LoadingState label="Loading achievements..." />
        </div>
      </section>
    );
  }

  return (
    <section className="pr-page">
      <header className="rm-overview-header">
        <div className="rm-header-copy">
          <p className="eyebrow">Achievements</p>
          <h1>Achievements</h1>
          <p className="rm-subtitle">
            Milestones unlocked automatically from your completed lessons, assessments, coding work, mock interviews, and company prep.
          </p>
        </div>
        {data?.summary && (
          <span className="status-badge status-badge-blue">
            {data.summary.unlockedCount} / {data.summary.totalCount} unlocked
          </span>
        )}
      </header>

      {error && <div className="request-error" role="alert"><p>{error}</p></div>}

      {!user ? (
        <EmptyState
          title="Sign in to track achievements"
          description="Your milestones are computed directly from your verified Fun2Learn activity."
          action={<Link className="primary-button" to="/signin">Sign in</Link>}
        />
      ) : !data ? (
        <EmptyState
          title="Achievements unavailable"
          description="Please try again in a moment."
          action={<button type="button" className="secondary-button" onClick={loadAchievements}>Retry</button>}
        />
      ) : (
        <>
          <section className="pf-kpi-grid">
            <div className="rm-panel-card pf-kpi">
              <span>Lessons Completed</span>
              <strong>{data.metrics.completedLessons}</strong>
            </div>
            <div className="rm-panel-card pf-kpi">
              <span>Assessments Submitted</span>
              <strong>{data.metrics.submittedAssessments}</strong>
            </div>
            <div className="rm-panel-card pf-kpi">
              <span>Coding Submissions</span>
              <strong>{data.metrics.codingSubmissions}</strong>
            </div>
            <div className="rm-panel-card pf-kpi">
              <span>Interviews Completed</span>
              <strong>{data.metrics.completedInterviews}</strong>
            </div>
          </section>

          <div className="rm-domain-grid">
            {data.achievements.map((item) => {
              const pct = Math.min(100, Math.round((item.currentValue / Math.max(1, item.threshold)) * 100));
              return (
                <article
                  key={item.id}
                  className={`rm-domain-card ach-card${item.unlocked ? " is-unlocked" : ""}`}
                >
                  <div className="rm-domain-card-top">
                    <span className={`rm-domain-icon ${item.unlocked ? "rm-accent-navy" : "rm-accent-slate"}`}>
                      <Icon name={item.icon || "achievement"} size={19} />
                    </span>
                    <span className={`status-badge ${item.unlocked ? "status-badge-success" : "status-badge-muted"}`}>
                      {item.unlocked ? "Unlocked" : `${Math.min(item.currentValue, item.threshold)} / ${item.threshold}`}
                    </span>
                  </div>
                  <div className="rm-domain-card-body">
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                  </div>
                  <div className="pf-bar-track ach-progress">
                    <div
                      className={`pf-bar-fill${item.unlocked ? " is-strong" : ""}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {item.unlocked && item.unlockedAt && (
                    <span className="ach-date">
                      Unlocked {new Date(item.unlockedAt).toLocaleDateString()}
                    </span>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
