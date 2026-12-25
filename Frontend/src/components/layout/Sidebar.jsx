import { NavLink } from "react-router-dom";
import Icon from "../common/Icon.jsx";

const navigation = [
  { label: "Overview", to: "/", icon: "overview" },
  { label: "Learning Roadmap", to: "/roadmap", icon: "roadmap" },
  { label: "Practice & Learn", to: "/practice", icon: "practice" },
  { label: "Assessments", to: "/assessments", icon: "assessment" },
  { label: "Company Preparation", to: "/companies", icon: "company" },
  { label: "Coding Practice", to: "/coding", icon: "code" },
  { label: "AI Assistant", to: "/ai", icon: "ai" },
  { label: "Mock Interview", to: "/interviews", icon: "interview" },
  { label: "My Performance", to: "/performance", icon: "performance" },
  { label: "Achievements", to: "/achievements", icon: "achievement" },
];

export default function Sidebar({ open, onClose }) {
  const configuredUrl = import.meta.env.VITE_PLACEPRO_URL;
  const placeProUrl = /^https?:\/\//i.test(configuredUrl || "") ? configuredUrl : null;

  return (
    <aside className={`sidebar${open ? " open" : ""}`} aria-label="Primary navigation">
      <button type="button" className="sidebar-close" aria-label="Close navigation" onClick={onClose}>×</button>
      <div className="brand">
        <strong>Fun2Learn</strong>
        <span>by PlacePro</span>
      </div>
      <nav className="sidebar-nav" aria-label="Main navigation">
        {navigation.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `nav-item${isActive ? " active" : ""}`}
            onClick={onClose}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
      {placeProUrl && (
        <a className="placepro-link" href={placeProUrl} target="_blank" rel="noreferrer">
          Back to PlacePro
        </a>
      )}
    </aside>
  );
}
