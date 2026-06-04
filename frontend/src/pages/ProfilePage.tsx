import { FormEvent, useEffect, useMemo, useState } from 'react';
import type { Car, DriverProfile, Ride, User, UserRole } from '../api/client';
import { api } from '../api/client';

type Props = {
  role: UserRole;
  onLogout: () => void;
  onBecameDriver: () => void;
};

const activeStatuses = ['created', 'accepted', 'in_progress'];
const statusNames: Record<string, string> = {
  created: 'Создана',
  accepted: 'Принята',
  in_progress: 'В пути',
  completed: 'Завершена',
  cancelled: 'Отменена',
};

export function ProfilePage({ role, onLogout, onBecameDriver }: Props) {
  const [user, setUser] = useState<User | null>(null);
  const [rides, setRides] = useState<Ride[]>([]);
  const [driverProfile, setDriverProfile] = useState<DriverProfile | null>(null);
  const [cars, setCars] = useState<Car[]>([]);

  const [phone, setPhone] = useState('+7');
  const [license, setLicense] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [color, setColor] = useState('');
  const [plate, setPlate] = useState('');

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function loadProfile() {
    const [meResponse, ridesResponse] = await Promise.all([
      api.get<User>('/auth/me/'),
      api.get<Ride[]>('/rides/'),
    ]);
    setUser(meResponse.data);
    setRides(ridesResponse.data);

    if (role === 'driver') {
      const [driversResponse, carsResponse] = await Promise.all([
        api.get<DriverProfile[]>('/drivers/'),
        api.get<Car[]>('/cars/'),
      ]);
      const profile = driversResponse.data[0] ?? null;
      setDriverProfile(profile);
      setCars(carsResponse.data);
    }
  }

  useEffect(() => {
    loadProfile();
  }, [role]);

  const stats = useMemo(() => {
    const active = rides.filter((ride) => activeStatuses.includes(ride.status)).length;
    const completed = rides.filter((ride) => ride.status === 'completed');
    const money = completed.reduce((sum, ride) => sum + Number(ride.price), 0);
    return { active, completed: completed.length, money };
  }, [rides]);

  async function becomeDriver(event: FormEvent) {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      await api.post('/drivers/', { phone, license_number: license });
      await api.post('/cars/', {
        brand,
        model,
        color: color || 'Графитовый',
        plate_number: plate,
        seats: 4,
      });
      setMessage('Профиль водителя создан.');
      onBecameDriver();
    } catch {
      setError('Не получилось сохранить. Проверь, что номер прав и госномер уникальны.');
    }
  }

  async function addCar(event: FormEvent) {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      await api.post('/cars/', {
        brand,
        model,
        color: color || 'Графитовый',
        plate_number: plate,
        seats: 4,
      });
      setBrand('');
      setModel('');
      setColor('');
      setPlate('');
      setMessage('Машина добавлена.');
      await loadProfile();
    } catch {
      setError('Не получилось добавить машину. Проверь, что госномер уникален.');
    }
  }

  return (
    <section className="page profile-page">
      <div className="page-header">
        <span>{role === 'driver' ? 'Водитель' : 'Пассажир'}</span>
        <h1>Профиль ChurTaxi</h1>
      </div>

      <div className="profile-grid">
        <article className="profile-card identity-card">
          <div className="avatar">{user?.first_name?.[0] || user?.username?.[0] || 'C'}</div>
          <div>
            <span>Аккаунт</span>
            <h2>{user?.first_name || user?.username || 'Пользователь'}</h2>
            <p>{user?.username}</p>
          </div>
        </article>

        <article className="profile-card stat-card">
          <span>Активные</span>
          <strong>{stats.active}</strong>
        </article>
        <article className="profile-card stat-card">
          <span>Завершённые</span>
          <strong>{stats.completed}</strong>
        </article>
        <article className="profile-card stat-card">
          <span>{role === 'driver' ? 'Заработано' : 'Потрачено'}</span>
          <strong>{Math.round(stats.money)} ₽</strong>
        </article>
      </div>

      {role === 'passenger' ? (
        <div className="profile-grid wide">
          <form className="form-panel" onSubmit={becomeDriver}>
            <h2>Стать водителем</h2>
            <p className="muted">Заполни профиль и первую машину, чтобы принимать заказы.</p>
            <label>
              Телефон
              <input value={phone} onChange={(event) => setPhone(event.target.value)} required />
            </label>
            <label>
              Номер водительского удостоверения
              <input value={license} onChange={(event) => setLicense(event.target.value)} required />
            </label>
            <div className="split-fields">
              <label>
                Марка
                <input value={brand} onChange={(event) => setBrand(event.target.value)} required />
              </label>
              <label>
                Модель
                <input value={model} onChange={(event) => setModel(event.target.value)} required />
              </label>
            </div>
            <div className="split-fields">
              <label>
                Цвет
                <input value={color} onChange={(event) => setColor(event.target.value)} placeholder="Графитовый" />
              </label>
              <label>
                Госномер
                <input value={plate} onChange={(event) => setPlate(event.target.value)} required />
              </label>
            </div>
            {message && <p className="success">{message}</p>}
            {error && <p className="error">{error}</p>}
            <button className="primary-button" type="submit">Сохранить и стать водителем</button>
          </form>

          <article className="profile-card">
            <h2>Последние поездки</h2>
            <div className="car-list">
              {rides.slice(0, 4).map((ride) => (
                <div className="car-row" key={ride.id}>
                  <strong>{ride.destination_address}</strong>
                  <span>{statusNames[ride.status]} · {ride.price} ₽</span>
                </div>
              ))}
              {rides.length === 0 && <p className="muted">После первого заказа здесь появится история.</p>}
            </div>
          </article>
        </div>
      ) : (
        <div className="profile-grid wide">
          <form className="form-panel" onSubmit={addCar}>
            <h2>Новая машина</h2>
            <p className="muted">Профиль водителя уже есть{driverProfile ? ` (${driverProfile.phone})` : ''}. Добавь ещё одну машину.</p>
            <div className="split-fields">
              <label>
                Марка
                <input value={brand} onChange={(event) => setBrand(event.target.value)} required />
              </label>
              <label>
                Модель
                <input value={model} onChange={(event) => setModel(event.target.value)} required />
              </label>
            </div>
            <div className="split-fields">
              <label>
                Цвет
                <input value={color} onChange={(event) => setColor(event.target.value)} placeholder="Графитовый" />
              </label>
              <label>
                Госномер
                <input value={plate} onChange={(event) => setPlate(event.target.value)} required />
              </label>
            </div>
            {message && <p className="success">{message}</p>}
            {error && <p className="error">{error}</p>}
            <button className="primary-button" type="submit">Добавить машину</button>
          </form>

          <article className="profile-card">
            <h2>Машины</h2>
            <div className="car-list">
              {cars.map((car) => (
                <div className="car-row" key={car.id}>
                  <strong>{car.brand} {car.model}</strong>
                  <span>{car.color} · {car.plate_number}</span>
                </div>
              ))}
              {cars.length === 0 && <p className="muted">Пока нет машин.</p>}
            </div>
          </article>
        </div>
      )}

      <button className="ghost-button profile-logout" type="button" onClick={onLogout}>Выйти</button>
    </section>
  );
}
