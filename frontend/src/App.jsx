import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';

import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import EmployeesPage from './pages/EmployeesPage';
import EmployeeProfilePage from './pages/EmployeeProfilePage';
import BenchManagementPage from './pages/BenchManagementPage';
import ProjectsPage from './pages/ProjectsPage';
import MatchingPage from './pages/MatchingPage';
import SkillGapPage from './pages/SkillGapPage';
import LearningPage from './pages/LearningPage';
import SimulatorPage from './pages/SimulatorPage';
import AllocationsPage from './pages/AllocationsPage';
import AnalyticsPage from './pages/AnalyticsPage';
import AdminUsersAuditPage from './pages/AdminUsersAuditPage';
import SettingsPage from './pages/SettingsPage';
import ProjectRequirementsPage from './pages/ProjectRequirementsPage';
import TeamCompositionPage from './pages/TeamCompositionPage';

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="profile" element={<EmployeeProfilePage />} />
              <Route
                path="employees"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN', 'RESOURCE_MANAGER', 'PROJECT_MANAGER']}>
                    <EmployeesPage />
                  </ProtectedRoute>
                }
              />
              <Route path="employees/:id" element={<EmployeeProfilePage />} />
              <Route
                path="bench"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN', 'RESOURCE_MANAGER']}>
                    <BenchManagementPage />
                  </ProtectedRoute>
                }
              />
              <Route path="projects" element={<ProjectsPage />} />
              <Route
                path="project-requirements"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER']}>
                    <ProjectRequirementsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="team-studio"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN', 'PROJECT_MANAGER', 'RESOURCE_MANAGER']}>
                    <TeamCompositionPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="matching"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN', 'RESOURCE_MANAGER', 'PROJECT_MANAGER']}>
                    <MatchingPage />
                  </ProtectedRoute>
                }
              />
              <Route path="skill-gaps" element={<SkillGapPage />} />
              <Route path="learning" element={<LearningPage />} />
              <Route path="simulator" element={<SimulatorPage />} />
              <Route path="allocations" element={<AllocationsPage />} />
              <Route
                path="analytics"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN', 'RESOURCE_MANAGER', 'PROJECT_MANAGER']}>
                    <AnalyticsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="admin/users"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN', 'RESOURCE_MANAGER']}>
                    <AdminUsersAuditPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="settings"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN', 'RESOURCE_MANAGER', 'PROJECT_MANAGER']}>
                    <SettingsPage />
                  </ProtectedRoute>
                }
              />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
