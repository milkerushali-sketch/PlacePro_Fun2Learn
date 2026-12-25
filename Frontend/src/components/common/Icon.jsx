const paths = {
  menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" /><path d="M10 21h4" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></>,
  theme: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19" /></>,
  overview: <><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /></>,
  roadmap: <><circle cx="5" cy="18" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="6" r="2" /><path d="M7 17l3-3M13 10l5-3" /></>,
  practice: <><path d="M4 19V5M4 19h16" /><path d="M7 16l3-4 3 2 4-6" /></>,
  company: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V4h8v3M8 12h8M12 10v4" /></>,
  code: <><path d="m8 9-4 3 4 3M16 9l4 3-4 3M14 5l-4 14" /></>,
  ai: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M9 9h6M9 13h3M16 13h.01" /></>,
  interview: <><circle cx="12" cy="7" r="3" /><path d="M5 20c1-5 3-7 7-7s6 2 7 7" /><path d="M8 3h8" /></>,
  performance: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  achievement: <><circle cx="12" cy="8" r="5" /><path d="M8 12l-2 8 6-3 6 3-2-8" /></>,
};

export default function Icon({ name, size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] || paths.overview}
    </svg>
  );
}
