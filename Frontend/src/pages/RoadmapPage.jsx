import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { apiRequest, getApiErrorMessage } from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import LoadingState from "../components/common/LoadingState.jsx";
import EmptyState from "../components/common/EmptyState.jsx";
import Icon from "../components/common/Icon.jsx";
import RoadmapTree from "../components/roadmap/RoadmapTree.jsx";
import {
  AI_MOCK_INTERVIEW_SLUG,
  TARGET_COMPANIES_SLUG,
  extractRoadmapSections,
  findNodeById,
  findPracticeSummaryForNode,
  formatNodeType,
  getDomainDescription,
  getDomainIcon,
  getDomainPracticeStatus,
  getNodePath,
  getPreferredDomainOrder,
  getTopicCountLabel,
} from "../components/roadmap/roadmapMeta.js";

const AUTH_REQUIRED = import.meta.env.PROD || import.meta.env.VITE_AUTH_REQUIRED === "true";

function findActiveDomainContext(nodePath, sections) {
  if (!nodePath.length) return null;
  const companyNode = nodePath.find((n) => n.type === "COMPANY" || n.slug === TARGET_COMPANIES_SLUG);
  if (companyNode) {
    return {
      kind: "companies",
      container: sections.targetCompaniesBranch || companyNode,
      label: "Target Companies",
    };
  }
  const aiNode = nodePath.find((n) => n.slug === AI_MOCK_INTERVIEW_SLUG);
  if (aiNode) {
    return {
      kind: "ai-mock",
      container: aiNode,
      label: "AI Mock Interview",
    };
  }
  const domainNode = nodePath.find((n) => n.type === "DOMAIN");
  if (domainNode) {
    return {
      kind: "domain",
      container: domainNode,
      label: domainNode.title,
    };
  }
  return {
    kind: "branch",
    container: nodePath[nodePath.length - 1],
    label: nodePath[nodePath.length - 1].title,
  };
}

