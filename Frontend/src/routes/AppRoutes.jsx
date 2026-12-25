import { Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "../layouts/AppLayout.jsx";
import DashboardPage from "../pages/DashboardPage.jsx";
import NotFoundPage from "../pages/NotFoundPage.jsx";
import ComingSoonPage from "../pages/ComingSoonPage.jsx";
import RoadmapPage from "../pages/RoadmapPage.jsx";
import PracticePage from "../pages/PracticePage.jsx";
import AssessmentsPage from "../pages/AssessmentsPage.jsx";
import CodingPracticePage from "../pages/CodingPracticePage.jsx";
import AiAssistantPage from "../pages/AiAssistantPage.jsx";
import MockInterviewPage from "../pages/MockInterviewPage.jsx";
import PerformancePage from "../pages/PerformancePage.jsx";
import AuthShellPage from "../pages/AuthShellPage.jsx";
import ProtectedRoute from "../components/common/ProtectedRoute.jsx";

const AUTH_REQUIRED = import.meta.env.PROD || import.meta.env.VITE_AUTH_REQUIRED === "true";

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
        <Route path="/dashboard" element={<Navigate to="/" replace />} />
        <Route path="/roadmap" element={<ProtectedRoute><RoadmapPage /></ProtectedRoute>} />
        <Route path="/practice" element={<ProtectedRoute><PracticePage /></ProtectedRoute>} />
        <Route path="/assessments" element={<ProtectedRoute><AssessmentsPage /></ProtectedRoute>} />
        <Route path="/companies" element={<ProtectedRoute><ComingSoonPage title="Company Preparation" /></ProtectedRoute>} />
        <Route path="/coding" element={<ProtectedRoute><CodingPracticePage /></ProtectedRoute>} />
        <Route path="/ai" element={<ProtectedRoute><AiAssistantPage /></ProtectedRoute>} />
        <Route path="/interviews" element={<ProtectedRoute><MockInterviewPage /></ProtectedRoute>} />
        <Route path="/performance" element={<ProtectedRoute><PerformancePage /></ProtectedRoute>} />
        <Route path="/achievements" element={<ProtectedRoute><ComingSoonPage title="Achievements" /></ProtectedRoute>} />
        <Route path="/signin" element={AUTH_REQUIRED ? <AuthShellPage mode="signin" /> : <Navigate to="/" replace />} />
        <Route path="/register" element={<Navigate to="/" replace />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
