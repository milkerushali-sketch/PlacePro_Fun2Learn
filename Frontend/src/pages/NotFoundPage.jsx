import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <main className="not-found">
      <h1>Page not found</h1>
      <p>This foundation route does not exist yet.</p>
      <Link to="/">Return to overview</Link>
    </main>
  );
}