export default function RoadmapPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedParamId = searchParams.get("node");

  const [nodes, setNodes] = useState([]);
  const [practiceTopics, setPracticeTopics] = useState([]);
  const [progressByNode, setProgressByNode] = useState(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [progressError, setProgressError] = useState(null);
  const [searchText, setSearchText] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [companiesExpandedInNav, setCompaniesExpandedInNav] = useState(false);

  const loadRoadmap = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [roadmapRes, practiceRes] = await Promise.all([
        apiRequest("/api/roadmap"),
        apiRequest("/api/practice/topics").catch(() => ({ data: { topics: [] } })),
      ]);
      setNodes(roadmapRes.data.nodes || []);
      setPracticeTopics(practiceRes.data?.topics || []);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRoadmap();
  }, [loadRoadmap]);

  useEffect(() => {
    if (!AUTH_REQUIRED || !user) {
      setProgressByNode(new Map());
      setProgressError(null);
      return;
    }

    let active = true;
    setProgressError(null);
    apiRequest("/api/roadmap/progress")
      .then((response) => {
        if (!active) return;
        setProgressByNode(new Map(response.data.progress.map((item) => [item.roadmap_node_id, item])));
      })
      .catch((requestError) => {
        if (active) setProgressError(getApiErrorMessage(requestError));
      });

    return () => {
      active = false;
    };
  }, [user]);

  const sections = useMemo(() => extractRoadmapSections(nodes), [nodes]);
  const orderedDomains = useMemo(
    () => getPreferredDomainOrder(sections.domains),
    [sections.domains],
  );

  const practiceTopicsByNodeId = useMemo(() => {
    const map = new Map();
    for (const topic of practiceTopics) {
      if (topic.roadmapNodeId) map.set(topic.roadmapNodeId, topic);
    }
    return map;
  }, [practiceTopics]);

  const practiceTopicsBySlug = useMemo(
    () => new Map(practiceTopics.map((topic) => [topic.slug, topic])),
    [practiceTopics],
  );

  const selectedNode = useMemo(
    () => (selectedParamId ? findNodeById(nodes, selectedParamId) : null),
    [nodes, selectedParamId],
  );

  const selectedNodePath = useMemo(
    () => (selectedNode ? getNodePath(nodes, selectedNode.id) : []),
    [nodes, selectedNode],
  );

  const activeContext = useMemo(
    () => findActiveDomainContext(selectedNodePath, sections),
    [selectedNodePath, sections],
  );

  const selectNode = useCallback(
    (node) => {
      setSearchText("");
      if (!node) {
        setSearchParams({});
      } else {
        setSearchParams({ node: node.id });
      }
    },
    [setSearchParams],
  );

  const handleOpenCompaniesNav = useCallback(() => {
    setCompaniesExpandedInNav((current) => !current);
  }, []);

  const isTopicSelected = selectedNode?.type === "TOPIC" && selectedNode.slug !== AI_MOCK_INTERVIEW_SLUG;
  const isCompanySelected = selectedNode?.type === "COMPANY";
  const mobileLevel = !selectedNode
    ? "overview"
    : isTopicSelected || isCompanySelected || selectedNode.slug === AI_MOCK_INTERVIEW_SLUG
      ? "detail"
      : "topics";

  // Keep companies group open in left nav if user navigated directly to a company
  useEffect(() => {
    if (activeContext?.kind === "companies") {
      setCompaniesExpandedInNav(true);
    }
  }, [activeContext?.kind]);

  const activePracticeInfo = selectedNode
    ? findPracticeSummaryForNode(selectedNode, practiceTopicsByNodeId, practiceTopicsBySlug)
    : null;

  const activeTopicCount = selectedNode ? getTopicCountLabel(selectedNode) : null;
  const activeDomainPractice = selectedNode?.type === "DOMAIN"
    ? getDomainPracticeStatus(selectedNode, practiceTopicsByNodeId, practiceTopicsBySlug)
    : null;

  const centerItems = useMemo(() => {
    if (!activeContext) return [];
    if (activeContext.kind === "companies") return sections.companies;
    if (activeContext.kind === "ai-mock") return sections.aiMockInterview?.children || [];
    return activeContext.container?.children || [];
  }, [activeContext, sections]);

  const practiceLinkTarget = useMemo(() => {
    if (!selectedNode) return "/practice";
    if (selectedNode.type === "TOPIC") return `/practice?topic=${encodeURIComponent(selectedNode.id)}`;
    if (selectedNode.type === "DOMAIN") return `/practice?domain=${encodeURIComponent(selectedNode.id)}`;
    return "/practice";
  }, [selectedNode]);

  if (loading) {
    return (
      <section className="rm-page">
        <header className="rm-overview-header">
          <div className="rm-header-copy">
            <p className="eyebrow">Career Roadmap</p>
            <h1>Your Career Journey</h1>
            <p className="rm-subtitle">Loading your structured career roadmap and domain availability.</p>
          </div>
        </header>
        <div className="rm-state-card">
          <LoadingState label="Loading your career roadmap..." />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="rm-page">
        <header className="rm-overview-header">
          <div className="rm-header-copy">
            <p className="eyebrow">Career Roadmap</p>
            <h1>Your Career Journey</h1>
          </div>
        </header>
        <div className="request-error" role="alert">
          <p>{error}</p>
          <button type="button" className="secondary-button" onClick={loadRoadmap}>Try again</button>
        </div>
      </section>
    );
  }

  if (nodes.length === 0) {
    return (
      <section className="rm-page">
        <header className="rm-overview-header">
          <div className="rm-header-copy">
            <p className="eyebrow">Career Roadmap</p>
            <h1>Your Career Journey</h1>
          </div>
        </header>
        <EmptyState
          title="Roadmap not available"
          description="No published roadmap domains are available right now."
        />
      </section>
    );
  }

  // INITIAL USER-CONTROLLED OVERVIEW (no auto-expanded tree)
  if (!selectedNode) {
    return (
      <section className="rm-page">
        <header className="rm-overview-header">
          <div className="rm-header-copy">
            <p className="eyebrow">Career Roadmap</p>
            <h1>Your Career Journey</h1>
            <p className="rm-subtitle">
              Choose a learning domain to explore its topics. Target companies and AI Mock Interview are organized separately.
            </p>
          </div>
          <div className="rm-overview-actions">
            {orderedDomains[0] && (
              <button
                type="button"
                className="primary-button"
                onClick={() => selectNode(orderedDomains[0])}
              >
                <span>Explore Roadmap</span>
                <Icon name="arrowRight" size={16} />
              </button>
            )}
            <Link to="/practice" className="secondary-button">
              <Icon name="bookOpen" size={16} />
              <span>Practice &amp; Learn</span>
            </Link>
          </div>
        </header>

        {progressError && (
          <div className="rm-inline-alert" role="status">
            <Icon name="info" size={16} />
            <span>Your roadmap is available, but personal progress could not be loaded right now.</span>
          </div>
        )}

        {/* Learning Domains Overview */}
        <section className="rm-section" aria-labelledby="domains-heading">
          <div className="rm-section-header">
            <div>
              <h2 id="domains-heading">Learning Domains</h2>
            </div>
            <span className="rm-section-count">{orderedDomains.length} domains</span>
          </div>

          <div className="rm-domain-grid">
            {orderedDomains.map((domain) => {
              const topicCountLabel = getTopicCountLabel(domain);
              const practiceStatus = getDomainPracticeStatus(domain, practiceTopicsByNodeId, practiceTopicsBySlug);
              const iconName = getDomainIcon(domain.slug, domain.type);

              return (
                <article key={domain.id} className="rm-domain-card">
                  <div className="rm-domain-card-top">
                    <span className={`rm-domain-icon rm-accent-${domain.slug === "assessment-interview" ? "slate" : "blue"}`}>
                      <Icon name={iconName} size={20} />
                    </span>
                    {practiceStatus && (
                      <span className={`status-badge status-badge-${practiceStatus.tone}`}>
                        {practiceStatus.label}
                      </span>
                    )}
                  </div>

                  <div className="rm-domain-card-body">
                    <h3>{domain.title}</h3>
                    <p>{getDomainDescription(domain)}</p>
                  </div>

                  {topicCountLabel && (
                    <div className="rm-domain-card-meta">
                      <span className="rm-inventory-tag">{topicCountLabel}</span>
                    </div>
                  )}

                  <div className="rm-domain-card-footer">
                    <button
                      type="button"
                      className="rm-card-action"
                      onClick={() => selectNode(domain)}
                    >
                      <span>Explore topics</span>
                      <Icon name="chevronRight" size={16} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Secondary row: Separate Target Companies & AI Mock Interview */}
        <div className="rm-secondary-grid">
          {sections.companies.length > 0 && (
            <section className="rm-section rm-panel-card" aria-labelledby="companies-heading">
              <div className="rm-section-header rm-section-header-compact">
                <div className="rm-title-with-icon">
                  <span className="rm-mini-icon">
                    <Icon name="company" size={18} />
                  </span>
                  <div>
                    <h2 id="companies-heading">Target Companies</h2>
                    <p>Company-focused preparation pathways.</p>
                  </div>
                </div>
                <span className="rm-section-count">{sections.companies.length}</span>
              </div>

              <div className="rm-company-grid">
                {sections.companies.map((company) => (
                  <button
                    key={company.id}
                    type="button"
                    className="rm-company-chip"
                    onClick={() => selectNode(company)}
                  >
                    <span className="rm-company-chip-name">{company.title}</span>
                    <Icon name="chevronRight" size={14} className="rm-chip-arrow" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {sections.aiMockInterview && (
            <section className="rm-section rm-panel-card rm-interview-callout" aria-labelledby="ai-interview-heading">
              <div className="rm-interview-header">
                <span className="rm-domain-icon rm-accent-navy">
                  <Icon name="interview" size={20} />
                </span>
              </div>
              <div className="rm-interview-body">
                <p className="rm-eyebrow-subtle">Interview Practice</p>
                <h2 id="ai-interview-heading">{sections.aiMockInterview.title}</h2>
                <p>
                  A dedicated workspace for structured interview preparation, kept separate from core learning domains.
                </p>
              </div>
              <div className="rm-interview-actions">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => selectNode(sections.aiMockInterview)}
                >
                  <span>View details</span>
                </button>
                <Link
                  to={`/practice?topic=${encodeURIComponent(sections.aiMockInterview.id)}`}
                  className="rm-text-link"
                >
                  <span>Open in Practice</span>
                  <Icon name="arrowRight" size={15} />
                </Link>
              </div>
            </section>
          )}
        </div>
      </section>
    );
  }

  // MASTER-DETAIL WORKSPACE (when user chooses a domain, company, AI mock interview, or topic)
  return (
    <section className="rm-page rm-workspace-page">
      {/* Compact top bar with breadcrumbs */}
      <div className="rm-workspace-topbar">
        <nav className="rm-breadcrumbs" aria-label="Breadcrumb">
          <button type="button" className="rm-breadcrumb-btn" onClick={() => selectNode(null)}>
            Your Career Journey
          </button>
          {activeContext && (
            <>
              <Icon name="chevronRight" size={14} className="rm-breadcrumb-sep" />
              {selectedNode.id === activeContext.container?.id ? (
                <span className="rm-breadcrumb-current" aria-current="page">{activeContext.label}</span>
              ) : (
                <button
                  type="button"
                  className="rm-breadcrumb-btn"
                  onClick={() => selectNode(activeContext.container)}
                >
                  {activeContext.label}
                </button>
              )}
            </>
          )}
          {selectedNode && activeContext?.container?.id !== selectedNode.id && (
            <>
              <Icon name="chevronRight" size={14} className="rm-breadcrumb-sep" />
              <span className="rm-breadcrumb-current" aria-current="page">{selectedNode.title}</span>
            </>
          )}
        </nav>

        <div className="rm-topbar-actions">
          <button
            type="button"
            className="rm-ghost-btn rm-desktop-only"
            onClick={() => setSidebarCollapsed((current) => !current)}
            aria-label={sidebarCollapsed ? "Expand navigation sidebar" : "Collapse navigation sidebar"}
          >
            <Icon name={sidebarCollapsed ? "panelExpand" : "panelCollapse"} size={16} />
            <span>{sidebarCollapsed ? "Show Domains" : "Hide Domains"}</span>
          </button>
          <button type="button" className="rm-ghost-btn" onClick={() => selectNode(null)}>
            <Icon name="arrowLeft" size={15} />
            <span>Overview</span>
          </button>
        </div>
      </div>

      {/* Mobile progressive back navigation */}
      <div className="rm-mobile-backbar">
        {mobileLevel === "detail" && activeContext?.container && activeContext.container.id !== selectedNode.id ? (
          <button type="button" className="rm-mobile-back" onClick={() => selectNode(activeContext.container)}>
            <Icon name="arrowLeft" size={16} />
            <span>Back to {activeContext.label}</span>
          </button>
        ) : (
          <button type="button" className="rm-mobile-back" onClick={() => selectNode(null)}>
            <Icon name="arrowLeft" size={16} />
            <span>All Domains</span>
          </button>
        )}
      </div>

      {progressError && (
        <div className="rm-inline-alert" role="status">
          <Icon name="info" size={16} />
          <span>Your roadmap is available, but personal progress could not be loaded right now.</span>
        </div>
      )}

      <div className={`rm-master-detail${sidebarCollapsed ? " is-sidebar-collapsed" : ""} rm-mobile-${mobileLevel}`}>
        {/* LEFT: Compact collapsible domain navigation */}
        <aside className="rm-nav-rail" aria-label="Roadmap domains navigation">
          <div className="rm-rail-group">
            <span className="rm-rail-label">Learning Domains</span>
            <ul className="rm-rail-list">
              {orderedDomains.map((domain) => {
                const isActive = activeContext?.kind === "domain" && activeContext.container?.id === domain.id;
                const count = domain.children?.length || 0;
                return (
                  <li key={domain.id}>
                    <button
                      type="button"
                      className={`rm-rail-item${isActive ? " is-active" : ""}`}
                      aria-current={selectedNode.id === domain.id ? "true" : undefined}
                      onClick={() => selectNode(domain)}
                    >
                      <Icon name={getDomainIcon(domain.slug, domain.type)} size={16} />
                      <span className="rm-rail-item-title">{domain.title}</span>
                      <span className="rm-rail-count">{count}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {sections.companies.length > 0 && (
            <div className="rm-rail-group">
              <button
                type="button"
                className="rm-rail-accordion"
                aria-expanded={companiesExpandedInNav}
                onClick={handleOpenCompaniesNav}
              >
                <span className="rm-rail-label">Target Companies</span>
                <Icon name={companiesExpandedInNav ? "chevronDown" : "chevronRight"} size={14} />
              </button>
              {companiesExpandedInNav && (
                <ul className="rm-rail-list">
                  {sections.companies.map((company) => {
                    const isActive = selectedNode.id === company.id;
                    return (
                      <li key={company.id}>
                        <button
                          type="button"
                          className={`rm-rail-item${isActive ? " is-active" : ""}`}
                          aria-current={isActive ? "true" : undefined}
                          onClick={() => selectNode(company)}
                        >
                          <Icon name="company" size={15} />
                          <span className="rm-rail-item-title">{company.title}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}

          {sections.aiMockInterview && (
            <div className="rm-rail-group rm-rail-group-separated">
              <span className="rm-rail-label">Interview Practice</span>
              <button
                type="button"
                className={`rm-rail-item${activeContext?.kind === "ai-mock" ? " is-active" : ""}`}
                aria-current={selectedNode.id === sections.aiMockInterview.id ? "true" : undefined}
                onClick={() => selectNode(sections.aiMockInterview)}
              >
                <Icon name="interview" size={16} />
                <span className="rm-rail-item-title">{sections.aiMockInterview.title}</span>
              </button>
            </div>
          )}
        </aside>

        {/* CENTRE: Selected domain & its topic hierarchy */}
        <section className="rm-topics-pane" aria-label="Selected domain topics">
          <div className="rm-pane-header">
            <div className="rm-pane-title-row">
              <span className="rm-pane-icon">
                <Icon
                  name={getDomainIcon(activeContext?.container?.slug, activeContext?.container?.type)}
                  size={18}
                />
              </span>
              <div>
                <h2>{activeContext?.label || selectedNode.title}</h2>
                {activeContext?.kind === "companies" ? (
                  <p>{sections.companies.length} companies</p>
                ) : getTopicCountLabel(activeContext?.container) ? (
                  <p>{getTopicCountLabel(activeContext?.container)}</p>
                ) : null}
              </div>
            </div>

            {centerItems.length > 0 && (
              <label className="rm-search-field">
                <Icon name="search" size={15} className="rm-search-icon" />
                <input
                  type="search"
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                  placeholder={`Filter in ${activeContext?.label || "roadmap"}...`}
                  aria-label="Filter topics"
                />
              </label>
            )}
          </div>

          {centerItems.length > 0 ? (
            <RoadmapTree
              key={activeContext?.container?.id || "tree"}
              nodes={centerItems}
              selectedId={selectedNode.id}
              onSelect={selectNode}
              progressByNode={progressByNode}
              practiceTopicsByNodeId={practiceTopicsByNodeId}
              practiceTopicsBySlug={practiceTopicsBySlug}
              searchText={searchText}
            />
          ) : (
            <div className="rm-inline-empty">
              <Icon name="info" size={18} />
              <div>
                <strong>
                  {activeContext?.kind === "ai-mock"
                    ? "Interview practice"
                    : "No topics listed"}
                </strong>
                <p>
                  {activeContext?.kind === "ai-mock"
                    ? "Mock interview sessions are currently unavailable. Continue preparing through your Learning Domains."
                    : "Select another domain to explore available topics."}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT: Contextual details panel */}
        <aside className="rm-detail-pane" aria-live="polite" aria-label="Selected item details">
          <div className="rm-detail-header">
            <div className="rm-detail-eyebrow-row">
              <span className="rm-detail-type">{formatNodeType(selectedNode.type, selectedNode.slug)}</span>
              {progressByNode.has(selectedNode.id) && (
                <span className="status-badge status-badge-success">
                  {progressByNode.get(selectedNode.id)?.status === "COMPLETED" ? "Completed" : "In progress"}
                </span>
              )}
              {activePracticeInfo ? (
                <span className="status-badge status-badge-blue">Interactive lessons</span>
              ) : activeDomainPractice ? (
                <span className={`status-badge status-badge-${activeDomainPractice.tone}`}>
                  {activeDomainPractice.label}
                </span>
              ) : null}
            </div>
            <h2>{selectedNode.title}</h2>
            <p className="rm-detail-desc">
              {activePracticeInfo?.overview || getDomainDescription(selectedNode) || ""}
            </p>
          </div>

          {(activePracticeInfo || activeDomainPractice || (selectedNode.type === "DOMAIN" && activeTopicCount)) && (
            <dl className="rm-meta-list">
              {activeTopicCount && selectedNode.type === "DOMAIN" && (
                <div>
                  <dt>Topics</dt>
                  <dd>{activeTopicCount}</dd>
                </div>
              )}
              {activePracticeInfo && (
                <div>
                  <dt>Learning content</dt>
                  <dd>{activePracticeInfo.lessonCount} {activePracticeInfo.lessonCount === 1 ? "guided lesson" : "guided lessons"} with scenario practice</dd>
                </div>
              )}
              {selectedNode.type === "DOMAIN" && activeDomainPractice && (
                <div>
                  <dt>Practice</dt>
                  <dd>{activeDomainPractice.label}</dd>
                </div>
              )}
            </dl>
          )}

          {/* Learning objectives preview when real content exists */}
          {activePracticeInfo?.objectives?.length > 0 && (
            <div className="rm-detail-section">
              <h3>Learning Objectives</h3>
              <ul className="rm-objectives-list">
                {activePracticeInfo.objectives.map((objective) => (
                  <li key={objective}>
                    <Icon name="checkCircle" size={15} />
                    <span>{objective}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Available lessons preview when real content exists */}
          {activePracticeInfo?.lessons?.length > 0 && (
            <div className="rm-detail-section">
              <h3>Included Lessons</h3>
              <ul className="rm-lesson-preview-list">
                {activePracticeInfo.lessons.map((lesson, idx) => (
                  <li key={lesson.slug}>
                    <span className="rm-lesson-num">{idx + 1}</span>
                    <span>{lesson.title}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Calm status notice for topics/companies without published lessons */}
          {!activePracticeInfo && (selectedNode.type === "TOPIC" || selectedNode.type === "COMPANY") && (
            <div className="rm-unavailable-box">
              <Icon name="clock" size={17} />
              <div>
                <strong>
                  {selectedNode.slug === AI_MOCK_INTERVIEW_SLUG
                    ? "Mock interviews"
                    : selectedNode.type === "COMPANY"
                      ? "Company preparation"
                      : "Practice content"}
                </strong>
                <p>
                  {selectedNode.slug === AI_MOCK_INTERVIEW_SLUG
                    ? "Mock interview sessions are currently unavailable."
                    : selectedNode.type === "COMPANY"
                      ? "Company-specific preparation materials are not published for this company yet."
                      : "Lessons and practice exercises for this topic are not available right now."}
                </p>
              </div>
            </div>
          )}

          {/* Child quick links when viewing a domain container */}
          {selectedNode.type === "DOMAIN" && selectedNode.children?.length > 0 && (
            <div className="rm-detail-section">
              <h3>Quick Jump</h3>
              <div className="rm-quick-links">
                {selectedNode.children.slice(0, 6).map((child) => (
                  <button key={child.id} type="button" className="rm-quick-link-btn" onClick={() => selectNode(child)}>
                    <span>{child.title}</span>
                    <Icon name="chevronRight" size={14} />
                  </button>
                ))}
                {selectedNode.children.length > 6 && (
                  <p className="rm-quick-links-more">
                    Select from all {selectedNode.children.length} topics in the center panel.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Action footer */}
          <div className="rm-detail-actions">
            {activePracticeInfo ? (
              <Link className="primary-button full-width" to={practiceLinkTarget}>
                <Icon name="bookOpen" size={16} />
                <span>Start Practice</span>
              </Link>
            ) : selectedNode.type === "DOMAIN" && activeDomainPractice?.availableCount > 0 ? (
              <Link className="primary-button full-width" to={practiceLinkTarget}>
                <Icon name="bookOpen" size={16} />
                <span>Open in Practice &amp; Learn</span>
              </Link>
            ) : (
              <Link className="secondary-button full-width" to={practiceLinkTarget}>
                <span>View in Practice &amp; Learn</span>
                <Icon name="arrowRight" size={15} />
              </Link>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
