import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTheme } from "../../context/ThemeContext.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { getApiErrorMessage } from "../../services/api.js";
import Icon from "../common/Icon.jsx";

const pageNames = {
  "/": "Overview",
  "/roadmap": "Learning Roadmap",
  "/practice": "Practice & Learn",
  "/assessments": "Assessments",
  "/companies": "Company Preparation",
  "/coding": "Coding Practice",
  "/ai": "AI Assistant",
  "/interviews": "Mock Interview",
  "/performance": "My Performance",
  "/achievements": "Achievements",
  "/signin": "Sign in",
  "/register": "Create account",
};

export default function Header({ onMenuClick }) {
  const { user, logout, updateProfile } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const [panel, setPanel] = useState(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const headerRef = useRef(null);

  useEffect(() => {
    setPanel(null);
    setEditingName(false);
    setProfileMessage("");
  }, [location.pathname]);

  function togglePanel(name) {
    setPanel((current) => (current === name ? null : name));
    setEditingName(false);
    setProfileMessage("");
  }

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setPanel(null);
    };
    const closeOnOutside = (event) => {
      if (headerRef.current && !headerRef.current.contains(event.target)) setPanel(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    window.addEventListener("pointerdown", closeOnOutside);
    return () => {
      window.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("pointerdown", closeOnOutside);
    };
  }, []);

  async function handleSaveName(event) {
    event.preventDefault();
    if (!nameDraft.trim() || savingName) return;
    setSavingName(true);
    setProfileMessage("");
    try {
      await updateProfile(nameDraft.trim());
      setEditingName(false);
      setProfileMessage("Profile updated.");
    } catch (err) {
      setProfileMessage(getApiErrorMessage(err));
    } finally {
      setSavingName(false);
    }
  }

  return (
    <header className="app-header" ref={headerRef}>
      <div className="header-title">
        <button type="button" className="menu-button" aria-label="Open navigation" onClick={onMenuClick}>
          <Icon name="menu" />
        </button>
        <div>
          <span className="header-label">Fun2Learn</span>
          <strong>{pageNames[location.pathname] || "Overview"}</strong>
        </div>
      </div>

      <div className="header-actions">
        <button
          type="button"
          className="icon-button"
          aria-label="Notifications"
          aria-expanded={panel === "notifications"}
          onClick={() => togglePanel("notifications")}
        >
          <Icon name="bell" />
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Account"
          aria-expanded={panel === "account"}
          onClick={() => togglePanel("account")}
        >
          <Icon name="user" />
        </button>
        <button
          type="button"
          className="icon-button theme-button"
          aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
          onClick={toggleTheme}
        >
          <Icon name={theme === "light" ? "moon" : "sun"} />
        </button>

        {panel === "notifications" && (
          <div className="header-popover notifications-popover" role="dialog" aria-label="Notifications">
            <strong>Notifications</strong>
            <p>No new notifications.</p>
          </div>
        )}
        {panel === "account" && (
          <div className="header-popover account-popover" role="dialog" aria-label="Account">
            {user ? (
              <>
                <strong>{user.profile.fullName}</strong>
                <p>{user.email}</p>
                {editingName ? (
                  <form className="account-edit-form" onSubmit={handleSaveName}>
                    <input
                      type="text"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      minLength={2}
                      maxLength={120}
                      aria-label="Full name"
                    />
                    <div className="account-edit-actions">
                      <button type="submit" className="primary-button" disabled={savingName}>
                        {savingName ? "Saving…" : "Save"}
                      </button>
                      <button type="button" className="secondary-button" onClick={() => setEditingName(false)}>
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      setNameDraft(user.profile.fullName);
                      setEditingName(true);
                      setProfileMessage("");
                    }}
                  >
                    Edit profile
                  </button>
                )}
                {profileMessage && <p className="account-feedback">{profileMessage}</p>}
                <button
                  type="button"
                  className="secondary-button"
                  onClick={async () => {
                    await logout();
                    setPanel(null);
                  }}
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <strong>Guest</strong>
                <p>Sign in to save your progress, assessments, and interviews.</p>
                <Link className="primary-button full-width" to="/signin" onClick={() => setPanel(null)}>
                  Sign in
                </Link>
                <Link className="secondary-button full-width" to="/register" onClick={() => setPanel(null)}>
                  Create account
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
