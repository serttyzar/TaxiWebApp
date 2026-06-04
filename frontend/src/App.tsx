import { useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { api, Me, UserRole } from './api/client';
import { DriverPage } from './pages/DriverPage';
import { LoginPage } from './pages/LoginPage';
import { OrderMapPage } from './pages/OrderMapPage';
import { ProfilePage } from './pages/ProfilePage';
import { RidesPage } from './pages/RidesPage';

export type Page = 'order' | 'rides' | 'driver' | 'profile';
export type Theme = 'light' | 'dark';

function defaultPage(role: UserRole): Page {
  return role === 'driver' ? 'driver' : 'order';
}

// Корневой компонент: держит роль, активную страницу и тему.
// Роль приходит с бэка через /auth/me/, не выбирается руками.
export function App() {
  const [role, setRole] = useState<UserRole | null>(null);
  const [page, setPage] = useState<Page>('order');
  const [theme, setTheme] = useState<Theme>(
    localStorage.getItem('theme') === 'dark' ? 'dark' : 'light',
  );
  const [loading, setLoading] = useState(true);

  // При старте: если в localStorage есть токен — спросим у бэка, кто я.
  useEffect(() => {
    const token = localStorage.getItem('accessToken');
    if (!token) {
      setLoading(false);
      return;
    }
    api.get<Me>('/auth/me/')
      .then((response) => {
        const next: UserRole = response.data.is_driver ? 'driver' : 'passenger';
        setRole(next);
        setPage(defaultPage(next));
      })
      .catch(() => {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
      })
      .finally(() => setLoading(false));
  }, []);

  // После успешного логина сохраняем JWT и сразу подтягиваем роль с бэка.
  async function login(tokens: { access: string; refresh: string }) {
    localStorage.setItem('accessToken', tokens.access);
    localStorage.setItem('refreshToken', tokens.refresh);
    const response = await api.get<Me>('/auth/me/');
    const next: UserRole = response.data.is_driver ? 'driver' : 'passenger';
    setRole(next);
    setPage(defaultPage(next));
  }

  function logout() {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    setRole(null);
  }

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('theme', next);
    setTheme(next);
  }

  // Колбэк из ProfilePage: пассажир заполнил профиль водителя и стал водителем.
  function becameDriver() {
    setRole('driver');
    setPage('driver');
  }

  return (
    <div className="app-shell" data-theme={theme}>
      {loading ? (
        <p className="muted page-loader">Загрузка...</p>
      ) : role ? (
        <Layout currentPage={page} role={role} onNavigate={setPage} onLogout={logout} onToggleTheme={toggleTheme} theme={theme}>
          {page === 'order' && role === 'passenger' && <OrderMapPage />}
          {page === 'driver' && role === 'driver' && <DriverPage />}
          {page === 'rides' && <RidesPage role={role} />}
          {page === 'profile' && <ProfilePage role={role} onLogout={logout} onBecameDriver={becameDriver} />}
        </Layout>
      ) : (
        <LoginPage onLogin={login} />
      )}
    </div>
  );
}
