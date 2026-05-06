import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/auth.js';
import { api } from '../lib/api.js';
import { useToast } from '../components/Toast.jsx';

function Avatar({ src, name }) {
  const initials = String(name || 'U')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  if (src) return <img alt={name || 'avatar'} className="h-14 w-14 rounded-full border border-primary-900/60 object-cover" src={src} />;
  return (
    <div className="flex h-14 w-14 items-center justify-center rounded-full border border-primary-900/60 bg-black text-sm font-semibold text-primary-200">
      {initials || 'U'}
    </div>
  );
}

export default function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();

  const viewUserId = useMemo(() => {
    try {
      const params = new URLSearchParams(location.search || '');
      return params.get('userId') || null;
    } catch {
      return null;
    }
  }, [location.search]);

  const isViewingOther = Boolean(viewUserId && user && viewUserId !== user.user_id);
  const canViewOther = Boolean(isViewingOther && user?.role === 'instructor');

  const [viewUser, setViewUser] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewError, setViewError] = useState(null);

  const [error, setError] = useState(null);
  const [ok, setOk] = useState(false);
  const [savingField, setSavingField] = useState(null);

  const [lastName, setLastName] = useState(user?.last_name ?? '');
  const [firstName, setFirstName] = useState(user?.first_name ?? '');
  const [middleName, setMiddleName] = useState(user?.middle_name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [gpa, setGpa] = useState(user?.gpa ?? '');
  const [position, setPosition] = useState(user?.position ?? '');
  const [courses, setCourses] = useState(user?.courses ?? '');

  const ctAlreadySet = useMemo(() => {
    if (!user) return false;
    // Once any CT data exists, the form must never appear again.
    return Boolean(
      user.ct_subject_1 ||
        user.ct_subject_2 ||
        user.ct_subject_3 ||
        typeof user.ct_score_1 === 'number' ||
        typeof user.ct_score_2 === 'number' ||
        typeof user.ct_score_3 === 'number' ||
        (user.ct_total_score !== null && typeof user.ct_total_score !== 'undefined') ||
        (user.gpa !== null && typeof user.gpa !== 'undefined')
    );
  }, [user]);

  const ctSubjects = useMemo(
    () => [
      'Математика',
      'Физика',
      'Химия',
      'Биология',
      'Русский язык',
      'Белорусский язык',
      'Английский язык',
      'Немецкий язык',
      'Французский язык',
      'Испанский язык',
      'История Беларуси',
      'Всемирная история',
      'Обществоведение',
      'География'
    ],
    []
  );
  const [ctSubject1, setCtSubject1] = useState(user?.ct_subject_1 ?? '');
  const [ctSubject2, setCtSubject2] = useState(user?.ct_subject_2 ?? '');
  const [ctSubject3, setCtSubject3] = useState(user?.ct_subject_3 ?? '');
  const [ctScore1, setCtScore1] = useState(user?.ct_score_1 ?? '');
  const [ctScore2, setCtScore2] = useState(user?.ct_score_2 ?? '');
  const [ctScore3, setCtScore3] = useState(user?.ct_score_3 ?? '');
  const [ctAcknowledge, setCtAcknowledge] = useState(false);
  const [ctSaving, setCtSaving] = useState(false);
  const [ctError, setCtError] = useState(null);
  const ctFormFilled = useMemo(() => {
    const s1 = String(ctSubject1 || '').trim();
    const s2 = String(ctSubject2 || '').trim();
    const s3 = String(ctSubject3 || '').trim();
    const hasScores =
      String(ctScore1 ?? '').trim() !== '' &&
      String(ctScore2 ?? '').trim() !== '' &&
      String(ctScore3 ?? '').trim() !== '';
    const hasGpa = String(gpa ?? '').trim() !== '';
    return Boolean(s1 && s2 && s3 && hasScores && hasGpa);
  }, [ctSubject1, ctSubject2, ctSubject3, ctScore1, ctScore2, ctScore3, gpa]);

  const ctSelectedSetLower = useMemo(() => {
    const s1 = String(ctSubject1 || '').trim().toLowerCase();
    const s2 = String(ctSubject2 || '').trim().toLowerCase();
    const s3 = String(ctSubject3 || '').trim().toLowerCase();
    return new Set([s1, s2, s3].filter(Boolean));
  }, [ctSubject1, ctSubject2, ctSubject3]);

  function isCtSubjectDisabledForSelect(subject, selectIdx) {
    const s = String(subject || '').trim().toLowerCase();
    if (!s) return false;
    const current =
      selectIdx === 1 ? String(ctSubject1 || '').trim().toLowerCase() : selectIdx === 2 ? String(ctSubject2 || '').trim().toLowerCase() : String(ctSubject3 || '').trim().toLowerCase();
    if (s === current) return false;
    return ctSelectedSetLower.has(s);
  }

  const [pwCurrent, setPwCurrent] = useState('');
  const [pwNew, setPwNew] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwError, setPwError] = useState(null);
  const [pwOk, setPwOk] = useState(false);

  const [manageEmail, setManageEmail] = useState('');
  function formatScore(v) {
    if (v === null || typeof v === 'undefined' || v === '') return '—';
    const n = Number(v);
    if (Number.isNaN(n)) return '—';
    return String(n);
  }
  const [foundUsers, setFoundUsers] = useState([]);
  const [manageError, setManageError] = useState(null);
  const [manageOk, setManageOk] = useState(false);
  const [manageLoading, setManageLoading] = useState(false);
  const [selectedRoleByUserId, setSelectedRoleByUserId] = useState({});

  if (!user) return null;

  useEffect(() => {
    if (!canViewOther) return;
    async function loadViewed() {
      setViewLoading(true);
      setViewError(null);
      try {
        const { data } = await api.get(`/users/${encodeURIComponent(viewUserId)}`);
        setViewUser(data.user);
      } catch (e) {
        setViewError(e?.response?.data?.error ?? 'Ошибка валидации');
      } finally {
        setViewLoading(false);
      }
    }
    loadViewed();
  }, [canViewOther, viewUserId]);

  // Notes moved to separate instructor-only applicant profile page.

  async function uploadAvatar(file) {
    if (!file) return;
    setError(null);
    setOk(false);
    try {
      const form = new FormData();
      form.append('avatar', file);
      // Let Axios set multipart boundary correctly.
      await api.post('/users/me/avatar', form);
      await bootstrap();
      setOk(true);
    } catch (e) {
      setError(e?.response?.data?.error ?? 'Ошибка валидации');
    }
  }

  function validatePhone(v) {
    const value = String(v || '').trim();
    if (!/^\+375(29|33|17|25|44)\d{7}$/.test(value)) return 'Телефон должен быть в формате +375XXXXXXXXX и с кодом 29/33/17/25/44';
    return null;
  }

  async function saveOne(field, value) {
    setError(null);
    setOk(false);
    setSavingField(field);
    try {
      if (field === 'phone') {
        const err = validatePhone(value);
        if (err) {
          setError(err);
          return;
        }
      }
      await api.patch('/users/me', { [field]: String(value || '').trim() });
      await bootstrap();
      setOk(true);
    } catch (e) {
      setError(e?.response?.data?.error ?? 'Ошибка валидации');
    } finally {
      setSavingField(null);
    }
  }

  async function saveProfileAll() {
    setError(null);
    setOk(false);
    setSavingField('profileAll');
    try {
      const err = validatePhone(phone);
      if (err) {
        setError(err);
        return;
      }
      await api.patch('/users/me/profile', {
        firstName: String(firstName || '').trim(),
        lastName: String(lastName || '').trim(),
        middleName: String(middleName || '').trim(),
        phone: String(phone || '').trim()
      });
      await bootstrap();
      setOk(true);
    } catch (e) {
      setError(e?.response?.data?.error ?? 'Ошибка валидации');
    } finally {
      setSavingField(null);
    }
  }

  async function saveCt() {
    setCtError(null);
    if (user?.role !== 'applicant') return;
    if (ctAlreadySet) {
      setCtError('Результаты ЦТ уже сохранены и не могут быть изменены.');
      return;
    }
    const s1 = String(ctSubject1 || '').trim();
    const s2 = String(ctSubject2 || '').trim();
    const s3 = String(ctSubject3 || '').trim();
    const n1 = Number(ctScore1);
    const n2 = Number(ctScore2);
    const n3 = Number(ctScore3);
    const g = Number(gpa);
    if (!ctAcknowledge) {
      setCtError('Подтвердите, что результаты ЦТ нельзя будет изменить.');
      return;
    }
    if (!ctFormFilled) {
      setCtError('Заполните все поля ЦТ и GPA.');
      return;
    }
    if (!s1 || !s2 || !s3) {
      setCtError('Выберите 3 предмета ЦТ.');
      return;
    }
    const uniq = new Set([s1.toLowerCase(), s2.toLowerCase(), s3.toLowerCase()]);
    if (uniq.size !== 3) {
      setCtError('Предметы должны быть разными.');
      return;
    }
    const scores = [n1, n2, n3];
    if (scores.some((x) => Number.isNaN(x) || x < 0 || x > 100)) {
      setCtError('Баллы ЦТ должны быть целыми числами от 0 до 100.');
      return;
    }
    if (Number.isNaN(g) || g < 0 || g > 100) {
      setCtError('GPA должен быть числом от 0 до 100.');
      return;
    }
    setCtSaving(true);
    try {
      await api.post('/users/me/ct', { subject1: s1, subject2: s2, subject3: s3, score1: n1, score2: n2, score3: n3, gpa: g });
      await bootstrap();
      // Keep values on page forever (read-only will show from `user` after bootstrap)
      setCtAcknowledge(false);
      toast.push({ type: 'success', message: 'Результаты ЦТ сохранены' });
    } catch (e) {
      setCtError(e?.response?.data?.error ?? 'Ошибка сохранения ЦТ');
    } finally {
      setCtSaving(false);
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    setPwError(null);
    setPwOk(false);
    setPwSaving(true);
    try {
      await api.post('/users/me/change-password', { currentPassword: pwCurrent, newPassword: pwNew });
      setPwCurrent('');
      setPwNew('');
      setPwOk(true);
    } catch (e2) {
      const data = e2?.response?.data;
      const fields = data?.fields;
      const msgs = [];
      if (fields && typeof fields === 'object') {
        for (const [k, v] of Object.entries(fields)) {
          if (k === 'body.newPassword' || k.endsWith('.newPassword') || k === 'newPassword') {
            for (const m of Array.isArray(v) ? v : []) msgs.push(m);
          }
        }
      }
      setPwError(msgs.length ? msgs.join('\n') : (data?.error ?? 'Ошибка смены пароля'));
    } finally {
      setPwSaving(false);
    }
  }

  async function searchUser(e) {
    e.preventDefault();
    setManageError(null);
    setManageOk(false);
    setFoundUsers([]);
    const query = manageEmail.trim();
    if (!query) return;
    setManageLoading(true);
    try {
      const isEmail = query.includes('@');
      const qs = isEmail ? `email=${encodeURIComponent(query)}` : `name=${encodeURIComponent(query)}`;
      const { data } = await api.get(`/users?${qs}`);
      const users = data.users || [];
      setFoundUsers(users);
      setSelectedRoleByUserId((prev) => {
        const next = { ...prev };
        for (const u of users) next[u.user_id] = u.role;
        return next;
      });
    } catch (e2) {
      setManageError(e2?.response?.data?.error ?? 'Ошибка поиска пользователя');
    } finally {
      setManageLoading(false);
    }
  }

  async function changeRole(targetUserId) {
    setManageError(null);
    setManageOk(false);
    setManageLoading(true);
    try {
      const role = selectedRoleByUserId[targetUserId] || 'applicant';
      await api.patch(`/users/${targetUserId}/role`, { role });
      setManageOk(true);
      const query = manageEmail.trim();
      const isEmail = query.includes('@');
      const qs = isEmail ? `email=${encodeURIComponent(query)}` : `name=${encodeURIComponent(query)}`;
      const { data } = await api.get(`/users?${qs}`);
      const users = data.users || [];
      setFoundUsers(users);
      setSelectedRoleByUserId((prev) => {
        const next = { ...prev };
        for (const u of users) next[u.user_id] = u.role;
        return next;
      });
    } catch (e2) {
      setManageError(e2?.response?.data?.error ?? 'Ошибка смены роли');
    } finally {
      setManageLoading(false);
    }
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {isViewingOther ? (
        <div className="rounded-xl border border-primary-900/60 bg-black p-6 md:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold">Профиль абитуриента</h1>
              <div className="mt-1 text-sm text-zinc-300">Заметки видны всем инструкторам и не видны абитуриенту.</div>
            </div>
            <button
              className="rounded-md border border-primary-900/60 bg-black px-4 py-2 text-sm text-primary-200 hover:bg-primary-950/20"
              type="button"
              onClick={() => navigate('/chats')}
            >
              Назад в чаты
            </button>
          </div>

          {!canViewOther ? <div className="mt-4 text-sm text-red-300">Нет доступа.</div> : null}
          {viewError ? <div className="mt-4 rounded-md border border-red-700/60 bg-black p-3 text-sm text-red-300">{viewError}</div> : null}
          {viewLoading ? <div className="mt-4 text-sm text-zinc-300">Загружаем…</div> : null}

          {canViewOther && viewUser ? (
            <div className="mt-4 flex items-center gap-4">
              <Avatar src={viewUser.avatar_url} name={viewUser.name} />
              <div className="min-w-0">
                <div className="text-lg font-semibold">{viewUser.name}</div>
                <div className="mt-1 text-sm">{viewUser.email}</div>
                <div className="mt-1 text-xs text-zinc-400">user_id: {viewUser.user_id}</div>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="rounded-xl border border-primary-900/60 bg-black p-6">
        <h1 className="text-xl font-semibold">Профиль</h1>

        <div className="mt-4 flex items-center gap-4">
          <Avatar src={user.avatar_url} name={user.name} />
          <div className="grid gap-2">
            <div className="text-sm font-medium">{user.name}</div>
            <label className="cursor-pointer text-xs text-primary-300 hover:underline">
              Загрузить аватар
              <input
                className="hidden"
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) uploadAvatar(f);
                }}
              />
            </label>
          </div>
        </div>

        <dl className="mt-4 grid gap-2 text-sm">
          <div>
            <dt className="text-zinc-400">Email</dt>
            <dd className="font-medium">{user.email}</dd>
          </div>
          <div>
            <dt className="text-zinc-400">Роль</dt>
            <dd className="font-medium">{user.role === 'applicant' ? 'Абитуриент' : 'Инструктор'}</dd>
          </div>
        </dl>
      </div>

      <div className="rounded-xl border border-primary-900/60 bg-black p-6">
        <h2 className="text-lg font-semibold">Данные профиля</h2>
        <p className="mt-1 text-sm text-zinc-300">Изменение данных профиля выполняется одной кнопкой.</p>

        <div className="mt-4 grid gap-3">
          <div className="grid gap-2">
            <label className="grid gap-1 text-sm">
              Фамилия
              <input
                className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                required
              />
            </label>
          </div>

          <div className="grid gap-2">
            <label className="grid gap-1 text-sm">
              Имя
              <input
                className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                required
              />
            </label>
          </div>

          <div className="grid gap-2">
            <label className="grid gap-1 text-sm">
              Отчество
              <input
                className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
                value={middleName}
                onChange={(e) => setMiddleName(e.target.value)}
                required
              />
            </label>
          </div>

          <div className="grid gap-2">
            <label className="grid gap-1 text-sm">
              Телефон
              <input
                className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+375333667815"
                required
              />
            </label>
          </div>

          <button
            className="mt-2 rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
            type="button"
            disabled={
              savingField !== null ||
              !lastName.trim() ||
              !firstName.trim() ||
              !middleName.trim() ||
              !phone.trim()
            }
            onClick={saveProfileAll}
          >
            {savingField === 'profileAll' ? 'Сохраняем…' : 'Сохранить данные профиля'}
          </button>
        </div>

        {error ? <div className="mt-4 rounded-md border border-red-700/60 bg-black p-3 text-sm text-red-300">{error}</div> : null}
        {ok ? <div className="mt-4 rounded-md border border-green-700/60 bg-black p-3 text-sm text-green-300">Сохранено</div> : null}
      </div>

      {user.role === 'instructor' ? (
        <div className="rounded-xl border border-primary-900/60 bg-black p-6 md:col-span-2">
          <h2 className="text-lg font-semibold">Информация инструктора</h2>
          <p className="mt-1 text-sm text-zinc-300">Эти данные видны абитуриентам в каталоге инструкторов.</p>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <label className="grid gap-1 text-sm">
              Должность
              <input
                className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
                value={position ?? ''}
                onChange={(e) => setPosition(e.target.value)}
                placeholder="Например: старший преподаватель"
              />
            </label>

            <div className="flex items-end">
              <button
                className="w-full rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
                type="button"
                disabled={savingField !== null}
                onClick={() => saveOne('position', position)}
              >
                {savingField === 'position' ? 'Сохраняем…' : 'Сохранить должность'}
              </button>
            </div>

            <label className="grid gap-1 text-sm md:col-span-2">
              Предметы / курсы
              <textarea
                className="min-h-28 rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
                value={courses ?? ''}
                onChange={(e) => setCourses(e.target.value)}
                placeholder="Например: Математика\nФизика\nПодготовка к ЦТ"
              />
            </label>

            <div className="md:col-span-2">
              <button
                className="rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
                type="button"
                disabled={savingField !== null}
                onClick={() => saveOne('courses', courses)}
              >
                {savingField === 'courses' ? 'Сохраняем…' : 'Сохранить предметы'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {user.role === 'applicant' ? (
        <div className="rounded-xl border border-primary-900/60 bg-black p-6 md:col-span-2">
          <h2 className="text-lg font-semibold">ЦТ (3 предмета)</h2>
          <p className="mt-1 text-sm text-zinc-300">
            Важно: после сохранения изменить предметы и баллы будет нельзя. Перед вводом внимательно проверьте данные.
          </p>

          {ctAlreadySet ? (
            <div className="mt-4 rounded-xl border border-primary-900/60 bg-black p-4">
              <div className="grid gap-2 text-sm">
                <div>
                  <span className="text-zinc-400">1.</span> <span className="font-medium">{user.ct_subject_1 || '—'}</span>{' '}
                  <span className="text-zinc-400">—</span> <span className="font-medium">{user.ct_score_1 ?? '—'}</span>
                </div>
                <div>
                  <span className="text-zinc-400">2.</span> <span className="font-medium">{user.ct_subject_2 || '—'}</span>{' '}
                  <span className="text-zinc-400">—</span> <span className="font-medium">{user.ct_score_2 ?? '—'}</span>
                </div>
                <div>
                  <span className="text-zinc-400">3.</span> <span className="font-medium">{user.ct_subject_3 || '—'}</span>{' '}
                  <span className="text-zinc-400">—</span> <span className="font-medium">{user.ct_score_3 ?? '—'}</span>
                </div>
                <div>
                  <span className="text-zinc-400">GPA:</span> <span className="font-medium">{user.gpa ?? '—'}</span>
                </div>
              </div>
              <div className="mt-3 text-sm text-zinc-300">
                Итог (ЦТ+GPA): <span className="font-semibold text-zinc-100">{formatScore(user.ct_total_score)}</span>
              </div>
              <div className="mt-2 text-xs text-zinc-400">Данные сохранены и не могут быть изменены.</div>
            </div>
          ) : (
            <>
              <div className="mt-4 grid gap-3 md:grid-cols-3">
            <label className="grid gap-1 text-sm">
              Предмет 1
              <select
                className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100"
                value={ctSubject1}
                onChange={(e) => setCtSubject1(e.target.value)}
                disabled={ctAlreadySet}
                required
              >
                <option value="">— выбрать —</option>
                {ctSubjects.map((s) => (
                  <option key={s} value={s} disabled={isCtSubjectDisabledForSelect(s, 1)}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              Предмет 2
              <select
                className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100"
                value={ctSubject2}
                onChange={(e) => setCtSubject2(e.target.value)}
                disabled={ctAlreadySet}
                required
              >
                <option value="">— выбрать —</option>
                {ctSubjects.map((s) => (
                  <option key={s} value={s} disabled={isCtSubjectDisabledForSelect(s, 2)}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              Предмет 3
              <select
                className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100"
                value={ctSubject3}
                onChange={(e) => setCtSubject3(e.target.value)}
                disabled={ctAlreadySet}
                required
              >
                <option value="">— выбрать —</option>
                {ctSubjects.map((s) => (
                  <option key={s} value={s} disabled={isCtSubjectDisabledForSelect(s, 3)}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <label className="grid gap-1 text-sm">
              Баллы 1
              <input
                className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
                value={ctScore1}
                onChange={(e) => setCtScore1(e.target.value)}
                disabled={ctAlreadySet}
                inputMode="numeric"
                placeholder="0–100"
                required
              />
            </label>
            <label className="grid gap-1 text-sm">
              Баллы 2
              <input
                className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
                value={ctScore2}
                onChange={(e) => setCtScore2(e.target.value)}
                disabled={ctAlreadySet}
                inputMode="numeric"
                placeholder="0–100"
                required
              />
            </label>
            <label className="grid gap-1 text-sm">
              Баллы 3
              <input
                className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
                value={ctScore3}
                onChange={(e) => setCtScore3(e.target.value)}
                disabled={ctAlreadySet}
                inputMode="numeric"
                placeholder="0–100"
                required
              />
            </label>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-3">
            <label className="grid gap-1 text-sm md:col-span-1">
              GPA (0–100)
              <input
                className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
                value={gpa}
                onChange={(e) => setGpa(e.target.value)}
                disabled={ctAlreadySet}
                placeholder="например 87.5"
                inputMode="decimal"
                required
              />
            </label>
            <div className="md:col-span-2 text-xs text-zinc-400 md:self-end">
              GPA сохраняется вместе с ЦТ и затем блокируется для изменения.
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm text-zinc-200">
              <input
                type="checkbox"
                className="h-4 w-4"
                checked={ctAcknowledge}
                onChange={(e) => setCtAcknowledge(e.target.checked)}
                disabled={ctAlreadySet}
              />
              Я понимаю, что изменить результаты ЦТ будет нельзя
            </label>

            <div className="text-sm text-zinc-300">
              Итог (ЦТ+GPA):{' '}
              <span className="font-semibold text-zinc-100">
                {formatScore(user.ct_total_score)}
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              className="rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
              type="button"
              disabled={ctSaving || ctAlreadySet || !ctFormFilled || !ctAcknowledge}
              onClick={saveCt}
            >
              {ctSaving ? 'Сохраняем…' : ctAlreadySet ? 'Уже сохранено' : 'Сохранить ЦТ'}
            </button>
          </div>

          {ctError ? <div className="mt-4 rounded-md border border-red-700/60 bg-black p-3 text-sm text-red-300">{ctError}</div> : null}
            </>
          )}
        </div>
      ) : null}

      <div className="rounded-xl border border-primary-900/60 bg-black p-6 md:col-span-2">
        <h2 className="text-lg font-semibold">Смена пароля</h2>
        <form className="mt-4 grid gap-3 md:max-w-md" onSubmit={changePassword} autoComplete="off">
          {/* Mitigate Chrome/Google Password Manager suggestions for this form. */}
          <input
            tabIndex={-1}
            aria-hidden="true"
            className="hidden"
            autoComplete="username"
            name="username"
            type="text"
          />
          <input
            tabIndex={-1}
            aria-hidden="true"
            className="hidden"
            autoComplete="current-password"
            name="password"
            type="password"
          />
          <label className="grid gap-1 text-sm">
            Текущий пароль
            <input
              className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100"
              value={pwCurrent}
              onChange={(e) => setPwCurrent(e.target.value)}
              type="text"
              style={{ WebkitTextSecurity: 'disc' }}
              name="pwCurrent"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              readOnly
              onFocus={(e) => e.currentTarget.removeAttribute('readonly')}
            />
          </label>
          <label className="grid gap-1 text-sm">
            Новый пароль
            <input
              className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100"
              value={pwNew}
              onChange={(e) => setPwNew(e.target.value)}
              type="text"
              style={{ WebkitTextSecurity: 'disc' }}
              name="pwNew"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              readOnly
              onFocus={(e) => e.currentTarget.removeAttribute('readonly')}
            />
          </label>

          {pwError ? <div className="rounded-md border border-red-700/60 bg-black p-3 text-sm text-red-300">{pwError}</div> : null}
          {pwOk ? <div className="rounded-md border border-green-700/60 bg-black p-3 text-sm text-green-300">Пароль изменён</div> : null}

          <button className="rounded-md bg-primary-600 px-4 py-2 font-medium text-white hover:bg-primary-700 disabled:opacity-50" disabled={pwSaving} type="submit">
            {pwSaving ? 'Сохраняем…' : 'Изменить пароль'}
          </button>
        </form>
      </div>

      {user.role === 'instructor' ? (
        <div className="rounded-xl border border-primary-900/60 bg-black p-6 md:col-span-2">
          <h2 className="text-lg font-semibold">Управление ролями</h2>
          <p className="mt-1 text-sm text-zinc-200">Введите email или имя пользователя, найдите его и назначьте роль.</p>

          <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={searchUser}>
            <label className="grid gap-1 text-sm">
              Email или имя
              <input
                className="w-72 rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
                value={manageEmail}
                onChange={(e) => setManageEmail(e.target.value)}
                placeholder="user@example.com или Иван"
              />
            </label>
            <button className="rounded-md border border-primary-900/60 bg-black px-4 py-2 text-sm text-primary-200 hover:bg-primary-950/20 disabled:opacity-50" type="submit" disabled={manageLoading}>
              {manageLoading ? 'Ищем…' : 'Найти'}
            </button>
          </form>

          {manageError ? <div className="mt-4 rounded-md border border-red-700/60 bg-black p-3 text-sm text-red-300">{manageError}</div> : null}
          {manageOk ? <div className="mt-4 rounded-md border border-primary-700/60 bg-black p-3 text-sm text-primary-200">Роль обновлена</div> : null}

          {foundUsers.length ? (
            <div className="mt-4 grid gap-2">
              {foundUsers.map((u) => (
                <div key={u.user_id} className="rounded-lg border border-primary-900/60 bg-black p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium">{u.name}</div>
                      <div className="text-xs text-zinc-300">
                        {u.email} • текущая роль: {u.role}
                      </div>
                      <div className="mt-1 text-xs text-zinc-400">user_id: {u.user_id}</div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-sm text-zinc-100"
                        value={selectedRoleByUserId[u.user_id] || u.role}
                        onChange={(e) =>
                          setSelectedRoleByUserId((prev) => ({
                            ...prev,
                            [u.user_id]: e.target.value
                          }))
                        }
                      >
                        <option value="applicant">Абитуриент</option>
                        <option value="instructor">Инструктор</option>
                      </select>
                      <button
                        className="rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
                        type="button"
                        disabled={manageLoading}
                        onClick={() => changeRole(u.user_id)}
                      >
                        Назначить
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            manageEmail.trim() && !manageLoading ? <div className="mt-4 text-sm text-zinc-300">Пользователь не найден.</div> : null
          )}
        </div>
      ) : null}

      {/* Instructor notes live on /applicants/:userId */}
    </div>
  );
}

