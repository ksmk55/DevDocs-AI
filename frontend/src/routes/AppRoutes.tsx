import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '../components/layout/AppShell';
import { ActivityPage } from '../pages/ActivityPage';
import { AssistantPage } from '../pages/AssistantPage';
import { ConversationsPage } from '../pages/ConversationsPage';
import { DashboardPage } from '../pages/DashboardPage';
import { DocumentDetailsPage } from '../pages/DocumentDetailsPage';
import { DocumentsPage } from '../pages/DocumentsPage';
import { GitHubPage } from '../pages/GitHubPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { ProjectDetailsPage } from '../pages/ProjectDetailsPage';
import { ProjectNewPage } from '../pages/ProjectNewPage';
import { ProjectsPage } from '../pages/ProjectsPage';
import { SearchPage } from '../pages/SearchPage';
import { SettingsPage } from '../pages/SettingsPage';
import { LoginPage } from '../pages/auth/LoginPage';
import { RegisterPage } from '../pages/auth/RegisterPage';
import { ProtectedRoute } from './ProtectedRoute';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<DashboardPage />} />

          <Route path="/projects" element={<ProjectsPage />} />
          <Route path="/projects/new" element={<ProjectNewPage />} />
          <Route path="/projects/:projectId" element={<ProjectDetailsPage initialTab="overview" />} />
          <Route
            path="/projects/:projectId/settings"
            element={<ProjectDetailsPage initialTab="settings" />}
          />
          <Route
            path="/projects/:projectId/documents"
            element={<ProjectDetailsPage initialTab="documents" />}
          />
          <Route
            path="/projects/:projectId/assistant"
            element={<ProjectDetailsPage initialTab="assistant" />}
          />

          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/documents/:documentId" element={<DocumentDetailsPage />} />

          <Route path="/assistant" element={<AssistantPage />} />
          <Route path="/conversations" element={<ConversationsPage />} />
          <Route path="/conversations/:conversationId" element={<AssistantPage />} />

          <Route path="/search" element={<SearchPage />} />
          <Route path="/github" element={<GitHubPage />} />
          <Route path="/activity" element={<ActivityPage />} />

          <Route path="/settings" element={<SettingsPage initialTab="preferences" />} />
          <Route path="/settings/profile" element={<SettingsPage initialTab="profile" />} />
          <Route
            path="/settings/preferences"
            element={<SettingsPage initialTab="preferences" />}
          />

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
