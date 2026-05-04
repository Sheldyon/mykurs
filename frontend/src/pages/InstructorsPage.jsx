import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuthStore } from '../store/auth.js';

function Avatar({ src, name }) {
  const initials = useMemo(() => {
    const parts = String(name || '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    const a = parts[0]?.[0] || 'U';
    const b = parts[1]?.[0] || '';
    return `${a}${b}`.toUpperCase();
  }, [name]);

  if (src)
    return (
      <img
        alt={name || 'avatar'}
        className="h-12 w-12 shrink-0 rounded-full border border-primary-900/60 object-cover"
        src={src}
      />
    );
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-primary-900/60 bg-black text-sm font-semibold text-primary-200">
      {initials}
    </div>
  );
}

export default function InstructorsPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const selectedFromUrl = useMemo(() => {
    try {
      const params = new URLSearchParams(window.location.search || '');
      return params.get('selected') || null;
    } catch {
      return null;
    }
  }, []);

  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [instructors, setInstructors] = useState([]);
  const [selected, setSelected] = useState(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : '';
      const { data } = await api.get(`/users/instructors${qs}`);
      setInstructors(data.instructors || []);
      setSelected((prev) => {
        const nextList = data.instructors || [];
        if (selectedFromUrl) return nextList.find((x) => x.user_id === selectedFromUrl) || null;
        if (!prev) return null;
        return nextList.find((x) => x.user_id === prev.user_id) || null;
      });
    } catch (e) {
      setError(e?.response?.data?.error ?? 'Ошибка валидации');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function contact(instructorId) {
    setError(null);
    try {
      const { data } = await api.post('/chats', { assistantId: instructorId });
      navigate(`/chats?chatId=${encodeURIComponent(data.chat.chat_id)}`);
    } catch (e) {
      setError(e?.response?.data?.error ?? 'Ошибка валидации');
    }
  }

  if (!user) return null;
  if (user.role !== 'applicant') return <div className="text-sm text-zinc-400">Каталог инструкторов доступен абитуриентам.</div>;

  return (
    <div className="grid gap-4 md:grid-cols-[360px_1fr]">
      <div className="rounded-xl border border-primary-900/60 bg-black p-4">
        <h1 className="text-lg font-semibold">Приёмная кампания</h1>
        <p className="mt-1 text-sm text-zinc-400">Выберите инструктора, посмотрите профиль и нажмите “Связаться”, чтобы начать чат.</p>

        <div className="mt-3 flex gap-2">
          <input
            className="w-full rounded-md border border-primary-900/60 bg-black px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500"
            placeholder="Поиск по имени или email…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <button
            className="shrink-0 whitespace-nowrap rounded-md bg-primary-600 px-4 py-2 text-sm text-white hover:bg-primary-700 disabled:opacity-50"
            type="button"
            onClick={load}
            disabled={loading}
          >
            {loading ? '…' : 'Найти'}
          </button>
        </div>

        {error ? <div className="mt-3 rounded-md border border-red-700/60 bg-black p-3 text-sm text-red-300">{error}</div> : null}

        <div className="mt-3 grid gap-2">
          {instructors.map((i) => (
            <button
              key={i.user_id}
              type="button"
              className={`min-w-0 flex items-center gap-3 rounded-lg border border-primary-900/60 bg-black px-3 py-2 text-left hover:bg-primary-950/20 ${selected?.user_id === i.user_id ? 'border-primary-600/70 bg-primary-950/20' : ''}`}
              onClick={() => setSelected(i)}
            >
              <Avatar src={i.avatar_url} name={i.name} />
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{i.name}</div>
                <div className="truncate text-xs text-zinc-400">{i.position || i.email}</div>
              </div>
            </button>
          ))}
          {!instructors.length && !loading ? <div className="text-sm text-zinc-300">Инструкторы не найдены.</div> : null}
        </div>
      </div>

      <div className="rounded-xl border border-primary-900/60 bg-black p-6">
        {selected ? (
          <div className="grid gap-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex items-center gap-4">
                <Avatar src={selected.avatar_url} name={selected.name} />
                <div className="min-w-0">
                  <div className="truncate text-xl font-semibold">{selected.name}</div>
                  <div className="mt-1 truncate text-sm text-zinc-400">{selected.position || 'Инструктор'}</div>
                  <div className="mt-1 truncate text-xs text-zinc-400">{selected.email}</div>
                </div>
              </div>
              <button
                className="shrink-0 whitespace-nowrap rounded-md bg-primary-600 px-5 py-2 text-sm font-medium text-white hover:bg-primary-700"
                type="button"
                onClick={() => contact(selected.user_id)}
              >
                Связаться
              </button>
            </div>

            {selected.courses ? (
              <div className="rounded-lg border border-primary-900/60 bg-black p-4">
                <div className="text-sm font-semibold">Курсы</div>
                <div className="mt-2 whitespace-pre-wrap text-sm">{selected.courses}</div>
              </div>
            ) : null}

            <div className="text-sm text-zinc-400">Подсказка: после нажатия “Связаться” вы перейдёте в “Чаты”, где можно продолжить диалог и отправлять файлы/голосовые.</div>
          </div>
        ) : (
          <div className="text-sm text-zinc-400">Выберите инструктора слева.</div>
        )}
      </div>
    </div>
  );
}

