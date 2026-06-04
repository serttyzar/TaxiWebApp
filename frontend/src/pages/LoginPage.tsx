import { FormEvent, useState } from 'react';
import { api } from '../api/client';

type Tokens = { access: string; refresh: string };

type Props = {
  onLogin: (tokens: Tokens) => Promise<void> | void;
};

const demoUsers = {
  passenger: { username: 'student', password: 'pass12345' },
  driver: { username: 'driver', password: 'pass12345' },
};

export function LoginPage({ onLogin }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function loginWith(username: string, password: string) {
    const response = await api.post<Tokens>('/auth/token/', { username, password });
    await onLogin(response.data);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'register') {
        await api.post('/auth/register/', { username, password, first_name: name });
      }
      await loginWith(username, password);
    } catch {
      setError('Вход не прошёл. Проверь логин/пароль и что backend запущен.');
    } finally {
      setBusy(false);
    }
  }

  async function loginAsDemo(kind: 'passenger' | 'driver') {
    setError('');
    setBusy(true);
    try {
      await loginWith(demoUsers[kind].username, demoUsers[kind].password);
    } catch {
      setError('Не удалось войти под демо-аккаунтом. Запусти seed_demo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="login-screen">
      <div className="login-copy">
        <h1>ChurTaxi</h1>
        <p>Закажи поездку или принимай заказы — два сценария в одном приложении.</p>
        <div className="demo-row">
          <button className="ghost-button" type="button" disabled={busy} onClick={() => loginAsDemo('passenger')}>
            Войти как пассажир
          </button>
          <button className="ghost-button" type="button" disabled={busy} onClick={() => loginAsDemo('driver')}>
            Войти как водитель
          </button>
        </div>
      </div>

      <form className="auth-panel" onSubmit={submit}>
        <div className="segmented">
          <button className={mode === 'login' ? 'selected' : ''} type="button" onClick={() => setMode('login')}>
            Вход
          </button>
          <button className={mode === 'register' ? 'selected' : ''} type="button" onClick={() => setMode('register')}>
            Регистрация
          </button>
        </div>
        {mode === 'register' && (
          <label>
            Имя
            <input value={name} onChange={(event) => setName(event.target.value)} />
          </label>
        )}
        <label>
          Логин
          <input value={username} onChange={(event) => setUsername(event.target.value)} required />
        </label>
        <label>
          Пароль
          <input
            type="password"
            minLength={6}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="primary-button" type="submit" disabled={busy}>
          {mode === 'register' ? 'Создать аккаунт' : 'Войти'}
        </button>
        {mode === 'register' && (
          <p className="muted">После регистрации ты пассажир. Чтобы стать водителем — заполни профиль в разделе «Профиль».</p>
        )}
      </form>
    </section>
  );
}
