import { Car, ClipboardList, MapPinned, Moon, Sun, UserRound } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Page, Theme } from '../App';
import type { UserRole } from '../api/client';

type NavItem = { page: Page; label: string; icon: typeof Car };

const passengerNav: NavItem[] = [
  { page: 'order', label: 'Заказ', icon: MapPinned },
  { page: 'rides', label: 'История', icon: ClipboardList },
  { page: 'profile', label: 'Профиль', icon: UserRound },
];

const driverNav: NavItem[] = [
  { page: 'driver', label: 'Работа', icon: Car },
  { page: 'rides', label: 'История', icon: ClipboardList },
  { page: 'profile', label: 'Профиль', icon: UserRound },
];

type Props = {
  children: ReactNode;
  currentPage: Page;
  role: UserRole;
  theme: Theme;
  onNavigate: (page: Page) => void;
  onLogout: () => void;
  onToggleTheme: () => void;
};

export function Layout({ children, currentPage, role, theme, onNavigate, onLogout, onToggleTheme }: Props) {
  const items = role === 'driver' ? driverNav : passengerNav;
  const isMap = currentPage === 'order' || currentPage === 'driver';

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">Ч</span>
          <span>ChurTaxi</span>
        </div>

        <nav className="nav">
          {items.map(({ page, label, icon: Icon }) => (
            <button
              className={currentPage === page ? 'active' : ''}
              key={page}
              type="button"
              onClick={() => onNavigate(page)}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>

        <div className="topbar-actions">
          <button className="icon-button" type="button" title="Переключить тему" onClick={onToggleTheme}>
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <span className="role-badge">{role === 'driver' ? 'Водитель' : 'Пассажир'}</span>
          <button className="logout-button" type="button" onClick={onLogout}>Выйти</button>
        </div>
      </header>

      <main className={isMap ? 'content map-content' : 'content'}>{children}</main>
    </>
  );
}
