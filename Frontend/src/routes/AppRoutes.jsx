import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "../layouts/AppLayout.jsx";
import DashboardPage from "../pages/DashboardPage.jsx";
import NotFoundPage from "../pages/NotFoundPage.jsx";
import ComingSoonPage from "../pages/ComingSoonPage.jsx";
import AuthShellPage from "../pages/AuthShellPage.jsx";

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/dashboard" element={<Navigate to="/" replace />} />
        <Route path="/roadmap" element={<ComingSoonPage title="Learning Roadmap" />} />
        <Route path="/practice" element={<ComingSoonPage title="Practice & Learn" />} />
        <Route path="/companies" element={<ComingSoonPage title="Company Preparation" />} />
        <Route path="/coding" element={<ComingSoonPage title="Coding Practice" />} />
        <Route path="/ai" element={<ComingSoonPage title="AI Learning Assistant" />} />
        <Route path="/interviews" element={<ComingSoonPage title="Mock Interview" />} />
        <Route path="/performance" element={<ComingSoonPage title="My Performance" />} />
        <Route path="/achievements" element={<ComingSoonPage title="Achievements" />} />
        <Route path="/signin" element={<AuthShellPage mode="signin" />} />
        <Route path="/register" element={<AuthShellPage mode="register" />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
