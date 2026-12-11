import { useEffect, useState, type ReactNode } from "react";
import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import { LoadingMessage } from "./components/feedback/LoadingMessage";
import { AppFooter } from "./components/layout/AppFooter";
import { AppHeader } from "./components/layout/AppHeader";
import { LazyRouteBoundary } from "./components/routing/LazyRouteBoundary";
import {
  authenticatedPageLoaders,
  preloadAuthenticatedPage,
} from "./components/routing/authenticatedPageLoaders";
import { lazyPage } from "./components/routing/lazyPage";
import { api } from "./lib/api";
import { useAuth } from "./features/auth/AuthContext";
import { ForgotPasswordPage } from "./features/auth/ForgotPasswordPage";
import { LoginPage } from "./features/auth/LoginPage";
import { RegisterPage } from "./features/auth/RegisterPage";
import { ResetPasswordPage } from "./features/auth/ResetPasswordPage";

/** Telas autenticadas: cada uma vira um arquivo próprio, renderizado sob o `LazyRouteBoundary` do `ProtectedLayout`. */
const DashboardPage = lazyPage(authenticatedPageLoaders["/"], "DashboardPage");
const AccidentsPage = lazyPage(authenticatedPageLoaders["/accidents"], "AccidentsPage");
const AccidentFormPage = lazyPage(
  authenticatedPageLoaders["/accidents/new"],
  "AccidentFormPage",
);
const AccidentImportPage = lazyPage(
  authenticatedPageLoaders["/accidents/import"],
  "AccidentImportPage",
);
const ProfilePage = lazyPage(authenticatedPageLoaders["/profile"], "ProfilePage");
const UsersPage = lazyPage(authenticatedPageLoaders["/users"], "UsersPage");
const AdminRequestsPage = lazyPage(
  authenticatedPageLoaders["/admin/requests"],
  "AdminRequestsPage",
);
const ActivityPage = lazyPage(authenticatedPageLoaders["/activity"], "ActivityPage");

function AdminRoute({ children }: { children: ReactNode }) {
  const { isAdmin, loading } = useAuth();
  if (loading) return <LoadingMessage />;
  if (!isAdmin) return <Navigate to="/" replace />;
  return children;
}

function WriteRoute({ children }: { children: ReactNode }) {
  const { canWriteAccidents, loading } = useAuth();
  if (loading) return <LoadingMessage />;
  if (!canWriteAccidents) return <Navigate to="/accidents" replace />;
  return children;
}

function ProtectedLayout() {
  const { user, loading, logout, canWriteAccidents, isAdmin } = useAuth();
  const [pendingRequests, setPendingRequests] = useState(0);

  useEffect(() => {
    preloadAuthenticatedPage("/");
  }, []);

  useEffect(() => {
    if (!isAdmin) {
      setPendingRequests(0);
      return;
    }
    let cancelled = false;
    const load = () => {
      api<{ pendingEditorRequests: number }>("/notifications/summary")
        .then((summary) => {
          if (!cancelled) setPendingRequests(summary.pendingEditorRequests);
        })
        .catch(() => {
          if (!cancelled) setPendingRequests(0);
        });
    };
    load();
    const timer = window.setInterval(load, 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isAdmin]);

  if (loading) {
    return (
      <div className="login-page">
        <LoadingMessage />
        <AppFooter />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="app-shell">
      <AppHeader
        user={user}
        canWriteAccidents={canWriteAccidents}
        isAdmin={isAdmin}
        pendingRequests={pendingRequests}
        onLogout={logout}
      />
      <main className="content">
        <LazyRouteBoundary>
          <Outlet />
        </LazyRouteBoundary>
      </main>
      <AppFooter className="app-footer--sticky" />
    </div>
  );
}

export function App() {
  return (
    <>
      <Analytics />
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route element={<ProtectedLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="accidents" element={<AccidentsPage />} />
          <Route
            path="accidents/new"
            element={
              <WriteRoute>
                <AccidentFormPage />
              </WriteRoute>
            }
          />
          <Route
            path="accidents/import"
            element={
              <WriteRoute>
                <AccidentImportPage />
              </WriteRoute>
            }
          />
          <Route path="accidents/:id" element={<AccidentFormPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route
            path="users"
            element={
              <AdminRoute>
                <UsersPage />
              </AdminRoute>
            }
          />
          <Route
            path="admin/requests"
            element={
              <AdminRoute>
                <AdminRequestsPage />
              </AdminRoute>
            }
          />
          <Route
            path="activity"
            element={
              <AdminRoute>
                <ActivityPage />
              </AdminRoute>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
