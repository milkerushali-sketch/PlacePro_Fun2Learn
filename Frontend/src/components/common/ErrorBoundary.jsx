import React from "react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="error-boundary" role="alert">
          <h1>We could not load this page</h1>
          <p>Please refresh the page or return to the overview.</p>
          <button type="button" className="primary-button" onClick={() => window.location.assign("/")}>
            Go to overview
          </button>
        </main>
      );
    }
    return this.props.children;
  }
}
