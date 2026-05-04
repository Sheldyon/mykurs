import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { useToast } from '../components/Toast.jsx';

function TemplateCard({ t, isEditing, editingDraft, setEditingDraft, onStartEdit, onCancelEdit, onSaveEdit, onAskDelete, confirmDeleteId, onConfirmDelete }) {
  return (
    <div
      className="rounded-lg border border-primary-900/60 bg-black p-4"
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', t.content);
        e.dataTransfer.setData('application/x-template-id', t.template_id);
      }}
      title="Перетащите шаблон в поле ввода"
    >
      <div className="flex items-start justify-between gap-3">
        {isEditing ? (
          <form className="w-full" onSubmit={(e) => { e.preventDefault(); onSaveEdit(t.template_id); }}>
            <div className="grid gap-2">
              <input
                className="w-full rounded-md border border-primary-900/60 bg-black px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500"
                value={editingDraft.title}
                onChange={(e) => setEditingDraft((p) => ({ ...p, title: e.target.value }))}
                placeholder="Заголовок"
              />
              <textarea
                className="min-h-24 w-full rounded-md border border-primary-900/60 bg-black px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500"
                value={editingDraft.content}
                onChange={(e) => setEditingDraft((p) => ({ ...p, content: e.target.value }))}
                placeholder="Текст шаблона"
              />
              <input
                className="w-full rounded-md border border-primary-900/60 bg-black px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500"
                value={editingDraft.keywords}
                onChange={(e) => setEditingDraft((p) => ({ ...p, keywords: e.target.value }))}
                placeholder="Ключевые слова (через запятую)"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button className="rounded-md bg-primary-600 px-3 py-2 text-sm font-medium text-white hover:bg-primary-700" type="submit">
                  Сохранить
                </button>
                <button
                  className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-sm text-primary-200 hover:bg-primary-950/20"
                  type="button"
                  onClick={onCancelEdit}
                >
                  Отмена
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div className="w-full">
            <div className="font-medium">{t.title}</div>
            <div className="mt-2 whitespace-pre-wrap text-sm">{t.content}</div>
            {t.keywords?.length ? <div className="mt-3 text-xs text-zinc-400">Ключи: {t.keywords.join(', ')}</div> : null}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                className="rounded-md border border-primary-900/60 bg-black px-3 py-1.5 text-sm text-primary-200 hover:bg-primary-950/20"
                type="button"
                onClick={() => onStartEdit(t)}
              >
                Редактировать
              </button>
              {confirmDeleteId === t.template_id ? (
                <>
                  <button
                    className="rounded-md bg-primary-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-700"
                    type="button"
                    onClick={() => onConfirmDelete(t)}
                  >
                    Да, удалить
                  </button>
                  <button
                    className="rounded-md border border-primary-900/60 bg-black px-3 py-1.5 text-sm text-primary-200 hover:bg-primary-950/20"
                    type="button"
                    onClick={() => onAskDelete(null)}
                  >
                    Отмена
                  </button>
                </>
              ) : (
                <button
                  className="rounded-md border border-primary-900/60 bg-black px-3 py-1.5 text-sm text-primary-200 hover:bg-primary-950/20"
                  type="button"
                  onClick={() => onAskDelete(t.template_id)}
                >
                  Удалить
                </button>
              )}
            </div>
          </div>
        )}

        {/* actions live in content area */}
      </div>
    </div>
  );
}

export default function TemplatesPage() {
  const toast = useToast();
  const [q, setQ] = useState('');
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [keywords, setKeywords] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingDraft, setEditingDraft] = useState({ title: '', content: '', keywords: '' });
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const queryString = useMemo(() => (q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''), [q]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get(`/templates${queryString}`);
      setTemplates(data.templates);
    } catch (e) {
      setError(e?.response?.data?.error ?? 'Ошибка валидации');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryString]);

  async function createTemplate(e) {
    e.preventDefault();
    setError(null);
    try {
      const kw = keywords
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await api.post('/templates', { title, content, keywords: kw });
      setTitle('');
      setContent('');
      setKeywords('');
      await load();
      toast.push({ type: 'success', message: 'Шаблон создан' });
    } catch (e2) {
      setError(e2?.response?.data?.error ?? 'Ошибка создания');
    }
  }

  function startEdit(t) {
    setEditingId(t.template_id);
    setEditingDraft({ title: t.title || '', content: t.content || '', keywords: (t.keywords || []).join(', ') });
    setConfirmDeleteId(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditingDraft({ title: '', content: '', keywords: '' });
  }

  async function saveEdit(templateId) {
    const title2 = editingDraft.title.trim();
    const content2 = editingDraft.content.trim();
    const kw = editingDraft.keywords
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!title2 || !content2) return;
    setError(null);
    try {
      await api.patch(`/templates/${encodeURIComponent(templateId)}`, { title: title2, content: content2, keywords: kw });
      cancelEdit();
      await load();
      toast.push({ type: 'success', message: 'Шаблон обновлён' });
    } catch (e) {
      setError(e?.response?.data?.error ?? 'Ошибка сохранения');
    }
  }

  async function deleteTemplate(t) {
    setError(null);
    try {
      await api.delete(`/templates/${encodeURIComponent(t.template_id)}`);
      setConfirmDeleteId(null);
      await load();
      toast.push({ type: 'success', message: 'Шаблон удалён' });
    } catch (e2) {
      setError(e2?.response?.data?.error ?? 'Ошибка удаления');
    }
  }

  return (
    <div className="grid gap-6">
      <div className="rounded-xl border border-primary-900/60 bg-black p-6">
        <h1 className="text-xl font-semibold">Шаблоны ответов</h1>
        <p className="mt-2 text-sm text-zinc-400">Шаблон можно перетащить (drag-and-drop) в поле ввода сообщения.</p>

        <div className="mt-4 flex flex-wrap gap-3">
          <input
            className="w-full rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500 md:w-96"
            placeholder="Поиск по шаблонам…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <button
            className="rounded-md border border-primary-900/60 bg-black px-4 py-2 text-primary-200 hover:bg-primary-950/20"
            type="button"
            onClick={load}
            disabled={loading}
          >
            {loading ? '…' : 'Обновить'}
          </button>
        </div>

        {error ? <div className="mt-4 rounded-md border border-red-700/60 bg-black p-3 text-sm text-red-300">{error}</div> : null}
      </div>

      <div className="rounded-xl border border-primary-900/60 bg-black p-6">
        <h2 className="text-lg font-semibold">Новый шаблон</h2>
        <form className="mt-4 grid gap-3" onSubmit={createTemplate}>
          <input
            className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
            placeholder="Заголовок"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <textarea
            className="min-h-28 rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
            placeholder="Текст шаблона"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            required
          />
          <input
            className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-zinc-100 placeholder:text-zinc-500"
            placeholder="Ключевые слова (через запятую)"
            value={keywords}
            onChange={(e) => setKeywords(e.target.value)}
          />
          <button className="rounded-md bg-primary-600 px-4 py-2 font-medium text-white hover:bg-primary-700" type="submit">
            Создать
          </button>
        </form>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {templates.map((tpl) => (
          <TemplateCard
            key={tpl.template_id}
            t={tpl}
            isEditing={editingId === tpl.template_id}
            editingDraft={editingDraft}
            setEditingDraft={setEditingDraft}
            onStartEdit={startEdit}
            onCancelEdit={cancelEdit}
            onSaveEdit={saveEdit}
            onAskDelete={setConfirmDeleteId}
            confirmDeleteId={confirmDeleteId}
            onConfirmDelete={deleteTemplate}
          />
        ))}
      </div>
    </div>
  );
}

