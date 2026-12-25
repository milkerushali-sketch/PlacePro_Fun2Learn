import { Link } from "react-router-dom";
import EmptyState from "../components/common/EmptyState.jsx";

export default function ComingSoonPage({ title }) {
  return (
    <section className="utility-page">
      <p className="eyebrow">Fun2Learn</p>
      <h1>{title}</h1>
      <EmptyState
        title="Coming soon"
        description="This section is being prepared. Use another available section for now."
        action={<Link className="primary-button" to="/">Return to overview</Link>}
      />
    </section>
  );
}
