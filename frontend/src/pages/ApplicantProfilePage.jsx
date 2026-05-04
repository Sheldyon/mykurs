import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuthStore } from '../store/auth.js';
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

export default function ApplicantProfilePage() {
  const me = useAuthStore((s) => s.user);
  const { userId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [notes, setNotes] = useState([]);
  const [noteText, setNoteText] = useState('');
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState(null);
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [notesSaving, setNotesSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const [blockReason, setBlockReason] = useState('');
  const [blockSaving, setBlockSaving] = useState(false);
  const [blockError, setBlockError] = useState(null);

  const isBlocked = useMemo(() => Boolean(user?.blocked_at), [user]);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const { data } = await api.get(`/users/${encodeURIComponent(userId)}`);
        setUser(data.user);
      } catch (e) {
        setError(e?.response?.data?.error ?? 'Ошибка загрузки профиля');
      } finally {
        setLoading(false);
      }
    }
    if (userId) load();
  }, [userId]);

  async function loadNotes() {
    setNotesLoading(true);
    setNotesError(null);
    try {
      const { data } = await api.get(`/users/${encodeURIComponent(userId)}/notes`);
      setNotes(data.notes || []);
    } catch (e) {
      setNotesError(e?.response?.data?.error ?? 'Ошибка загрузки заметок');
    } finally {
      setNotesLoading(false);
    }
  }

  useEffect(() => {
    if (userId) loadNotes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  async function addNote(e) {
    e.preventDefault();
    if (!noteText.trim()) return;
    setNotesError(null);
    try {
      await api.post(`/users/${encodeURIComponent(userId)}/notes`, { noteText: noteText.trim() });
      setNoteText('');
      await loadNotes();
    } catch (e2) {
      setNotesError(e2?.response?.data?.error ?? 'Ошибка сохранения заметки');
    }
  }

  async function startEdit(n) {
    setEditingNoteId(n.note_id);
    setEditingText(n.note_text || '');
  }

  async function saveEdit(e) {
    e.preventDefault();
    if (!editingNoteId) return;
    const t = editingText.trim();
    if (!t) return;
    setNotesSaving(true);
    setNotesError(null);
    try {
      await api.patch(`/notes/${encodeURIComponent(editingNoteId)}`, { noteText: t });
      setEditingNoteId(null);
      setEditingText('');
      await loadNotes();
    } catch (e2) {
      setNotesError(e2?.response?.data?.error ?? 'Ошибка сохранения');
    } finally {
      setNotesSaving(false);
    }
  }

  async function deleteNote(noteId) {
    if (!noteId) return;
    setNotesSaving(true);
    setNotesError(null);
    try {
      await api.delete(`/notes/${encodeURIComponent(noteId)}`);
      if (editingNoteId === noteId) {
        setEditingNoteId(null);
        setEditingText('');
      }
      setConfirmDeleteId(null);
      toast.push({ type: 'success', message: 'Заметка удалена' });
      await loadNotes();
    } catch (e) {
      setNotesError(e?.response?.data?.error ?? 'Ошибка удаления');
    } finally {
      setNotesSaving(false);
    }
  }

  async function block() {
    const reason = blockReason.trim();
    if (!reason) return;
    setBlockSaving(true);
    setBlockError(null);
    try {
      const { data } = await api.post(`/users/${encodeURIComponent(userId)}/block`, { reason });
      setUser((prev) => ({ ...(prev || {}), ...(data.user || {}) }));
    } catch (e) {
      setBlockError(e?.response?.data?.error ?? 'Ошибка блокировки');
    } finally {
      setBlockSaving(false);
    }
  }

  async function unblock() {
    setBlockSaving(true);
    setBlockError(null);
    try {
      const { data } = await api.post(`/users/${encodeURIComponent(userId)}/unblock`);
      setUser((prev) => ({ ...(prev || {}), ...(data.user || {}) }));
      setBlockReason('');
    } catch (e) {
      setBlockError(e?.response?.data?.error ?? 'Ошибка разблокировки');
    } finally {
      setBlockSaving(false);
    }
  }

  if (!me) return null;
  if (me.role !== 'instructor') return null;

  return (
    <div className="grid gap-6">
      <div className="rounded-xl border border-primary-900/60 bg-black p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold">Профиль абитуриента</h1>
            <div className="mt-1 text-sm text-zinc-300">Заметки видны всем инструкторам.</div>
          </div>
          <button
            className="rounded-md border border-primary-900/60 bg-black px-4 py-2 text-sm text-primary-200 hover:bg-primary-950/20"
            type="button"
            onClick={() => navigate('/chats')}
          >
            Назад в чаты
          </button>
        </div>

        {error ? <div className="mt-4 rounded-md border border-red-700/60 bg-black p-3 text-sm text-red-300">{error}</div> : null}
        {loading ? <div className="mt-4 text-sm text-zinc-300">Загружаем…</div> : null}

        {user ? (
          <div className="mt-4 grid gap-4 md:grid-cols-[auto_1fr] md:items-start">
            <Avatar src={user.avatar_url} name={user.name} />
            <div className="min-w-0">
              <div className="text-lg font-semibold">{user.name}</div>
              <div className="mt-1 text-sm">{user.email}</div>

              <dl className="mt-4 grid gap-2 text-sm">
                <div>
                  <dt className="text-zinc-400">Фамилия</dt>
                  <dd className="font-medium">{user.last_name || '—'}</dd>
                </div>
                <div>
                  <dt className="text-zinc-400">Имя</dt>
                  <dd className="font-medium">{user.first_name || '—'}</dd>
                </div>
                <div>
                  <dt className="text-zinc-400">Отчество</dt>
                  <dd className="font-medium">{user.middle_name || '—'}</dd>
                </div>
                <div>
                  <dt className="text-zinc-400">Телефон</dt>
                  <dd className="font-medium">{user.phone || '—'}</dd>
                </div>
              </dl>

              <div className="mt-6 rounded-xl border border-primary-900/60 bg-black p-4">
                <div className="text-sm font-semibold text-primary-200">ЦТ (3 предмета)</div>
                <div className="mt-2 grid gap-2 text-sm">
                  <div>
                    <span className="text-zinc-400">1.</span>{' '}
                    <span className="font-medium">{user.ct_subject_1 || '—'}</span>{' '}
                    <span className="text-zinc-400">—</span>{' '}
                    <span className="font-medium">{typeof user.ct_score_1 === 'number' ? user.ct_score_1 : '—'}</span>
                  </div>
                  <div>
                    <span className="text-zinc-400">2.</span>{' '}
                    <span className="font-medium">{user.ct_subject_2 || '—'}</span>{' '}
                    <span className="text-zinc-400">—</span>{' '}
                    <span className="font-medium">{typeof user.ct_score_2 === 'number' ? user.ct_score_2 : '—'}</span>
                  </div>
                  <div>
                    <span className="text-zinc-400">3.</span>{' '}
                    <span className="font-medium">{user.ct_subject_3 || '—'}</span>{' '}
                    <span className="text-zinc-400">—</span>{' '}
                    <span className="font-medium">{typeof user.ct_score_3 === 'number' ? user.ct_score_3 : '—'}</span>
                  </div>
                  <div>
                    <span className="text-zinc-400">GPA:</span>{' '}
                    <span className="font-medium">{user.gpa ?? '—'}</span>
                  </div>
                </div>
                <div className="mt-3 text-sm text-zinc-300">
                  Итог (ЦТ+GPA):{' '}
                  <span className="font-semibold text-zinc-100">
                    {user.ct_total_score ?? '—'}
                  </span>
                </div>
              </div>

              <div className="mt-4 text-xs">
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 ${
                    isBlocked ? 'border-red-700/60 text-red-300' : 'border-primary-900/60 text-zinc-300'
                  }`}
                >
                  {isBlocked ? 'Заблокирован' : 'Не заблокирован'}
                </span>
              </div>
              {isBlocked ? (
                <div className="mt-2 text-sm">
                  Причина: <span className="font-medium">{user.blocked_reason || '—'}</span>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>

      <div className="rounded-xl border border-primary-900/60 bg-black p-6">
        <h2 className="text-lg font-semibold">Блокировка</h2>
        <p className="mt-1 text-sm text-zinc-300">Заблокированный абитуриент не сможет отправлять сообщения (текст/голос/файлы) никому.</p>

        {blockError ? <div className="mt-4 rounded-md border border-red-700/60 bg-black p-3 text-sm text-red-300">{blockError}</div> : null}

        {!isBlocked ? (
          <div className="mt-4 grid gap-3 md:max-w-xl">
            <label className="grid gap-1 text-sm">
              Причина блокировки
              <input
                className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="Например: спам"
              />
            </label>
            <button
              className="rounded-md bg-primary-600 px-4 py-2 font-medium text-white hover:bg-primary-700 disabled:opacity-50"
              type="button"
              disabled={blockSaving || !blockReason.trim()}
              onClick={block}
            >
              {blockSaving ? 'Блокируем…' : 'Заблокировать'}
            </button>
          </div>
        ) : (
          <button
            className="mt-4 rounded-md border border-primary-900/60 bg-black px-4 py-2 text-sm text-primary-200 hover:bg-primary-950/20 disabled:opacity-50"
            type="button"
            disabled={blockSaving}
            onClick={unblock}
          >
            {blockSaving ? 'Разблокируем…' : 'Разблокировать'}
          </button>
        )}
      </div>

      <div className="rounded-xl border border-primary-900/60 bg-black p-6">
        <h2 className="text-lg font-semibold">Заметки</h2>
        <p className="mt-1 text-sm text-zinc-300">Видны всем инструкторам и только инструкторам.</p>

        <form className="mt-4 grid gap-3" onSubmit={addNote}>
          <textarea
            className="min-h-28 rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
            placeholder="Оставьте заметку…"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
          />
          <button className="rounded-md bg-primary-600 px-4 py-2 font-medium text-white hover:bg-primary-700 disabled:opacity-50" disabled={!noteText.trim()} type="submit">
            Добавить заметку
          </button>
        </form>

        {notesError ? <div className="mt-4 rounded-md border border-red-700/60 bg-black p-3 text-sm text-red-300">{notesError}</div> : null}
        {notesLoading ? <div className="mt-4 text-sm text-zinc-300">Загружаем заметки…</div> : null}

        <div className="mt-4 grid gap-2">
          {notes.map((n) => (
            <div key={n.note_id} className="rounded-lg border border-primary-900/60 bg-black p-4">
              {editingNoteId === n.note_id ? (
                <form className="grid gap-2" onSubmit={saveEdit}>
                  <textarea
                    className="min-h-24 rounded-md border border-primary-900/60 bg-black px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500"
                    value={editingText}
                    onChange={(e) => setEditingText(e.target.value)}
                    placeholder="Текст заметки…"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      className="rounded-md bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
                      type="submit"
                      disabled={notesSaving || !editingText.trim()}
                    >
                      {notesSaving ? 'Сохраняем…' : 'Сохранить'}
                    </button>
                    <button
                      className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-sm text-primary-200 hover:bg-primary-950/20 disabled:opacity-50"
                      type="button"
                      disabled={notesSaving}
                      onClick={() => {
                        setEditingNoteId(null);
                        setEditingText('');
                      }}
                    >
                      Отмена
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="whitespace-pre-wrap text-sm">{n.note_text}</div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs text-zinc-400">
                      Создал: {n.created_by?.name || '—'} • Обновил: {n.updated_by_user?.name || '—'} • Обновлено: {new Date(n.updated_at).toLocaleString()}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        className="rounded-md border border-primary-900/60 bg-black px-2 py-1 text-xs text-primary-200 hover:bg-primary-950/20 disabled:opacity-50"
                        type="button"
                        disabled={notesSaving}
                        onClick={() => startEdit(n)}
                        title="Редактировать можно только свои заметки"
                      >
                        Редактировать
                      </button>
                      {confirmDeleteId === n.note_id ? (
                        <>
                          <button
                            className="rounded-md bg-primary-600 px-2 py-1 text-xs font-medium text-white hover:bg-primary-700 disabled:opacity-50"
                            type="button"
                            disabled={notesSaving}
                            onClick={() => deleteNote(n.note_id)}
                          >
                            Да, удалить
                          </button>
                          <button
                            className="rounded-md border border-primary-900/60 bg-black px-2 py-1 text-xs text-primary-200 hover:bg-primary-950/20 disabled:opacity-50"
                            type="button"
                            disabled={notesSaving}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Отмена
                          </button>
                        </>
                      ) : (
                        <button
                          className="rounded-md border border-primary-900/60 bg-black px-2 py-1 text-xs text-primary-200 hover:bg-primary-950/20 disabled:opacity-50"
                          type="button"
                          disabled={notesSaving}
                          onClick={() => setConfirmDeleteId(n.note_id)}
                          title="Удалять можно только свои заметки"
                        >
                          Удалить
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          ))}
          {!notes.length && !notesLoading ? <div className="text-sm text-zinc-300">Заметок пока нет.</div> : null}
        </div>
      </div>
    </div>
  );
}

