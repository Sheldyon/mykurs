import { Navigate, Route, Routes, Link, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuthStore } from './store/auth.js';
import { syncTokensFromStore } from './lib/api.js';

import WelcomePage from './pages/WelcomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ChatsPage from './pages/ChatsPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import TemplatesPage from './pages/TemplatesPage.jsx';
import InstructorsPage from './pages/InstructorsPage.jsx';
import ApplicantProfilePage from './pages/ApplicantProfilePage.jsx';
import { ToastProvider } from './components/Toast.jsx';

function Shell({ children }) {
  const { user, logout, bootstrapped } = useAuthStore();
  const location = useLocation();
  const needsScores =
    Boolean(bootstrapped) &&
    user?.role === 'applicant' &&
    !(
      user?.ct_subject_1 &&
      user?.ct_subject_2 &&
      user?.ct_subject_3 &&
      user?.ct_score_1 !== null &&
      user?.ct_score_2 !== null &&
      user?.ct_score_3 !== null &&
      user?.gpa !== null
    );

  return (
    <div className="min-h-screen">
      <header className="border-b border-primary-900/60 bg-black">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="font-semibold tracking-wide text-primary-300 hover:text-primary-200">
            BSTU Messenger
          </Link>

          <nav className="flex items-center gap-3 text-sm">
            {user ? (
              <>
                {user.role === 'applicant' ? (
                  <Link className="hover:text-primary-200" to="/instructors">
                    Приёмная кампания
                  </Link>
                ) : null}
                <Link className="hover:text-primary-200" to="/chats">
                  Чаты
                </Link>
                <Link className="hover:text-primary-200" to="/profile">
                  Профиль
                </Link>
                {user.role === 'instructor' ? (
                  <Link className="hover:text-primary-200" to="/templates">
                    Шаблоны
                  </Link>
                ) : null}
                <button
                  onClick={() => logout()}
                  className="rounded-md border border-primary-900/60 bg-black px-3 py-1.5 text-primary-200 hover:bg-primary-950/20"
                  type="button"
                >
                  Выйти
                </button>
              </>
            ) : (
              <>
                {location.pathname !== '/login' ? (
                  <Link className="hover:text-primary-200" to="/login">
                    Вход
                  </Link>
                ) : null}
                {location.pathname !== '/register' ? (
                  <Link className="rounded-md bg-primary-600 px-3 py-1.5 text-white hover:bg-primary-700" to="/register">
                    Регистрация
                  </Link>
                ) : null}
              </>
            )}
          </nav>
        </div>
      </header>

      {needsScores ? (
        <div className="mx-auto mt-4 max-w-6xl px-4">
          <div className="rounded-xl border border-yellow-700/60 bg-black p-4 text-sm text-yellow-200">
            Пожалуйста, заполните результаты ЦТ и GPA в профиле, чтобы продолжить приёмную кампанию.
            <Link className="ml-2 text-primary-200 hover:underline" to="/profile">
              Перейти в профиль
            </Link>
          </div>
        </div>
      ) : null}

      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}

function RequireAuth({ children }) {
  const { user, accessToken, bootstrapped } = useAuthStore();
  const location = useLocation();
  if (!bootstrapped && accessToken) {
    return <div className="text-sm text-zinc-300">Загружаем…</div>;
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + (location.search || '') }} />;
  return children;
}

function RequireRole({ role, children }) {
  const { user, accessToken, bootstrapped } = useAuthStore();
  const location = useLocation();
  if (!bootstrapped && accessToken) {
    return <div className="text-sm text-zinc-300">Загружаем…</div>;
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + (location.search || '') }} />;
  if (user.role !== role) return <Navigate to="/chats" replace />;
  return children;
}

export default function App() {
  const { bootstrap, accessToken, refreshToken } = useAuthStore();

  useEffect(() => {
    syncTokensFromStore({ accessToken, refreshToken });
  }, [accessToken, refreshToken]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  return (
    <ToastProvider>
      <Shell>
        <Routes>
          <Route path="/" element={<WelcomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route
            path="/instructors"
            element={
              <RequireAuth>
                <InstructorsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/chats"
            element={
              <RequireAuth>
                <ChatsPage />
              </RequireAuth>
            }
          />
          <Route
            path="/profile"
            element={
              <RequireAuth>
                <ProfilePage />
              </RequireAuth>
            }
          />
          <Route
            path="/templates"
            element={
              <RequireRole role="instructor">
                <TemplatesPage />
              </RequireRole>
            }
          />
          <Route
            path="/applicants/:userId"
            element={
              <RequireRole role="instructor">
                <ApplicantProfilePage />
              </RequireRole>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Shell>
    </ToastProvider>
  );
}

