import { useMemo, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../store/auth.js';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((s) => s.login);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const redirectTo = useMemo(() => location.state?.from || '/chats', [location.state]);

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login({ email, password });
      navigate(redirectTo);
    } catch (e2) {
      setError(e2?.response?.data?.error ?? 'Ошибка входа');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-xl border border-primary-900/60 bg-black p-6">
      <h1 className="text-xl font-semibold">Вход</h1>

      <form className="mt-4 grid gap-3" onSubmit={onSubmit}>
        <label className="grid gap-1 text-sm">
          Email
          <input
            className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            type="email"
            autoComplete="email"
            required
          />
        </label>
        <label className="grid gap-1 text-sm">
          Пароль
          <input
            className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            type="password"
            autoComplete="current-password"
            required
          />
        </label>

        {error ? <div className="rounded-md border border-red-700/60 bg-black p-3 text-sm text-red-300">{error}</div> : null}

        <button
          className="rounded-md bg-primary-600 px-4 py-2 font-medium text-white hover:bg-primary-700 disabled:opacity-50"
          disabled={loading}
          type="submit"
        >
          {loading ? 'Входим…' : 'Войти'}
        </button>
      </form>

      <div className="mt-4 text-sm text-zinc-400">
        Нет аккаунта?{' '}
        <Link className="text-primary-300 hover:underline" to="/register">
          Регистрация
        </Link>
      </div>
    </div>
  );
}

