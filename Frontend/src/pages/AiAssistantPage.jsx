import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiRequest, getApiErrorMessage } from "../services/api.js";
import Icon from "../components/common/Icon.jsx";
import LoadingState from "../components/common/LoadingState.jsx";
import EmptyState from "../components/common/EmptyState.jsx";
import { extractRoadmapSections } from "../components/roadmap/roadmapMeta.js";

export default function AiAssistantPage() {
  const { user, ensureCsrfToken } = useAuth();
  const [aiStatus, setAiStatus] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [domains, setDomains] = useState([]);
  const [selectedTopicId, setSelectedTopicId] = useState("");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const endRef = useRef(null);

  const allTopics = useMemo(
    () => domains.flatMap((d) => (d.children || []).map((t) => ({ id: t.id, title: t.title, domainTitle: d.title }))),
    [domains],
  );

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statusRes, roadmapRes] = await Promise.all([
        apiRequest("/api/ai/status").catch(() => ({ data: { available: false } })),
        apiRequest("/api/roadmap").catch(() => ({ data: { nodes: [] } })),
      ]);
      setAiStatus(statusRes.data);
      const sections = extractRoadmapSections(roadmapRes.data.nodes || []);
      setDomains(sections.domains);

      if (user) {
        const convRes = await apiRequest("/api/chat/conversations");
        setConversations(convRes.data.conversations || []);
      } else {
        setConversations([]);
      }
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function selectConversation(id) {
    setActiveConvId(id);
    setError(null);
    try {
      const res = await apiRequest(`/api/chat/conversations/${encodeURIComponent(id)}`);
      setMessages(res.data.messages || []);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  async function startNewConversation() {
    setActiveConvId(null);
    setMessages([]);
    setError(null);
  }

  async function createConversationIfNeeded() {
    if (activeConvId) return activeConvId;
    const token = await ensureCsrfToken();
    const res = await apiRequest("/api/chat/conversations", {
      method: "POST",
      headers: { "X-CSRF-Token": token },
      body: JSON.stringify({
        roadmapNodeId: selectedTopicId || null,
        contextType: selectedTopicId ? "ROADMAP_TOPIC" : "GENERAL",
      }),
    });
    const conv = res.data.conversation;
    setActiveConvId(conv.id);
    setConversations((current) => [conv, ...current]);
    return conv.id;
  }

  async function handleSend(event) {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setError(null);
    try {
      const convId = await createConversationIfNeeded();
      const token = await ensureCsrfToken();
      const res = await apiRequest(`/api/chat/conversations/${encodeURIComponent(convId)}/messages`, {
        method: "POST",
        headers: { "X-CSRF-Token": token },
        body: JSON.stringify({ content: trimmed }),
      });
      setMessages((current) => [...current, res.data.userMessage, res.data.assistantMessage]);
      setInput("");
      // Refresh title/ordering
      const convList = await apiRequest("/api/chat/conversations").catch(() => null);
      if (convList?.data?.conversations) setConversations(convList.data.conversations);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <section className="ai-page">
        <header className="rm-overview-header">
          <div className="rm-header-copy">
            <p className="eyebrow">AI Assistant</p>
            <h1>Learning Assistant</h1>
          </div>
        </header>
        <div className="rm-state-card">
          <LoadingState label="Loading AI Assistant..." />
        </div>
      </section>
    );
  }

  return (
    <section className="ai-page">
      <header className="rm-overview-header">
        <div className="rm-header-copy">
          <p className="eyebrow">AI Assistant</p>
          <h1>Learning Assistant</h1>
          <p className="rm-subtitle">
            Ask questions about roadmap topics, coding concepts, aptitude problems, or review your learning progress.
          </p>
        </div>
        {user && (
          <div className="rm-overview-actions">
            <button type="button" className="secondary-button" onClick={startNewConversation}>
              New Chat
            </button>
          </div>
        )}
      </header>

      {!user ? (
        <EmptyState
          title="Sign in to use the AI Assistant"
          description="Conversation history and personalized learning guidance are tied to your student account."
          action={<Link className="primary-button" to="/signin">Sign in</Link>}
        />
      ) : (
        <div className="ai-layout">
          <aside className="ai-sidebar" aria-label="Conversations">
            <div className="ai-sidebar-section">
              <label className="ai-field-label" htmlFor="chat-topic-select">Topic context</label>
              <select
                id="chat-topic-select"
                value={selectedTopicId}
                onChange={(event) => setSelectedTopicId(event.target.value)}
                disabled={Boolean(activeConvId)}
              >
                <option value="">General placement prep</option>
                {allTopics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.domainTitle} — {topic.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="ai-sidebar-section">
              <span className="rm-rail-label">Recent conversations</span>
              {conversations.length === 0 ? (
                <p className="ai-empty-hint">No conversations yet.</p>
              ) : (
                <ul className="ai-conv-list">
                  {conversations.map((conv) => (
                    <li key={conv.id}>
                      <button
                        type="button"
                        className={`ai-conv-item${activeConvId === conv.id ? " is-active" : ""}`}
                        onClick={() => selectConversation(conv.id)}
                      >
                        <strong>{conv.title}</strong>
                        {conv.topicTitle && <span>{conv.topicTitle}</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>

          <div className="ai-chat-panel">
            {aiStatus && !aiStatus.available && (
              <div className="rm-notice rm-notice-info" role="status">
                <Icon name="info" size={16} className="rm-notice-icon" />
                <div className="rm-notice-body">
                  <strong>Assistant offline</strong>
                  <p>AI responses are currently unavailable. Existing conversation history remains readable.</p>
                </div>
              </div>
            )}

            <div className="ai-messages-stream">
              {messages.length === 0 ? (
                <div className="ai-welcome">
                  <span className="rm-domain-icon rm-accent-blue">
                    <Icon name="ai" size={20} />
                  </span>
                  <h2>How can I help you study today?</h2>
                  <p>Choose a topic on the left or ask any programming, aptitude, or interview question.</p>
                </div>
              ) : (
                messages.map((msg) => (
                  <div key={msg.id} className={`ai-msg ai-msg-${msg.role}`}>
                    <span className="ai-msg-role">{msg.role === "user" ? "You" : "Fun2Learn AI"}</span>
                    <div className="ai-msg-body">{msg.content}</div>
                  </div>
                ))
              )}
              {sending && (
                <div className="ai-msg ai-msg-assistant" role="status">
                  <span className="ai-msg-role">Fun2Learn AI</span>
                  <div className="ai-msg-body">Generating response...</div>
                </div>
              )}
              <div ref={endRef} />
            </div>

            {error && (
              <div className="request-error" role="alert">
                <p>{error}</p>
              </div>
            )}

            <form className="ai-composer" onSubmit={handleSend}>
              <textarea
                rows={2}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    handleSend(event);
                  }
                }}
                placeholder="Ask a question about a topic, concept, or mistake..."
                maxLength={4000}
                disabled={sending || !aiStatus?.available}
              />
              <button
                type="submit"
                className="primary-button"
                disabled={!input.trim() || sending || !aiStatus?.available}
              >
                {sending ? "Sending..." : "Send"}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
