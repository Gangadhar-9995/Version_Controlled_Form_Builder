import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, Route, Routes } from 'react-router-dom';
import { loadMe } from './store/authSlice.js';
import { AppLayout } from './layouts/AppLayout.jsx';
import { AuthPage } from './pages/AuthPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { FormsPage } from './pages/FormsPage.jsx';
import { BuilderPage } from './pages/BuilderPage.jsx';
import { VersionsPage } from './pages/VersionsPage.jsx';
import { ComparePage } from './pages/ComparePage.jsx';
import { PublicFormPage } from './pages/PublicFormPage.jsx';
import { ConfirmationPage } from './pages/ConfirmationPage.jsx';
import { SubmissionsPage } from './pages/SubmissionsPage.jsx';
import { AdminPage } from './pages/AdminPage.jsx';

function Protected({ children, admin = false }) {
  const { user, initialized } = useSelector((state) => state.auth);
  if (!initialized) return <div className="grid min-h-screen place-items-center">Loading FormFlow…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (admin && user.role !== 'admin') return <Navigate to="/app" replace />;
  return children;
}

export default function App() {
  const dispatch = useDispatch();
  useEffect(() => {
    dispatch(loadMe());
  }, [dispatch]);
  return (
    <Routes>
      <Route path="/login" element={<AuthPage />} />
      <Route path="/f/:slug" element={<PublicFormPage />} />
      <Route path="/confirmation/:reference" element={<ConfirmationPage />} />
      <Route
        path="/app"
        element={
          <Protected>
            <AppLayout />
          </Protected>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="forms" element={<FormsPage />} />
        <Route path="submissions" element={<FormsPage responsePicker />} />
        <Route path="forms/:formId/builder/:versionId" element={<BuilderPage />} />
        <Route path="forms/:formId/versions" element={<VersionsPage />} />
        <Route path="forms/:formId/compare" element={<ComparePage />} />
        <Route path="forms/:formId/submissions" element={<SubmissionsPage />} />
        <Route
          path="admin"
          element={
            <Protected admin>
              <AdminPage />
            </Protected>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/app" replace />} />
    </Routes>
  );
}
