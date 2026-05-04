import { useMemo, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../store/auth.js';

export default function RegisterPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const register = useAuthStore((s) => s.register);
  const [lastName, setLastName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState(null);
  const [loading, setLoading] = useState(false);
  const redirectTo = useMemo(() => location.state?.from || '/chats', [location.state]);

  function validateEmail(v) {
    const value = String(v || '').trim();
    if (!value) return 'Email обязателен';
    if (value.length > 320) return 'Email слишком длинный';
    if (!value.includes('@')) return 'Email должен содержать символ @';
    const [local, domain] = value.split('@');
    if (!local) return 'В email отсутствует часть до @';
    if (!domain) return 'В email отсутствует домен после @';
    if (!domain.includes('.')) return 'Домен email должен содержать точку';
    if (/\s/.test(value)) return 'Email не должен содержать пробелы';
    return null;
  }

  function validatePhone(v) {
    const value = String(v || '').trim();
    if (!value) return 'Номер телефона обязателен';
    const m = /^\+375(29|33|17|25|44)(\d{7})$/.exec(value);
    if (!m) return 'Телефон должен быть в формате +375XXXXXXXXX и с кодом 29/33/17/25/44';
    return null;
  }

  function validatePassword(v) {
    const value = String(v || '');
    const problems = [];
    if (value.length < 8) problems.push('минимум 8 символов');
    if (!/[a-z]/.test(value)) problems.push('строчную латинскую букву');
    if (!/[A-Z]/.test(value)) problems.push('заглавную латинскую букву');
    if (!/[0-9]/.test(value)) problems.push('цифру');
    if (!/[^A-Za-z0-9]/.test(value)) problems.push('хотя бы один символ (например . @ !)');
    return problems.length ? `Пароль должен содержать: ${problems.join(', ')}` : null;
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    setFieldErrors(null);
    setLoading(true);
    try {
      const anyEmpty = [lastName, firstName, middleName, phone, email, password, confirmPassword].some((x) => !String(x || '').trim());
      if (anyEmpty) {
        setError('Пожалуйста, заполните все поля.');
        return;
      }

      const fe = {};
      const emailErr = validateEmail(email);
      if (emailErr) fe.email = [emailErr];
      const phoneErr = validatePhone(phone);
      if (phoneErr) fe.phone = [phoneErr];
      const pwErr = validatePassword(password);
      if (pwErr) fe.password = [pwErr];
      if (password !== confirmPassword) fe.confirmPassword = ['Пароли не совпадают'];
      if (Object.keys(fe).length) {
        setFieldErrors(fe);
        setError('Ошибка валидации');
        return;
      }

      await register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        middleName: middleName.trim(),
        phone: phone.trim(),
        email,
        password
      });
      navigate(redirectTo);
    } catch (e2) {
      const data = e2?.response?.data;
      if (data?.fields && typeof data.fields === 'object') {
        setFieldErrors(data.fields);
        setError(data?.error ?? 'Ошибка валидации');
      } else {
        setError(data?.error ?? 'Ошибка регистрации');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md rounded-xl border border-primary-900/60 bg-black p-6">
      <h1 className="text-xl font-semibold">Регистрация</h1>

      <form className="mt-4 grid gap-3" onSubmit={onSubmit}>
        <label className="grid gap-1 text-sm">
          Фамилия
          <input
            className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            required
          />
        </label>
        <label className="grid gap-1 text-sm">
          Имя
          <input
            className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            required
          />
        </label>
        <label className="grid gap-1 text-sm">
          Отчество
          <input
            className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
            value={middleName}
            onChange={(e) => setMiddleName(e.target.value)}
            required
          />
        </label>
        <label className="grid gap-1 text-sm">
          Номер телефона
          <input
            className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+375333667815"
            required
          />
        </label>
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
            autoComplete="new-password"
            required
          />
        </label>
        <label className="grid gap-1 text-sm">
          Подтвердите пароль
          <input
            className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            type="password"
            autoComplete="new-password"
            required
          />
        </label>

        {error ? (
          <div className="rounded-md border border-red-700/60 bg-black p-3 text-sm text-red-300">
            <div className="font-medium">{error}</div>
            {fieldErrors ? (
              <ul className="mt-2 list-disc pl-5">
                {Object.entries(fieldErrors).flatMap(([field, msgs]) =>
                  (Array.isArray(msgs) ? msgs : []).map((m, idx) => (
                    <li key={`${field}-${idx}`}>
                      {m}
                    </li>
                  ))
                )}
              </ul>
            ) : null}
          </div>
        ) : null}

        <button
          className="rounded-md bg-primary-600 px-4 py-2 font-medium text-white hover:bg-primary-700 disabled:opacity-50"
          disabled={loading}
          type="submit"
        >
          {loading ? 'Создаём…' : 'Создать аккаунт'}
        </button>
      </form>

      <div className="mt-4 text-sm text-zinc-400">
        Уже есть аккаунт?{' '}
        <Link className="text-primary-300 hover:underline" to="/login">
          Вход
        </Link>
      </div>
    </div>
  );
}

