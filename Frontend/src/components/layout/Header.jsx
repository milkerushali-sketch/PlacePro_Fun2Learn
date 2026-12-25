import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useTheme } from "../../context/ThemeContext.jsx";
import Icon from "../common/Icon.jsx";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";

const AUTH_REQUIRED = import.meta.env.PROD || import.meta.env.VITE_AUTH_REQUIRED === "true";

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
};

export default function Header({ onMenuClick }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const [panel, setPanel] = useState(null);
  const headerRef = useRef(null);

  useEffect(() => {
    setPanel(null);
  }, [location.pathname]);

  function togglePanel(name) {
    setPanel((current) => (current === name ? null : name));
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
        {AUTH_REQUIRED && (
          <button
            type="button"
            className="icon-button"
            aria-label="Account"
            aria-expanded={panel === "account"}
            onClick={() => setPanel((current) => current === "account" ? null : "account")}
          >
            <Icon name="user" />
          </button>
        )}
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
            <p>No notifications.</p>
          </div>
        )}
        {AUTH_REQUIRED && panel === "account" && (
          <div className="header-popover account-popover" role="dialog" aria-label="Account">
            {user ? (
              <>
                <strong>{user.profile.fullName}</strong>
                <p>{user.email}</p>
                <button type="button" className="secondary-button" onClick={async () => { await logout(); setPanel(null); }}>
                  Sign out
                </button>
              </>
            ) : (
              <>
                <strong>Guest</strong>
                <p>Sign in to continue.</p>
                <Link to="/signin">Sign in</Link>
              </>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
