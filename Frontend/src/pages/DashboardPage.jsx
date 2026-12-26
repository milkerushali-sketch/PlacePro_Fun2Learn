import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiRequest } from "../services/api.js";
import Icon from "../components/common/Icon.jsx";

const QUICK_MODULES = [
  { to: "/roadmap", icon: "roadmap", category: "Plan", title: "Learning Roadmap", description: "Explore domains, topics, and company pathways." },
  { to: "/practice", icon: "bookOpen", category: "Learn", title: "Practice & Learn", description: "Work through structured lessons and activities." },
  { to: "/assessments", icon: "assessment", category: "Evaluate", title: "Tests & Assessments", description: "Take untimed practice or timed CBT examinations." },
  { to: "/coding", icon: "code", category: "Build", title: "Coding Practice", description: "Practice DSA problems with AI-assisted hints." },
  { to: "/companies", icon: "company", category: "Target", title: "Company Preparation", description: "Follow hiring patterns and readiness checklists." },
  { to: "/interviews", icon: "interview", category: "Prepare", title: "AI Mock Interview", description: "Practice technical and behavioral interviews." },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loadingStats, setLoadingStats] = useState(false);

  useEffect(() => {
    if (!user) {
      setSummary(null);
      return;
    }
    let active = true;
    setLoadingStats(true);
    Promise.all([
      apiRequest("/api/analytics/me").catch(() => ({ data: null })),
      apiRequest("/api/practice/history").catch(() => ({ data: { history: [] } })),
      apiRequest("/api/achievements/me").catch(() => ({ data: null })),
    ])
      .then(([analyticsRes, historyRes, achRes]) => {
        if (!active) return;
        const history = historyRes.data?.history || [];
        const completedLessons = history.filter((h) => h.status === "COMPLETED").length;
        setSummary({
          analytics: analyticsRes.data,
          completedLessons,
          recentHistory: history.slice(0, 4),
          achievements: achRes.data?.summary || null,
        });
      })
      .finally(() => {
        if (active) setLoadingStats(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  const hasActivity = Boolean(
    summary?.analytics?.hasData
    || (summary?.completedLessons || 0) > 0
    || (summary?.achievements?.unlockedCount || 0) > 0,
  );

  return (
    <section className="rm-page">
      <header className="rm-overview-header">
        <div className="rm-header-copy">
          <p className="eyebrow">Overview</p>
          <h1>{user ? `Welcome back, ${user.profile.fullName}` : "Plan your placement preparation"}</h1>
          <p className="rm-subtitle">
            Move progressively from structured lessons to timed CBT examinations, coding practice, and mock interviews.
          </p>
        </div>
        <div className="rm-overview-actions">
          {!user ? (
            <>
              <Link className="primary-button" to="/register">Create account</Link>
              <Link className="secondary-button" to="/signin">Sign in</Link>
            </>
          ) : (
            <Link className="primary-button" to="/assessments">
              <span>Start Assessment</span>
              <Icon name="arrowRight" size={15} />
            </Link>
          )}
        </div>
      </header>

      {/* Real Database KPI Strip (authenticated students only) */}
      {user && (
        <section className="pf-kpi-grid" aria-label="Your verified activity">
          <div className="rm-panel-card pf-kpi">
            <span>Completed Lessons</span>
            <strong>{loadingStats ? "—" : summary?.completedLessons ?? 0}</strong>
          </div>
          <div className="rm-panel-card pf-kpi">
            <span>Submitted Tests</span>
            <strong>{loadingStats ? "—" : summary?.analytics?.totalAttempts ?? 0}</strong>
          </div>
          <div className="rm-panel-card pf-kpi">
            <span>Average Test Score</span>
            <strong>
              {loadingStats
                ? "—"
                : summary?.analytics?.hasData
                  ? `${summary.analytics.averagePercentage}%`
                  : "—"}
            </strong>
          </div>
          <div className="rm-panel-card pf-kpi">
            <span>Achievements Unlocked</span>
            <strong>
              {loadingStats
                ? "—"
                : summary?.achievements
                  ? `${summary.achievements.unlockedCount} / ${summary.achievements.totalCount}`
                  : "—"}
            </strong>
          </div>
        </section>
      )}

      {/* Core Workspace Modules */}
      <section className="rm-section" aria-label="Learning modules">
        <div className="rm-section-header">
          <div>
            <h2>Workspace Modules</h2>
          </div>
        </div>
        <div className="rm-domain-grid">
          {QUICK_MODULES.map((mod) => (
            <Link key={mod.to} className="rm-domain-card ov-module-card" to={mod.to}>
              <div className="rm-domain-card-top">
                <span className="rm-domain-icon rm-accent-blue">
                  <Icon name={mod.icon} size={19} />
                </span>
                <span className="status-badge status-badge-muted">{mod.category}</span>
              </div>
              <div className="rm-domain-card-body">
                <h3>{mod.title}</h3>
                <p>{mod.description}</p>
              </div>
              <div className="rm-domain-card-footer">
                <span className="rm-card-action">
                  <span>Open</span>
                  <Icon name="chevronRight" size={16} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Honest Progress Section */}
      {user && hasActivity ? (
        <div className="rm-secondary-grid">
          {summary?.analytics?.recentAttempts?.length > 0 && (
            <section className="rm-panel-card">
              <div className="rm-section-header">
                <h2>Recent Assessments</h2>
                <Link className="rm-text-link" to="/performance">View performance</Link>
              </div>
              <ul className="ov-activity-list">
                {summary.analytics.recentAttempts.slice(0, 4).map((a) => (
                  <li key={a.id}>
                    <div>
                      <strong>{a.assessmentTitle}</strong>
                      <span>{a.topicTitle}</span>
                    </div>
                    <span className={`status-badge ${a.percentage >= 80 ? "status-badge-success" : "status-badge-blue"}`}>
                      {a.percentage}%
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {summary?.recentHistory?.length > 0 && (
            <section className="rm-panel-card">
              <div className="rm-section-header">
                <h2>Recent Lessons</h2>
                <Link className="rm-text-link" to="/practice">Continue learning</Link>
              </div>
              <ul className="ov-activity-list">
                {summary.recentHistory.map((item) => (
                  <li key={`${item.topic.slug}-${item.lesson.slug}`}>
                    <div>
                      <strong>{item.lesson.title}</strong>
                      <span>{item.topic.title}</span>
                    </div>
                    <span className={`status-badge ${item.status === "COMPLETED" ? "status-badge-success" : "status-badge-blue"}`}>
                      {item.status === "COMPLETED" ? "Completed" : "In progress"}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      ) : (
        <div className="empty-progress">
          <div>
            <h2>Your progress</h2>
            <p>
              {user
                ? "Complete a lesson, assessment, or coding problem to start tracking verified progress here."
                : "Sign in or create an account to persist your roadmap progress, quiz scores, and achievements."}
            </p>
          </div>
          <Link className="secondary-button" to={user ? "/roadmap" : "/signin"}>
            {user ? "View roadmap" : "Sign in"}
          </Link>
        </div>
      )}
    </section>
  );
}
