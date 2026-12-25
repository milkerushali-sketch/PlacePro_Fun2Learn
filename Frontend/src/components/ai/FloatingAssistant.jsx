import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

export default function FloatingAssistant() {
  const [open, setOpen] = useState(false);
  const panelRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    panelRef.current?.querySelector("button")?.focus();
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  return (
    <>
      {open && (
        <aside className="assistant-panel" aria-label="AI Learning Assistant" ref={panelRef}>
          <header>
            <div>
              <strong>AI Learning Assistant</strong>
              <span>Live assistance unavailable</span>
            </div>
            <button type="button" className="icon-button" aria-label="Close assistant" onClick={() => setOpen(false)}>
              ×
            </button>
          </header>
          <div className="assistant-body">
            <p>Live AI assistance is not available yet. Conversation history and responses will appear here in a later stage.</p>
          </div>
          <button type="button" className="secondary-button full-width" onClick={() => navigate("/ai")}>
            Open AI Assistant
          </button>
        </aside>
      )}
      <button
        type="button"
        className="assistant-fab"
        aria-label={open ? "Close AI Learning Assistant" : "Open AI Learning Assistant"}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        AI
      </button>
    </>
  );
}
