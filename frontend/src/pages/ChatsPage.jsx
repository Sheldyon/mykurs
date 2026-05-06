import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useAuthStore } from '../store/auth.js';
import { createSocket } from '../lib/socket.js';
import { useToast } from '../components/Toast.jsx';

function TemplatesSidebar({ onInsert }) {
  const [open, setOpen] = useState(true);
  const [q, setQ] = useState('');
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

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
    if (!open) return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, queryString]);

  return (
    <div className="rounded-xl border border-primary-900/60 bg-black h-full overflow-hidden flex flex-col">
      <button
        className="flex w-full items-center justify-between gap-2 border-b border-primary-900/60 p-4 text-left"
        type="button"
        onClick={() => setOpen((v) => !v)}
      >
        <div className="font-semibold">Шаблоны</div>
        <div className="text-sm text-zinc-400">{open ? 'Скрыть' : 'Показать'}</div>
      </button>

      {open ? (
        <div className="p-4 flex-1 overflow-hidden flex flex-col">
          <div className="grid gap-2">
            <input
              className="w-full rounded-md border border-primary-900/60 bg-black px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500"
              placeholder="Поиск по шаблонам…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />

            <button
              className="rounded-md border border-primary-900/60 bg-black px-3 py-2 text-sm text-primary-200 hover:bg-primary-950/20 disabled:opacity-50"
              type="button"
              onClick={load}
              disabled={loading}
            >
              {loading ? '…' : 'Обновить'}
            </button>
          </div>

          {error ? <div className="mt-3 rounded-md border border-red-700/60 bg-black p-3 text-sm text-red-300">{error}</div> : null}

          <div className="mt-3 grid gap-2 flex-1 overflow-auto pr-1">
            {templates.map((tpl) => (
              <div
                key={tpl.template_id}
                className="rounded-lg border border-primary-900/60 bg-black p-3 hover:bg-primary-950/20"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', tpl.content);
                  e.dataTransfer.setData('application/x-template-id', tpl.template_id);
                }}
                title="Перетащите шаблон в поле ввода"
              >
                <div className="text-sm font-medium">{tpl.title}</div>
                <div className="mt-1 whitespace-pre-wrap text-xs text-zinc-400">{tpl.content}</div>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <button className="text-xs text-primary-300 hover:underline" type="button" onClick={() => onInsert(tpl.content)}>
                    Вставить
                  </button>
                  <label className="cursor-pointer text-xs text-primary-300 hover:underline">
                    Вставить + файлы
                    <input
                      className="hidden"
                      type="file"
                      multiple
                      onChange={(e) => {
                        const list = e.target.files;
                        const files = Array.from(list || []).filter(Boolean);
                        e.target.value = '';
                        onInsert(tpl.content, files);
                      }}
                    />
                  </label>
                </div>
              </div>
            ))}
            {!templates.length && !loading ? <div className="text-sm text-zinc-300">Шаблонов нет.</div> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function guessFilenameFromUrl(fileUrl) {
  try {
    const raw = String(fileUrl || '');
    const path = raw.split('?')[0];
    const last = path.split('/').pop() || 'file';
    // expected: <uuid>-<safeName>
    const idx = last.indexOf('-');
    const name = idx > 0 ? last.slice(idx + 1) : last;
    return decodeURIComponent(name);
  } catch {
    return 'file';
  }
}

function BubbleAvatar({ user, onClick }) {
  const name = user?.name || 'User';
  const src = user?.avatar_url || null;
  const initials = String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  return (
    <button
      type="button"
      onClick={onClick}
      className="h-8 w-8 shrink-0 overflow-hidden rounded-full border border-primary-900/60 bg-black"
      title={name}
    >
      {src ? (
        <img alt={name} src={src} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-[10px] font-semibold text-primary-200">{initials || 'U'}</div>
      )}
    </button>
  );
}

function summarizeMessageForQuote(m) {
  if (!m) return '';
  if (m.deleted_at) return 'Сообщение удалено';
  if (m.message_type === 'text') return (m.text || '').slice(0, 140) || 'Текст';
  if (m.message_type === 'audio') return 'Голосовое сообщение';
  if (m.message_type === 'file') return m.attachments?.[0]?.original_name || 'Файл';
  return 'Сообщение';
}

function summarizeMessageForPin(m) {
  if (!m) return '';
  if (m.deleted_at) return 'Сообщение удалено';
  const MAX = 64;
  if (m.message_type === 'text') {
    const t = String(m.text || '').replace(/\s+/g, ' ').trim();
    if (!t) return 'Текст';
    if (t.length <= MAX) return t;
    return `${t.slice(0, MAX).trimEnd()}...`;
  }
  if (m.message_type === 'audio') return 'Голосовое сообщение';
  if (m.message_type === 'file') return m.attachments?.[0]?.original_name || 'Файл';
  return 'Сообщение';
}

function aggregateReactions(reactions) {
  const map = new Map();
  for (const r of reactions || []) {
    const key = r.emoji;
    const prev = map.get(key) || { emoji: key, count: 0, users: [] };
    prev.count += 1;
    if (r.user) prev.users.push(r.user);
    map.set(key, prev);
  }
  return Array.from(map.values()).sort((a, b) => b.count - a.count);
}

function MessageBubble({
  m,
  me,
  accessToken,
  senderUser,
  onAvatarClick,
  onReply,
  onEdit,
  onDelete,
  confirmDelete,
  onRequestDeleteConfirm,
  onCancelDeleteConfirm,
  onToggleReaction,
  onShowWhoReacted,
  onPin,
  isPinned,
  onScrollToMessage,
  setMessageEl
}) {
  const mine = m.sender_id === me;
  const tokenQS = accessToken ? `?token=${encodeURIComponent(accessToken)}` : '';
  const reactionsAgg = useMemo(() => aggregateReactions(m.reactions), [m.reactions]);
  return (
    <div
      ref={(el) => setMessageEl?.(m.message_id, el)}
      id={`msg-${m.message_id}`}
      className={`flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'}`}
    >
      {!mine ? <BubbleAvatar user={senderUser} onClick={() => onAvatarClick(senderUser)} /> : null}
      <div
        className={`min-w-0 max-w-[80%] rounded-2xl border border-primary-900/60 px-4 py-2 ${mine ? 'bg-primary-950/20' : 'bg-black'}`}
      >
        {m.reply_to ? (
          <button
            type="button"
            className="mb-2 w-full rounded-lg border border-primary-900/60 bg-black/40 px-3 py-2 text-left text-xs text-zinc-300 hover:bg-primary-950/20"
            onClick={() => onScrollToMessage?.(m.reply_to.message_id)}
            title="Перейти к исходному сообщению"
          >
            <div className="text-[11px] text-zinc-400">Ответ на:</div>
            <div className="mt-0.5 line-clamp-2">{summarizeMessageForQuote(m.reply_to)}</div>
          </button>
        ) : null}

        {m.deleted_at ? <div className="text-sm text-zinc-400">Сообщение удалено</div> : null}

        {!m.deleted_at && m.message_type === 'text' ? (
          <div className="whitespace-pre-wrap break-words text-sm [overflow-wrap:anywhere]">{m.text}</div>
        ) : null}

        {!m.deleted_at && m.message_type === 'audio' ? (
          <div className="text-sm">
            <div className="text-xs text-zinc-400">Голосовое сообщение</div>
            <audio className="mt-2 w-full" controls src={`/api/messages/${m.message_id}/audio${tokenQS}`} />
          </div>
        ) : null}

        {!m.deleted_at && m.message_type === 'file' ? <div className="text-xs text-zinc-400">Файл</div> : null}

        {!m.deleted_at && m.attachments?.length ? (
          <div className="mt-2 grid gap-2">
            {m.attachments.map((a) => {
              const src = a?.local_url || a?.file_url || '';
              const type = String(a?.file_type || '');
              const name = a?.original_name || guessFilenameFromUrl(a?.file_url);
              const isImage = type.startsWith('image/');
              const isVideo = type.startsWith('video/');
              const isLocalOnly = Boolean(a?.local_url) && !a?.attachment_id;
              return (
                <div key={a.attachment_id || `${name}-${src}`} className="grid gap-1">
                  {isImage ? <img alt={name} src={src} className="max-h-80 w-full rounded-lg border border-primary-900/60 object-contain" /> : null}
                  {isVideo ? <video className="max-h-80 w-full rounded-lg border border-primary-900/60" controls src={src} /> : null}

                  {a?.attachment_id ? (
                    <a
                      className="text-sm text-primary-300 hover:underline"
                      href={`/api/attachments/${a.attachment_id}/download${tokenQS}`}
                      download={name}
                    >
                      {name} — скачать
                    </a>
                  ) : (
                    <div className="text-sm text-zinc-300">
                      {name} {isLocalOnly ? <span className="text-xs text-zinc-500">— загружается…</span> : null}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : null}

        {reactionsAgg.length ? (
          <div className="mt-2 flex flex-wrap gap-1">
            {reactionsAgg.map((r) => (
              <button
                key={r.emoji}
                type="button"
                className="rounded-full border border-primary-900/60 bg-black px-2 py-1 text-xs text-zinc-200 hover:bg-primary-950/20"
                onClick={() => onShowWhoReacted?.(m.message_id)}
                title="Кто поставил реакцию"
              >
                {r.emoji} {r.count}
              </button>
            ))}
          </div>
        ) : null}

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] text-zinc-500">
            {new Date(m.created_at).toLocaleString()}
            {m.edited_at ? <span className="ml-2 text-zinc-400">изменено</span> : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              className="text-[11px] text-primary-300 hover:underline"
              type="button"
              onClick={() => onReply?.(m)}
            >
              Ответить
            </button>
            <button
              className="text-[11px] text-primary-300 hover:underline"
              type="button"
              onClick={() => onToggleReaction?.(m.message_id, '👍')}
              title="Быстрая реакция"
            >
              👍
            </button>
            <button
              className="text-[11px] text-primary-300 hover:underline"
              type="button"
              onClick={() => onToggleReaction?.(m.message_id, '❤️')}
              title="Быстрая реакция"
            >
              ❤️
            </button>
            <button
              className="text-[11px] text-primary-300 hover:underline"
              type="button"
              onClick={() => onPin?.(m)}
              title="Закрепить/открепить"
            >
              {isPinned ? 'Открепить' : 'Закрепить'}
            </button>
            {mine && !m.deleted_at && m.message_type === 'text' ? (
              <button className="text-[11px] text-primary-300 hover:underline" type="button" onClick={() => onEdit?.(m)}>
                Редактировать
              </button>
            ) : null}
            {mine && !m.deleted_at ? (
              confirmDelete ? (
                <>
                  <button
                    className="text-[11px] text-red-300 hover:underline"
                    type="button"
                    onClick={() => onDelete?.(m)}
                    title="Удалить сообщение"
                  >
                    Да, удалить
                  </button>
                  <button className="text-[11px] text-zinc-300 hover:underline" type="button" onClick={() => onCancelDeleteConfirm?.()}>
                    Отмена
                  </button>
                </>
              ) : (
                <button
                  className="text-[11px] text-red-300 hover:underline"
                  type="button"
                  onClick={() => onRequestDeleteConfirm?.(m.message_id)}
                >
                  Удалить
                </button>
              )
            ) : null}
          </div>
        </div>
      </div>
      {mine ? <BubbleAvatar user={senderUser} onClick={() => onAvatarClick(senderUser)} /> : null}
    </div>
  );
}

export default function ChatsPage() {
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const blockedAt = user?.blocked_at ?? null;
  const [blockedOverlayDismissed, setBlockedOverlayDismissed] = useState(false);
  const [showBlockedOverlay, setShowBlockedOverlay] = useState(false);
  const initialChatId = useMemo(() => {
    const params = new URLSearchParams(location.search || '');
    const v = params.get('chatId');
    return v || null;
  }, [location.search]);

  const [chats, setChats] = useState([]);
  const [activeChatId, setActiveChatId] = useState(null);
  const activeChat = useMemo(() => chats.find((c) => c.chat_id === activeChatId) ?? null, [chats, activeChatId]);
  const userById = useMemo(() => {
    const map = new Map();
    if (activeChat?.applicant?.user_id) map.set(activeChat.applicant.user_id, activeChat.applicant);
    if (activeChat?.assistant?.user_id) map.set(activeChat.assistant.user_id, activeChat.assistant);
    return map;
  }, [activeChat]);
  const otherUser = useMemo(() => {
    if (!activeChat || !user) return null;
    return user.role === 'applicant' ? activeChat.assistant : activeChat.applicant;
  }, [activeChat, user]);
  const activeChatTitle = useMemo(() => {
    if (!activeChat || !user) return '';
    const other = user.role === 'applicant' ? activeChat.assistant : activeChat.applicant;
    return other?.name || '';
  }, [activeChat, user]);

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [pendingFiles, setPendingFiles] = useState([]);
  const [error, setError] = useState(null);
  const [replyTo, setReplyTo] = useState(null);
  const [editing, setEditing] = useState(null);
  const [typingByUserId, setTypingByUserId] = useState(new Map());
  const [otherLastReadAt, setOtherLastReadAt] = useState(null);
  const [pins, setPins] = useState([]);
  const [pinActiveIdx, setPinActiveIdx] = useState(0);
  const [chatSearchQ, setChatSearchQ] = useState('');
  const [chatSearchResults, setChatSearchResults] = useState([]);
  const [chatSearchLoading, setChatSearchLoading] = useState(false);
  const [chatSearchActiveIdx, setChatSearchActiveIdx] = useState(0);
  const [chatSearchEmpty, setChatSearchEmpty] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const socketRef = useRef(null);
  const scrollRef = useRef(null);
  const messageElsRef = useRef(new Map());
  const typingTimerRef = useRef(null);
  const inputRef = useRef(null);

  const [searchName, setSearchName] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);

  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const [isRecording, setIsRecording] = useState(false);

  useEffect(() => {
    async function loadChats() {
      const { data } = await api.get('/chats');
      setChats(data.chats);
      const preferred = initialChatId ? data.chats.find((c) => c.chat_id === initialChatId)?.chat_id : null;
      if (preferred) setActiveChatId(preferred);
      else if (!activeChatId && data.chats.length) setActiveChatId(data.chats[0].chat_id);
    }
    loadChats().catch((e) => setError(e?.response?.data?.error ?? 'Ошибка загрузки чатов'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Reset overlay state when block status changes.
    setBlockedOverlayDismissed(false);
    setShowBlockedOverlay(false);
  }, [blockedAt]);

  useEffect(() => {
    if (!accessToken) return;
    const socket = createSocket({ accessToken });
    socketRef.current = socket;

    socket.on('message:new', (m) => {
      if (m.chat_id !== activeChatId) return;
      setMessages((prev) => [...prev, m]);
      requestAnimationFrame(() => scrollRef.current?.scrollIntoView({ behavior: 'smooth' }));
    });

    socket.on('message:updated', (m) => {
      if (m.chat_id !== activeChatId) return;
      setMessages((prev) => prev.map((x) => (x.message_id === m.message_id ? m : x)));
    });

    socket.on('chat:typing', (ev) => {
      if (!ev || ev.chatId !== activeChatId) return;
      if (!ev.userId || ev.userId === user?.user_id) return;
      setTypingByUserId((prev) => {
        const next = new Map(prev);
        if (ev.isTyping) next.set(ev.userId, Date.now());
        else next.delete(ev.userId);
        return next;
      });
    });

    socket.on('chat:read', (ev) => {
      if (!ev || ev.chatId !== activeChatId) return;
      if (!ev.userId || ev.userId === user?.user_id) return;
      setOtherLastReadAt(ev.lastReadAt || null);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [accessToken, activeChatId]);

  useEffect(() => {
    async function loadMessages() {
      if (!activeChatId) return;
      setError(null);
      const { data } = await api.get(`/chats/${activeChatId}/messages?limit=100`);
      setMessages(data.messages);
      socketRef.current?.emit('chat:join', activeChatId);
      requestAnimationFrame(() => scrollRef.current?.scrollIntoView({ behavior: 'auto' }));

      // load reads + pins
      try {
        const [readsRes, pinsRes] = await Promise.all([api.get(`/chats/${activeChatId}/read`), api.get(`/chats/${activeChatId}/pins`)]);
        const reads = readsRes.data.reads || [];
        const other = reads.find((r) => r.user_id !== user?.user_id);
        setOtherLastReadAt(other?.last_read_at ? new Date(other.last_read_at).toISOString() : null);
        const loadedPins = pinsRes.data.pins || [];
        setPins(loadedPins);
        // Show the newest pinned message by message date (so pinning an older message won't "steal" focus).
        setPinActiveIdx(Math.max(0, (loadedPins?.length || 0) - 1));
      } catch {
        // ignore
      }

      socketRef.current?.emit('chat:read', { chatId: activeChatId });
    }

    loadMessages().catch((e) => setError(e?.response?.data?.error ?? 'Ошибка загрузки сообщений'));

    return () => {
      socketRef.current?.emit('chat:leave', activeChatId);
      setReplyTo(null);
      setEditing(null);
      setChatSearchResults([]);
      setChatSearchQ('');
    };
  }, [activeChatId]);

  async function reloadMessages(chatId) {
    const id = chatId || activeChatId;
    if (!id) return;
    try {
      const { data } = await api.get(`/chats/${id}/messages?limit=100`);
      setMessages(data.messages);
      requestAnimationFrame(() => scrollRef.current?.scrollIntoView({ behavior: 'auto' }));
    } catch {
      // ignore: websocket will still deliver messages in happy path
    }
  }

  async function sendText() {
    if (!activeChatId) return;
    const trimmed = text.trim();
    if (!trimmed && !pendingFiles.length) return;
    if (blockedAt) {
      setShowBlockedOverlay(true);
      return;
    }
    const currentReplyTo = replyTo?.message_id || null;
    const currentEditing = editing?.message_id || null;
    const filesToSend = pendingFiles.slice();
    const createTempId = () =>
      (globalThis.crypto?.randomUUID?.() || `tmp-${Date.now()}-${Math.random().toString(16).slice(2)}`);

    const tempMessageId = filesToSend.length ? createTempId() : null;
    const tempMessageType = filesToSend.length && !trimmed ? 'file' : 'text';
    const tempMessage =
      filesToSend.length && !currentEditing
        ? {
            message_id: tempMessageId,
            chat_id: activeChatId,
            sender_id: user.user_id,
            text: tempMessageType === 'text' ? trimmed : null,
            audio_url: null,
            message_type: tempMessageType,
            reply_to_message_id: currentReplyTo || null,
            reply_to: replyTo || null,
            edited_at: null,
            deleted_at: null,
            deleted_by: null,
            created_at: new Date().toISOString(),
            attachments: filesToSend.map((f, idx) => ({
              attachment_id: `local-${tempMessageId}-${idx}`,
              file_url: '',
              local_url: URL.createObjectURL(f),
              file_type: f.type || 'application/octet-stream',
              original_name: f.name
            })),
            reactions: []
          }
        : null;

    if (tempMessage) {
      setMessages((prev) => [...prev, tempMessage]);
      requestAnimationFrame(() => scrollRef.current?.scrollIntoView({ behavior: 'smooth' }));
    }

    setText('');
    setPendingFiles([]);
    setReplyTo(null);
    setError(null);
    try {
      if (currentEditing) {
        const { data } = await api.patch(`/messages/${currentEditing}`, { text: trimmed });
        setEditing(null);
        // ensure UI updates even if ws misses
        setMessages((prev) => prev.map((x) => (x.message_id === currentEditing ? data.message : x)));
        return;
      }

      const messageType = filesToSend.length && !trimmed ? 'file' : 'text';
      const { data: msgData } = await api.post(`/chats/${activeChatId}/messages`, {
        messageType,
        text: messageType === 'text' ? (trimmed || undefined) : undefined,
        allowEmptyText: messageType === 'text' && !trimmed && filesToSend.length > 0,
        replyToMessageId: currentReplyTo || undefined
      });

      const messageId = msgData.message.message_id;
      if (filesToSend.length) {
        const form = new FormData();
        for (const f of filesToSend) form.append('files', f);
        await api.post(`/messages/${messageId}/attachments`, form);
      }

      // Fallback if websocket update is missing
      await reloadMessages(activeChatId);
    } catch (e) {
      if (e?.response?.data?.code === 'BLOCKED') {
        setShowBlockedOverlay(true);
        return;
      }
      setError(e?.response?.data?.error ?? 'Ошибка отправки');
      setText(trimmed);
      setPendingFiles((prev) => (prev.length ? prev : filesToSend));
      if (tempMessageId) setMessages((prev) => prev.filter((x) => x.message_id !== tempMessageId));
    } finally {
      // Keep typing flow fast: focus stays in input after sending/errors.
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }

  function setMessageEl(id, el) {
    if (!id) return;
    if (el) messageElsRef.current.set(id, el);
    else messageElsRef.current.delete(id);
  }

  function scrollToMessage(messageId) {
    const el = messageElsRef.current.get(messageId);
    if (!el) {
      toast.push({ type: 'info', message: 'Сообщение не найдено в текущем списке' });
      return;
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function emitTyping(isTyping) {
    if (!activeChatId) return;
    socketRef.current?.emit('chat:typing', { chatId: activeChatId, isTyping });
  }

  async function toggleReaction(messageId, emoji) {
    if (!messageId || !emoji) return;
    try {
      await api.post(`/messages/${messageId}/reactions`, { emoji });
    } catch (e) {
      toast.push({ type: 'error', message: e?.response?.data?.error ?? 'Ошибка реакции' });
    }
  }

  async function showWhoReacted(messageId) {
    if (!messageId) return;
    try {
      const { data } = await api.get(`/messages/${messageId}/reactions`);
      const list = (data.reactions || [])
        .map((r) => `${r.emoji} — ${r.user?.name || r.user_id}`)
        .join('\n');
      toast.push({ type: 'info', message: list || 'Реакций нет' });
    } catch (e) {
      toast.push({ type: 'error', message: e?.response?.data?.error ?? 'Ошибка загрузки реакций' });
    }
  }

  async function deleteMessage(m) {
    if (!m?.message_id) return;
    try {
      await api.delete(`/messages/${m.message_id}`);
      toast.push({ type: 'success', message: 'Сообщение удалено' });
      setConfirmDeleteId(null);
    } catch (e) {
      toast.push({ type: 'error', message: e?.response?.data?.error ?? 'Ошибка удаления' });
    }
  }

  async function togglePin(m) {
    if (!activeChatId || !m?.message_id) return;
    const pinned = (pins || []).some((p) => p.message_id === m.message_id || p.message?.message_id === m.message_id);
    try {
      if (pinned) {
        await api.delete(`/chats/${activeChatId}/pins/${m.message_id}`);
      } else {
        await api.post(`/chats/${activeChatId}/pins`, { messageId: m.message_id });
      }
      const { data } = await api.get(`/chats/${activeChatId}/pins`);
      const nextPins = data.pins || [];
      setPins(nextPins);
      // Keep focus on the newest by message date (orderedPins is sorted ascending).
      setPinActiveIdx(Math.max(0, nextPins.length - 1));
    } catch (e) {
      toast.push({ type: 'error', message: e?.response?.data?.error ?? 'Ошибка закрепления' });
    }
  }

  async function searchInChat() {
    const q = chatSearchQ.trim();
    if (!activeChatId || !q) return;
    setChatSearchLoading(true);
    setChatSearchResults([]);
    setChatSearchEmpty(false);
    try {
      const { data } = await api.get(`/chats/${activeChatId}/search?q=${encodeURIComponent(q)}&limit=50`);
      const msgs = data.messages || [];
      setChatSearchResults(msgs);
      setChatSearchActiveIdx(0);
      if (!msgs.length) {
        setChatSearchEmpty(true);
        toast.push({ type: 'info', message: 'Совпадений не найдено' });
        return;
      }
      toast.push({ type: 'success', message: `Найдено: ${msgs.length}` });
      scrollToMessage(msgs[0].message_id);
    } catch (e) {
      toast.push({ type: 'error', message: e?.response?.data?.error ?? 'Ошибка поиска' });
    } finally {
      setChatSearchLoading(false);
    }
  }

  function gotoSearchResult(nextIdx) {
    const arr = chatSearchResults || [];
    if (!arr.length) return;
    const idx = (nextIdx + arr.length) % arr.length;
    setChatSearchActiveIdx(idx);
    scrollToMessage(arr[idx].message_id);
  }

  async function sendFilesImmediately(files) {
    if (!activeChatId || !files?.length) return;
    if (blockedAt) {
      setShowBlockedOverlay(true);
      return;
    }
    setError(null);
    const createTempId = () =>
      (globalThis.crypto?.randomUUID?.() || `tmp-${Date.now()}-${Math.random().toString(16).slice(2)}`);
    const tempMessageId = createTempId();
    const tempMessage = {
      message_id: tempMessageId,
      chat_id: activeChatId,
      sender_id: user.user_id,
      text: null,
      audio_url: null,
      message_type: 'file',
      reply_to_message_id: null,
      reply_to: null,
      edited_at: null,
      deleted_at: null,
      deleted_by: null,
      created_at: new Date().toISOString(),
      attachments: Array.from(files).map((f, idx) => ({
        attachment_id: `local-${tempMessageId}-${idx}`,
        file_url: '',
        local_url: URL.createObjectURL(f),
        file_type: f.type || 'application/octet-stream',
        original_name: f.name
      })),
      reactions: []
    };
    setMessages((prev) => [...prev, tempMessage]);
    requestAnimationFrame(() => scrollRef.current?.scrollIntoView({ behavior: 'smooth' }));
    try {
      const { data: msgData } = await api.post(`/chats/${activeChatId}/messages`, { messageType: 'file' });
      const messageId = msgData.message.message_id;

      const form = new FormData();
      for (const f of files) form.append('files', f);
      await api.post(`/messages/${messageId}/attachments`, form);

      await reloadMessages(activeChatId);
    } catch (e) {
      if (e?.response?.data?.code === 'BLOCKED') {
        setShowBlockedOverlay(true);
        return;
      }
      setError(e?.response?.data?.error ?? 'Ошибка отправки файла');
      setMessages((prev) => prev.filter((x) => x.message_id !== tempMessageId));
    }
  }

  function onDropTemplate(e) {
    e.preventDefault();
    const dropped = e.dataTransfer.getData('text/plain');
    if (!dropped) return;
    setText((prev) => (prev ? `${prev}\n${dropped}` : dropped));
  }

  function insertTemplate(content, files) {
    const c = String(content || '');
    setText((prev) => (prev ? `${prev}\n${c}` : c));
    if (files?.length) queueFiles(files);
  }

  async function createChat() {
    // old flow removed: create chat from chosen search result
    return;
  }

  async function searchUsers() {
    const q = searchName.trim();
    if (!q) return;
    setError(null);
    setSearchLoading(true);
    setSearchResults([]);
    try {
      const role = user.role === 'applicant' ? 'instructor' : 'applicant';
      const { data } = await api.get(`/users/search?q=${encodeURIComponent(q)}&role=${encodeURIComponent(role)}`);
      setSearchResults(data.users || []);
    } catch (e) {
      setError(e?.response?.data?.error ?? 'Ошибка поиска пользователя');
    } finally {
      setSearchLoading(false);
    }
  }

  async function startChatWithUser(targetUserId) {
    if (!targetUserId) return;
    setError(null);
    try {
      if (user.role !== 'applicant') {
        setError('Создавать чат может только абитуриент');
        return;
      }
      const { data } = await api.post('/chats', { assistantId: targetUserId });
      const newChatId = data.chat.chat_id;
      const { data: chatsData } = await api.get('/chats');
      setChats(chatsData.chats || []);
      setActiveChatId(newChatId);
      setSearchResults([]);
      setSearchName('');
    } catch (e) {
      setError(e?.response?.data?.error ?? 'Ошибка создания чата');
    }
  }

  function queueFiles(fileList) {
    const files = Array.from(fileList || []).filter(Boolean);
    if (!files.length) return;
    setPendingFiles((prev) => [...prev, ...files]);
  }

  function pickAudioMimeType() {
    const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/ogg'];
    for (const c of candidates) {
      if (window.MediaRecorder?.isTypeSupported?.(c)) return c;
    }
    return '';
  }

  async function stopRecordingAndSend() {
    const recorder = recorderRef.current;
    if (!recorder) return;
    setError(null);

    try {
      const stopped = new Promise((resolve) => {
        recorder.onstop = () => resolve();
      });
      recorder.stop();
      await stopped;

      const stream = streamRef.current;
      if (stream) stream.getTracks().forEach((t) => t.stop());

      const mimeType = recorder.mimeType || 'application/octet-stream';
      const blob = new Blob(chunksRef.current, { type: mimeType });
      chunksRef.current = [];

      const ext =
        mimeType.includes('ogg') ? 'ogg' : mimeType.includes('webm') ? 'webm' : mimeType.includes('mpeg') ? 'mp3' : 'bin';
      const form = new FormData();
      form.append('audio', blob, `voice.${ext}`);

      if (blockedAt) {
        setShowBlockedOverlay(true);
        return;
      }

      // Let Axios set multipart boundary correctly.
      const { data } = await api.post(`/chats/${activeChatId}/audio`, form);
      await api.post(`/chats/${activeChatId}/messages`, { messageType: 'audio', audioUrl: data.audioUrl });
    } catch (e) {
      if (e?.response?.data?.code === 'BLOCKED') {
        setShowBlockedOverlay(true);
        return;
      }
      setError(e?.response?.data?.error ?? 'Ошибка отправки голосового');
    } finally {
      recorderRef.current = null;
      streamRef.current = null;
      setIsRecording(false);
    }
  }

  async function recordVoice() {
    if (!activeChatId) return;
    setError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Браузер не поддерживает запись аудио');
      return;
    }

    if (isRecording) {
      await stopRecordingAndSend();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const mimeType = pickAudioMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onerror = () => setError('Ошибка записи аудио');

      recorder.start(250);
      setIsRecording(true);
    } catch (e) {
      setError('Не удалось получить доступ к микрофону');
      recorderRef.current = null;
      streamRef.current = null;
      chunksRef.current = [];
      setIsRecording(false);
    }
  }

  if (!user) return null;

  function onAvatarClick(target) {
    if (!target?.user_id) return;
    if (target.user_id === user.user_id) {
      navigate('/profile');
      return;
    }
    if (user.role === 'applicant') {
      navigate(`/instructors?selected=${encodeURIComponent(target.user_id)}`);
      return;
    }
    // instructor -> open applicant profile page
    navigate(`/applicants/${encodeURIComponent(target.user_id)}`);
  }

  const pinnedIds = useMemo(() => {
    const set = new Set();
    for (const p of pins || []) set.add(p.message_id || p.message?.message_id);
    return set;
  }, [pins]);

  const orderedPins = useMemo(() => {
    // Show the earliest pinned MESSAGE first (by message.created_at), then later ones.
    // Fallback: pinned_at when message timestamp is missing.
    const arr = Array.isArray(pins) ? [...pins] : [];
    const ts = (p) => {
      const msgCreatedAt = p?.message?.created_at ? new Date(p.message.created_at).getTime() : Number.NaN;
      if (!Number.isNaN(msgCreatedAt)) return msgCreatedAt;
      const pinnedAt = p?.pinned_at ? new Date(p.pinned_at).getTime() : Number.NaN;
      if (!Number.isNaN(pinnedAt)) return pinnedAt;
      return 0;
    };
    arr.sort((a, b) => ts(a) - ts(b));
    return arr;
  }, [pins]);

  useEffect(() => {
    // Keep active index valid when pins count changes.
    setPinActiveIdx((i) => {
      const n = orderedPins.length;
      if (!n) return 0;
      return Math.max(0, Math.min(i, n - 1));
    });
  }, [orderedPins.length]);

  const otherIsTyping = useMemo(() => {
    const now = Date.now();
    for (const [uid, ts] of typingByUserId.entries()) {
      if (uid !== user?.user_id && now - ts < 5000) return true;
    }
    return false;
  }, [typingByUserId, user?.user_id]);

  const selectedSearchMessageId = useMemo(() => {
    const arr = chatSearchResults || [];
    if (!arr.length) return null;
    const idx = Math.max(0, Math.min(chatSearchActiveIdx, arr.length - 1));
    return arr[idx]?.message_id || null;
  }, [chatSearchResults, chatSearchActiveIdx]);

  return (
    <div
      className={`grid gap-4 ${
        user.role === 'instructor'
          ? 'lg:grid-cols-[300px_minmax(0,1fr)_300px] xl:grid-cols-[320px_minmax(0,1fr)_320px]'
          : 'md:grid-cols-[340px_minmax(0,1fr)]'
      } h-[calc(100vh-120px)] overflow-hidden`}
    >
      <div className="min-w-0 rounded-xl border border-primary-900/60 bg-black p-4 h-full overflow-hidden flex flex-col">
        <div className="flex items-center justify-between">
          <h1 className="font-semibold">Чаты</h1>
        </div>

        {user.role === 'applicant' ? (
          <div className="mt-3 grid gap-2">
            <div className="text-xs text-zinc-400">Создать чат с преподавателем по имени</div>
            <div className="flex gap-2">
              <input
                className="w-full rounded-md border border-primary-900/60 bg-black px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500"
                value={searchName}
                onChange={(e) => setSearchName(e.target.value)}
                placeholder="Например: Иван"
              />
              <button
                className="shrink-0 whitespace-nowrap rounded-md bg-primary-600 px-4 py-2 text-sm text-white hover:bg-primary-700 disabled:opacity-50"
                type="button"
                onClick={searchUsers}
                disabled={searchLoading || !searchName.trim()}
              >
                {searchLoading ? '…' : 'Найти'}
              </button>
            </div>

            {searchResults.length ? (
              <div className="mt-2 grid gap-2">
                {searchResults.map((u) => (
                  <button
                    key={u.user_id}
                    type="button"
                    className="rounded-lg border border-primary-900/60 bg-black px-3 py-2 text-left text-sm hover:bg-primary-950/20"
                    onClick={() => startChatWithUser(u.user_id)}
                    title="Создать чат"
                  >
                    <div className="font-medium">{u.name}</div>
                    <div className="mt-0.5 text-xs text-zinc-400">{u.email}</div>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="mt-4 flex flex-1 flex-col gap-2 overflow-auto pr-1">
          {chats.map((c) => (
            <button
              key={c.chat_id}
              type="button"
              onClick={() => setActiveChatId(c.chat_id)}
              className={`w-full min-w-0 rounded-lg border border-primary-900/60 bg-black px-3 py-1.5 text-left text-sm hover:bg-primary-950/20 ${c.chat_id === activeChatId ? 'border-primary-600/70 bg-primary-950/20' : ''}`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 truncate font-medium leading-tight">{(user.role === 'applicant' ? c.assistant?.name : c.applicant?.name) ?? '—'}</div>
                <div className="shrink-0">
                  <BubbleAvatar user={user.role === 'applicant' ? c.assistant : c.applicant} onClick={() => onAvatarClick(user.role === 'applicant' ? c.assistant : c.applicant)} />
                </div>
              </div>
              <div className="mt-0 min-w-0 truncate text-xs leading-tight text-zinc-400">
                Обновлено: {c.last_message_at ? new Date(c.last_message_at).toLocaleString() : '—'}
              </div>
            </button>
          ))}
          {!chats.length ? <div className="text-sm text-zinc-300">Чатов пока нет.</div> : null}
        </div>
      </div>

      <div className="min-w-0 rounded-xl border border-primary-900/60 bg-black h-full overflow-hidden flex flex-col">
        <div className="border-b border-primary-900/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-semibold">{activeChatTitle || 'Диалог'}</div>
              <div className="text-xs text-zinc-400">
                {activeChat ? (otherIsTyping ? 'Печатает…' : 'Онлайн чат') : 'Выберите чат слева'}
                {otherLastReadAt ? <span className="ml-2">Просмотрено: {new Date(otherLastReadAt).toLocaleString()}</span> : null}
              </div>
            </div>

            {activeChatId ? (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  className="w-[220px] rounded-md border border-primary-900/60 bg-black px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500"
                  placeholder="Поиск в чате…"
                  value={chatSearchQ}
                  onChange={(e) => setChatSearchQ(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      searchInChat();
                      return;
                    }
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      gotoSearchResult(chatSearchActiveIdx + 1);
                      return;
                    }
                    if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      gotoSearchResult(chatSearchActiveIdx - 1);
                    }
                  }}
                />
                <button
                  className="shrink-0 whitespace-nowrap rounded-md border border-primary-900/60 bg-black px-3 py-2 text-sm text-primary-200 hover:bg-primary-950/20 disabled:opacity-50"
                  type="button"
                  onClick={searchInChat}
                  disabled={chatSearchLoading || !chatSearchQ.trim()}
                >
                  {chatSearchLoading ? '…' : 'Найти'}
                </button>
                <button
                  className="rounded-md border border-primary-900/60 bg-black px-2 py-2 text-sm text-primary-200 hover:bg-primary-950/20 disabled:opacity-50"
                  type="button"
                  onClick={() => gotoSearchResult(chatSearchActiveIdx - 1)}
                  disabled={!chatSearchResults?.length}
                  title="Предыдущее совпадение"
                >
                  ↑
                </button>
                <button
                  className="rounded-md border border-primary-900/60 bg-black px-2 py-2 text-sm text-primary-200 hover:bg-primary-950/20 disabled:opacity-50"
                  type="button"
                  onClick={() => gotoSearchResult(chatSearchActiveIdx + 1)}
                  disabled={!chatSearchResults?.length}
                  title="Следующее совпадение"
                >
                  ↓
                </button>
                {chatSearchResults?.length ? (
                  <div className="text-xs text-zinc-400">
                    {chatSearchActiveIdx + 1}/{chatSearchResults.length}
                  </div>
                ) : chatSearchEmpty ? (
                  <div className="text-xs text-zinc-400">нет совпадений</div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <div className="relative overflow-auto p-4 flex-1">
          <div className="sticky top-0 z-20 mb-3 h-[64px] w-full">
            {orderedPins?.length ? (
              <div
                className="h-full w-full overflow-hidden rounded-xl border border-primary-900/60 bg-black/90 p-3 backdrop-blur"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (!orderedPins?.length) return;
                  if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    setPinActiveIdx((i) => (i + 1) % orderedPins.length);
                    return;
                  }
                  if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    setPinActiveIdx((i) => (i - 1 + orderedPins.length) % orderedPins.length);
                  }
                }}
                title="Фокус: ←/→ чтобы листать закреплённые"
              >
                <div className="flex flex-nowrap items-center justify-between gap-2 whitespace-nowrap">
                  <div className="text-xs font-semibold text-primary-200">Закреплённое</div>
                  <div className="flex items-center gap-2">
                    {orderedPins.length > 1 ? (
                      <>
                        <button
                          className="rounded-md border border-primary-900/60 bg-black px-2 py-0.5 text-[11px] text-primary-200 hover:bg-primary-950/20"
                          type="button"
                          onClick={() => setPinActiveIdx((i) => (i - 1 + orderedPins.length) % orderedPins.length)}
                          title="Предыдущее закреплённое"
                        >
                          ←
                        </button>
                        <div className="text-[11px] text-zinc-400">
                          {pinActiveIdx + 1}/{orderedPins.length}
                        </div>
                        <button
                          className="rounded-md border border-primary-900/60 bg-black px-2 py-0.5 text-[11px] text-primary-200 hover:bg-primary-950/20"
                          type="button"
                          onClick={() => setPinActiveIdx((i) => (i + 1) % orderedPins.length)}
                          title="Следующее закреплённое"
                        >
                          →
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>

                {(() => {
                  const p = orderedPins[Math.max(0, Math.min(pinActiveIdx, orderedPins.length - 1))];
                  const msg = p?.message || null;
                  const id = p?.message_id || msg?.message_id;
                  return (
                    <div className="mt-1 flex min-w-0 items-center justify-between gap-2">
                      <button
                        type="button"
                        className="min-w-0 flex-1 truncate text-left text-sm font-medium text-primary-100 hover:underline"
                        onClick={() => (id ? scrollToMessage(id) : null)}
                        title="Перейти к сообщению"
                      >
                        {msg ? summarizeMessageForPin(msg) : 'Сообщение'}
                      </button>
                      {id ? (
                        <button
                          className="shrink-0 whitespace-nowrap text-xs text-zinc-300 hover:underline"
                          type="button"
                          onClick={() => togglePin({ message_id: id })}
                        >
                          Открепить
                        </button>
                      ) : null}
                    </div>
                  );
                })()}
              </div>
            ) : (
              <div className="h-full w-full" />
            )}
          </div>

          {/* Search results no longer render as a panel in chat history */}

          <div className="grid gap-3">
            {messages.map((m) => (
              <MessageBubble
                key={m.message_id}
                m={m}
                me={user.user_id}
                accessToken={accessToken}
                senderUser={userById.get(m.sender_id) || (m.sender_id === user.user_id ? user : otherUser)}
                onAvatarClick={onAvatarClick}
                onReply={(msg) => {
                  setEditing(null);
                  setReplyTo(msg);
                  requestAnimationFrame(() => inputRef.current?.focus());
                }}
                onEdit={(msg) => {
                  setReplyTo(null);
                  setEditing(msg);
                  setText(msg?.text || '');
                  requestAnimationFrame(() => inputRef.current?.focus());
                }}
                onDelete={deleteMessage}
                confirmDelete={confirmDeleteId === m.message_id}
                onRequestDeleteConfirm={(id) => setConfirmDeleteId(id)}
                onCancelDeleteConfirm={() => setConfirmDeleteId(null)}
                onToggleReaction={toggleReaction}
                onShowWhoReacted={showWhoReacted}
                onPin={togglePin}
                isPinned={pinnedIds.has(m.message_id)}
                onScrollToMessage={scrollToMessage}
                setMessageEl={setMessageEl}
              />
            ))}
            <div ref={scrollRef} />
          </div>
        </div>

        {error ? <div className="border-t border-red-700/60 bg-black p-3 text-sm text-red-300">{error}</div> : null}

        <div
          className="border-t border-primary-900/60 p-4"
          onDragOver={(e) => e.preventDefault()}
          onDrop={user.role === 'instructor' ? onDropTemplate : undefined}
        >
          <div className="grid gap-2">
            {replyTo ? (
              <div className="flex items-start justify-between gap-2 rounded-md border border-primary-900/60 bg-black p-3 text-sm">
                <div className="min-w-0">
                  <div className="text-xs text-zinc-400">Ответ на:</div>
                  <div className="mt-1 truncate text-zinc-200">{summarizeMessageForQuote(replyTo)}</div>
                </div>
                <button className="shrink-0 text-xs text-zinc-300 hover:underline" type="button" onClick={() => setReplyTo(null)}>
                  Отмена
                </button>
              </div>
            ) : null}

            {editing ? (
              <div className="flex items-start justify-between gap-2 rounded-md border border-primary-900/60 bg-black p-3 text-sm">
                <div className="min-w-0">
                  <div className="text-xs text-zinc-400">Редактирование:</div>
                  <div className="mt-1 truncate text-zinc-200">{summarizeMessageForQuote(editing)}</div>
                </div>
                <button
                  className="shrink-0 text-xs text-zinc-300 hover:underline"
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setText('');
                  }}
                >
                  Отмена
                </button>
              </div>
            ) : null}

            {blockedAt ? (
              <div className="rounded-md border border-red-700/60 bg-black p-3 text-sm text-red-300">
                Вы заблокированы{user?.blocked_reason ? ` — ${user.blocked_reason}` : ''}
              </div>
            ) : null}
            <textarea
              className={`w-full resize-none rounded-md border border-primary-900/60 bg-black px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 ${user.role === 'instructor' ? 'min-h-24' : 'min-h-16'}`}
              placeholder={user.role === 'instructor' ? 'Введите сообщение или перетащите шаблон сюда…' : 'Введите сообщение…'}
              value={text}
              ref={inputRef}
              onChange={(e) => {
                const v = e.target.value;
                setText(v);
                if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
                emitTyping(Boolean(v.trim()));
                typingTimerRef.current = window.setTimeout(() => emitTyping(false), 1500);
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                if (e.shiftKey) return; // Shift+Enter -> newline
                e.preventDefault(); // Enter -> send
                sendText();
              }}
              disabled={!activeChatId}
            />

            {pendingFiles.length ? (
              <div className="rounded-md border border-primary-900/60 bg-black p-3 text-sm">
                <div className="font-medium text-primary-200">Файлы к отправке:</div>
                <div className="mt-2 grid gap-1">
                  {pendingFiles.map((f, idx) => (
                    <div key={`${f.name}-${idx}`} className="flex items-center justify-between gap-2">
                      <div className="min-w-0 truncate">{f.name}</div>
                      <button
                        className="shrink-0 rounded-md border border-primary-900/60 px-2 py-1 text-xs text-primary-200 hover:bg-primary-950/20"
                        type="button"
                        onClick={() => setPendingFiles((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        Убрать
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <button
                className="rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 disabled:opacity-50"
                type="button"
                onClick={sendText}
                disabled={!activeChatId}
              >
                Отправить
              </button>

              <label className="cursor-pointer rounded-md border border-primary-900/60 bg-black px-4 py-2 text-sm text-primary-200 hover:bg-primary-950/20">
                Файлы
                <input
                  className="hidden"
                  type="file"
                  multiple
                  onChange={(e) => {
                    const list = e.target.files;
                    const files = Array.from(list || []).filter(Boolean);
                    // allow picking same file again later
                    e.target.value = '';
                    if (!files.length) return;

                    // Expected UX: picking files with empty text sends immediately.
                    if (!text.trim()) {
                      sendFilesImmediately(files);
                      return;
                    }

                    // Otherwise attach to the typed message and send via "Отправить".
                    queueFiles(files);
                  }}
                  disabled={!activeChatId}
                />
              </label>

              <button
                className={`rounded-md border border-primary-900/60 bg-black px-4 py-2 text-sm text-primary-200 hover:bg-primary-950/20 disabled:opacity-50 ${isRecording ? 'border-red-700/60 bg-black text-red-300' : ''}`}
                type="button"
                onClick={recordVoice}
                disabled={!activeChatId}
              >
                {isRecording ? 'Стоп' : 'Голос'}
              </button>
            </div>

            {user.role === 'instructor' ? (
              <div className="text-xs text-zinc-400">Подсказка: перетащите шаблон со страницы “Шаблоны” прямо в поле ввода.</div>
            ) : null}
          </div>
        </div>
      </div>

      {user.role === 'instructor' ? (
        <div className="min-w-0 h-full overflow-hidden">
          <TemplatesSidebar onInsert={insertTemplate} />
        </div>
      ) : null}

      {blockedAt && showBlockedOverlay && !blockedOverlayDismissed ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-6 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-red-700/60 bg-black p-6 text-center">
            <div className="flex items-start justify-between gap-3">
              <div className="text-left">
                <div className="text-lg font-semibold text-red-200">Вы заблокированы</div>
                <div className="mt-2 text-sm text-zinc-200">
                  {user?.blocked_reason ? (
                    <>
                      Причина: <span className="font-medium">{user.blocked_reason}</span>
                    </>
                  ) : (
                    'Причина не указана.'
                  )}
                </div>
                <div className="mt-4 text-xs text-zinc-400">Вы не можете отправлять сообщения, голосовые и файлы.</div>
              </div>
              <button
                type="button"
                className="shrink-0 rounded-md border border-primary-900/60 bg-black px-3 py-2 text-sm text-zinc-200 hover:bg-primary-950/20"
                onClick={() => {
                  setBlockedOverlayDismissed(true);
                  setShowBlockedOverlay(false);
                }}
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
