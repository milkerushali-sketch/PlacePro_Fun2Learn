import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import { apiRequest, getApiErrorMessage } from "../../services/api.js";
import Icon from "../common/Icon.jsx";

export default function FloatingAssistant() {
  const { user, ensureCsrfToken } = useAuth();
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [aiStatus, setAiStatus] = useState(null);
  const [conversationId, setConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const panelRef = useRef(null);
  const bodyRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open || minimized) return;
    let active = true;
    apiRequest("/api/ai/status")
      .then((res) => {
        if (active) setAiStatus(res.data);
      })
      .catch(() => {
        if (active) setAiStatus({ available: false });
      });

    const closeOnEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      active = false;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [open, minimized]);

  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [messages, sending]);

  async function ensureConversation() {
    if (conversationId) return conversationId;
    const token = await ensureCsrfToken();
    const res = await apiRequest("/api/chat/conversations", {
      method: "POST",
      headers: { "X-CSRF-Token": token },
      body: JSON.stringify({ contextType: "GENERAL" }),
    });
    const id = res.data.conversation.id;
    setConversationId(id);
    return id;
  }

  async function handleSend(event) {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setError(null);
    try {
      const convId = await ensureConversation();
      const token = await ensureCsrfToken();
      const res = await apiRequest(`/api/chat/conversations/${encodeURIComponent(convId)}/messages`, {
        method: "POST",
        headers: { "X-CSRF-Token": token },
        body: JSON.stringify({ content: trimmed }),
      });
      setMessages((current) => [...current, res.data.userMessage, res.data.assistantMessage]);
      setInput("");
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSending(false);
    }
  }

  const isConfigured = Boolean(aiStatus?.available);

  return (
    <>
      {open && !minimized && (
        <aside className="assistant-panel" aria-label="AI Learning Assistant" ref={panelRef}>
          <header>
            <div>
              <strong>AI Learning Assistant</strong>
              <span>
                {!user
                  ? "Sign in to start chatting"
                  : aiStatus === null
                    ? "Checking status..."
                    : isConfigured
                      ? "Powered by Gemini AI"
                      : "Assistant offline"}
              </span>
            </div>
            <div className="assistant-header-actions">
              <button
                type="button"
                className="icon-button assistant-icon-btn"
                aria-label="Minimize assistant"
                onClick={() => setMinimized(true)}
              >
                −
              </button>
              <button
                type="button"
                className="icon-button assistant-icon-btn"
                aria-label="Close assistant"
                onClick={() => setOpen(false)}
              >
                <Icon name="x" size={16} />
              </button>
            </div>
          </header>

          <div className="assistant-body assistant-messages" ref={bodyRef}>
            {!user ? (
              <div className="assistant-notice">
                <p>Sign in with your student account to ask questions and save conversation history.</p>
                <Link className="secondary-button" to="/signin" onClick={() => setOpen(false)}>
                  Sign in
                </Link>
              </div>
            ) : aiStatus && !isConfigured ? (
              <p className="assistant-muted">
                Live AI chat is currently offline. You can continue exploring your roadmap, lessons, and practice workspace.
              </p>
            ) : messages.length === 0 ? (
              <p className="assistant-muted">
                Ask about any roadmap topic, programming concept, or aptitude problem.
              </p>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`assistant-bubble assistant-bubble-${msg.role}`}
                >
                  {msg.content}
                </div>
              ))
            )}
            {sending && (
              <div className="assistant-bubble assistant-bubble-assistant assistant-typing" role="status">
                Thinking...
              </div>
            )}
            {error && (
              <div className="assistant-error" role="alert">
                {error}
              </div>
            )}
          </div>

          {user && isConfigured && (
            <form className="assistant-composer" onSubmit={handleSend}>
              <input
                type="text"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="Ask a learning question..."
                aria-label="Message"
                maxLength={4000}
                disabled={sending}
              />
              <button type="submit" className="primary-button" disabled={!input.trim() || sending}>
                Send
              </button>
            </form>
          )}

          <button
            type="button"
            className="secondary-button full-width assistant-open-page"
            onClick={() => {
              setOpen(false);
              setMinimized(false);
              navigate("/ai");
            }}
          >
            Open Full Assistant
          </button>
        </aside>
      )}

      <button
        type="button"
        className="assistant-fab"
        aria-label={
          open && !minimized
            ? "Close AI Learning Assistant"
            : minimized
              ? "Restore AI Learning Assistant"
              : "Open AI Learning Assistant"
        }
        aria-expanded={open && !minimized}
        onClick={() => {
          if (minimized) {
            setMinimized(false);
            setOpen(true);
          } else {
            setOpen((current) => !current);
          }
        }}
      >
        {minimized ? "AI+" : "AI"}
      </button>
    </>
  );
}
