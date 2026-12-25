import { Link } from "react-router-dom";

export default function DashboardPage() {
  return (
    <section className="foundation-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Welcome to Fun2Learn</p>
          <h1>Plan your placement preparation</h1>
        </div>
      </div>

      <div className="action-grid">
        <Link className="action-card" to="/roadmap">
          <span>Learning</span>
          <strong>Open learning roadmap</strong>
        </Link>
        <Link className="action-card" to="/practice">
          <span>Practice</span>
          <strong>Start practice</strong>
        </Link>
        <Link className="action-card" to="/companies">
          <span>Preparation</span>
          <strong>Explore companies</strong>
        </Link>
      </div>

      <div className="empty-progress">
        <div>
          <h2>Your progress</h2>
          <p>Learning activity will appear here once it is available.</p>
        </div>
        <Link className="secondary-button" to="/roadmap">View roadmap</Link>
      </div>
    </section>
  );
}
