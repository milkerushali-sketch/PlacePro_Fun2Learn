import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { apiRequest, getApiErrorMessage } from "../services/api.js";
import Icon from "../components/common/Icon.jsx";
import LoadingState from "../components/common/LoadingState.jsx";
import EmptyState from "../components/common/EmptyState.jsx";

export default function CompaniesPage() {
  const { user, ensureCsrfToken } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeSlug = searchParams.get("company");

  const [companies, setCompanies] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState(null);
  const [savingKey, setSavingKey] = useState(null);

  const loadCompanies = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest("/api/companies");
      setCompanies(res.data.companies || []);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCompanies();
  }, [loadCompanies]);

  const loadCompanyDetail = useCallback(async (slug) => {
    if (!slug) {
      setSelected(null);
      return;
    }
    setLoadingDetail(true);
    setError(null);
    try {
      const res = await apiRequest(`/api/companies/${encodeURIComponent(slug)}`);
      setSelected(res.data.company);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  useEffect(() => {
    loadCompanyDetail(activeSlug);
  }, [activeSlug, loadCompanyDetail]);

  async function handleToggleChecklist(itemKey, currentlyCompleted) {
    if (!user || !selected || savingKey) return;
    setSavingKey(itemKey);
    setError(null);
    try {
      const token = await ensureCsrfToken();
      await apiRequest(
        `/api/companies/${encodeURIComponent(selected.slug)}/checklist/${encodeURIComponent(itemKey)}`,
        {
          method: "PUT",
          headers: { "X-CSRF-Token": token },
          body: JSON.stringify({ isCompleted: !currentlyCompleted }),
        },
      );
      setSelected((current) => {
        if (!current) return current;
        const set = new Set(current.completedKeys || []);
        if (currentlyCompleted) set.delete(itemKey);
        else set.add(itemKey);
        return { ...current, completedKeys: [...set] };
      });
      loadCompanies();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSavingKey(null);
    }
  }

  if (loading) {
    return (
      <section className="pr-page">
        <header className="rm-overview-header">
          <div className="rm-header-copy">
            <p className="eyebrow">Company Preparation</p>
            <h1>Target Companies</h1>
          </div>
        </header>
        <div className="rm-state-card">
          <LoadingState label="Loading company preparation guides..." />
        </div>
      </section>
    );
  }

  if (activeSlug && (loadingDetail || selected)) {
    return (
      <section className="pr-page">
        <div className="rm-workspace-topbar">
          <nav className="rm-breadcrumbs" aria-label="Breadcrumb">
            <button type="button" className="rm-breadcrumb-btn" onClick={() => setSearchParams({})}>
              Company Preparation
            </button>
            <Icon name="chevronRight" size={14} className="rm-breadcrumb-sep" />
            <span className="rm-breadcrumb-current">{selected?.name || activeSlug}</span>
          </nav>
          <button type="button" className="rm-ghost-btn" onClick={() => setSearchParams({})}>
            <Icon name="arrowLeft" size={15} />
            <span>All Companies</span>
          </button>
        </div>

        {error && <div className="request-error" role="alert"><p>{error}</p></div>}

        {loadingDetail || !selected ? (
          <div className="rm-state-card"><LoadingState label="Loading company guide..." /></div>
        ) : (
          <>
            <header className="pr-domain-hero">
              <div className="pr-domain-hero-left">
                <span className="rm-domain-icon rm-accent-navy">
                  <Icon name="company" size={22} />
                </span>
                <div>
                  <div className="rm-detail-eyebrow-row">
                    <span className="rm-detail-type">{selected.industry}</span>
                    <span className="status-badge status-badge-blue">{selected.difficulty}</span>
                  </div>
                  <h1>{selected.name}</h1>
                  <p className="rm-subtitle">{selected.overview}</p>
                </div>
              </div>
              <div className="pr-domain-hero-meta">
                <span className="rm-section-count">
                  {(selected.completedKeys || []).length} / {(selected.checklist || []).length} ready
                </span>
              </div>
            </header>

            <section className="rm-panel-card">
              <h2>Hiring Pattern</h2>
              <p className="rm-detail-desc">{selected.hiringPattern}</p>
              <div className="pf-chips cp-focus-chips">
                {(selected.focusAreas || []).map((area) => (
                  <span key={area} className="status-badge status-badge-muted">{area}</span>
                ))}
              </div>
            </section>

            <div className="rm-secondary-grid">
              <section className="rm-panel-card">
                <h2>Typical Interview Rounds</h2>
                <div className="co-rounds">
                  {(selected.rounds || []).map((round, idx) => (
                    <div key={round.name} className="co-round-item">
                      <span className="rm-lesson-num">{idx + 1}</span>
                      <div>
                        <strong>{round.name}</strong>
                        <p>{round.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rm-panel-card">
                <div className="rm-section-header">
                  <h2>Preparation Checklist</h2>
                  {!user && <Link className="rm-text-link" to="/signin">Sign in to save</Link>}
                </div>
                <ul className="co-checklist">
                  {(selected.checklist || []).map((item) => {
                    const checked = (selected.completedKeys || []).includes(item.key);
                    return (
                      <li key={item.key}>
                        <label className={`co-check-item${checked ? " is-done" : ""}`}>
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={!user || savingKey === item.key}
                            onChange={() => handleToggleChecklist(item.key, checked)}
                          />
                          <span>{item.label}</span>
                        </label>
                      </li>
                    );
                  })}
                </ul>

                {(selected.resources || []).length > 0 && (
                  <div className="rm-detail-section">
                    <h3>Recommended Modules</h3>
                    <div className="co-resources">
                      {selected.resources.map((res) => (
                        <Link key={res.path} to={res.path} className="secondary-button pr-row-btn">
                          <span>{res.label}</span>
                          <Icon name="arrowRight" size={14} />
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </section>
    );
  }

  return (
    <section className="pr-page">
      <header className="rm-overview-header">
        <div className="rm-header-copy">
          <p className="eyebrow">Company Preparation</p>
          <h1>Target Companies</h1>
          <p className="rm-subtitle">
            Explore hiring patterns, interview stages, focus areas, and trackable preparation checklists for each target company.
          </p>
        </div>
      </header>

      {error && <div className="request-error" role="alert"><p>{error}</p></div>}

      {companies.length === 0 ? (
        <EmptyState
          title="No company guides available"
          description="Company preparation guides have not been loaded yet."
        />
      ) : (
        <div className="rm-domain-grid">
          {companies.map((company) => (
            <article key={company.id} className="rm-domain-card">
              <div className="rm-domain-card-top">
                <span className="rm-domain-icon rm-accent-navy">
                  <Icon name="company" size={19} />
                </span>
                <span className="status-badge status-badge-blue">{company.difficulty}</span>
              </div>
              <div className="rm-domain-card-body">
                <h3>{company.name}</h3>
                <p>{company.overview}</p>
              </div>
              <div className="rm-domain-card-meta">
                <span className="rm-inventory-tag">
                  {user
                    ? `${company.completedChecklistItems} / ${company.totalChecklistItems} checklist completed`
                    : `${company.totalChecklistItems} checklist steps`}
                </span>
              </div>
              <div className="rm-domain-card-footer">
                <button
                  type="button"
                  className="rm-card-action"
                  onClick={() => setSearchParams({ company: company.slug })}
                >
                  <span>Open preparation guide</span>
                  <Icon name="chevronRight" size={16} />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
