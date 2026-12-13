import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  BarChart3,
  Disc3,
  Heart,
  Loader2,
  Megaphone,
  MessageCircle,
  Mic,
  Radio,
  RefreshCw,
  Search,
  Send,
  Shield,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  deleteAdminAnnouncement,
  deleteDirectChatMessageForAdmin,
  deleteRoomChatMessageForAdmin,
  loadActiveAnnouncements,
  loadActivityFeedForAdmin,
  loadAllDirectChatsForAdmin,
  loadAllRoomChatsForAdmin,
  loadAllUsersForAdmin,
  publishAdminAnnouncement,
} from '../firebase/client';
import type { TranslationDictionary } from '../i18n/translations';
import {
  COSMIC_PALETTES,
  type ActivityEvent,
  type AdminAnnouncement,
  type AnnouncementTone,
  type CosmicPaletteId,
  type DirectChat,
  type DirectChatMessage,
  type ListeningRoom,
  type RoomChatMessage,
  type RoomMessageReactionEmoji,
  type UserProfile,
} from '../types/universe';

interface UnifiedAdminChatThread {
  id: string;
  kind: 'direct' | 'room';
  label: string;
}

interface UnifiedAdminChatMessage {
  id: string;
  threadId: string;
  threadLabel: string;
  kind: 'direct' | 'room';
  displayName: string;
  username?: string;
  avatarAccent: CosmicPaletteId;
  text: string;
  reactions?: Partial<Record<RoomMessageReactionEmoji, string[]>>;
  createdAtMs: number;
}

interface AdminPanelProps {
  open: boolean;
  t: TranslationDictionary;
  onAnnouncementsChanged?: () => void;
  onClose: () => void;
}

function formatRelativeTime(tsMs: number | undefined, t: TranslationDictionary): string {
  if (!tsMs || tsMs <= 0) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - tsMs) / 1000));
  if (diffSec < 60) return t.adminJustNow;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} ${t.adminMinutesAgo}`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} ${t.adminHoursAgo}`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays} ${t.adminDaysAgo}`;
}

export function AdminPanel({
  open,
  t,
  onAnnouncementsChanged,
  onClose,
}: AdminPanelProps) {
  const [tab, setTab] = useState<'users' | 'activity' | 'chats' | 'analytics' | 'announcements'>('users');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [announcements, setAnnouncements] = useState<AdminAnnouncement[]>([]);
  const [chatThreads, setChatThreads] = useState<UnifiedAdminChatThread[]>([]);
  const [chatMessages, setChatMessages] = useState<UnifiedAdminChatMessage[]>([]);
  const [selectedRoomFilter, setSelectedRoomFilter] = useState<string>('all');
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Broadcast announcement composer state
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annTone, setAnnTone] = useState<AnnouncementTone>('info');
  const [publishing, setPublishing] = useState(false);

  const fetchAdminData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [userList, activityList, annList, directChatsRes, roomChatsRes] = await Promise.all([
        loadAllUsersForAdmin(),
        loadActivityFeedForAdmin(),
        loadActiveAnnouncements(),
        loadAllDirectChatsForAdmin().catch(() => ({
          chats: [] as DirectChat[],
          messages: [] as DirectChatMessage[],
        })),
        loadAllRoomChatsForAdmin().catch(() => ({
          rooms: [] as ListeningRoom[],
          messages: [] as RoomChatMessage[],
        })),
      ]);
      setUsers(userList);
      setEvents(activityList);
      setAnnouncements(annList);

      const directLabelById = new Map<string, string>();
      const threads: UnifiedAdminChatThread[] = [];
      for (const chat of directChatsRes.chats) {
        const names = chat.participantIds.map((uid) => {
          const p = chat.participantProfiles[uid];
          if (!p) return uid.slice(0, 6);
          return p.username ? `@${p.username}` : p.displayName;
        });
        const label = names.join(' ↔ ');
        directLabelById.set(chat.id, label);
        threads.push({ id: chat.id, kind: 'direct', label });
      }
      for (const room of roomChatsRes.rooms) {
        threads.push({ id: room.id, kind: 'room', label: `#${room.id}` });
      }

      const unifiedMsgs: UnifiedAdminChatMessage[] = [
        ...directChatsRes.messages.map((m) => ({
          id: m.id,
          threadId: m.chatId,
          threadLabel: directLabelById.get(m.chatId) ?? m.chatId,
          kind: 'direct' as const,
          displayName: m.senderName,
          username: m.senderUsername || undefined,
          avatarAccent: m.avatarAccent,
          text: m.text,
          reactions: m.reactions,
          createdAtMs: m.createdAtMs,
        })),
        ...roomChatsRes.messages.map((m) => ({
          id: m.id,
          threadId: m.roomId,
          threadLabel: `#${m.roomId}`,
          kind: 'room' as const,
          displayName: m.displayName,
          avatarAccent: m.avatarAccent,
          text: m.text,
          reactions: m.reactions,
          createdAtMs: m.createdAtMs,
        })),
      ].sort((a, b) => b.createdAtMs - a.createdAtMs);

      setChatThreads(threads);
      setChatMessages(unifiedMsgs);
    } catch (err) {
      console.error('Failed to load admin dashboard:', err);
      setError(t.adminLoadError);
    } finally {
      setLoading(false);
    }
  }, [t.adminLoadError]);

  useEffect(() => {
    if (!open) return;
    void fetchAdminData();
  }, [open, fetchAdminData]);

  const handlePublishAnnouncement = async (e: FormEvent) => {
    e.preventDefault();
    const title = annTitle.trim();
    const message = annMessage.trim();
    if (!title || !message) return;

    setPublishing(true);
    setError(null);
    try {
      const created = await publishAdminAnnouncement({
        title,
        message,
        tone: annTone,
      });
      setAnnouncements((prev) => [created, ...prev]);
      setAnnTitle('');
      setAnnMessage('');
      onAnnouncementsChanged?.();
    } catch (err) {
      console.error('Failed to publish announcement:', err);
      setError(t.adminLoadError);
    } finally {
      setPublishing(false);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    try {
      await deleteAdminAnnouncement(id);
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
      onAnnouncementsChanged?.();
    } catch (err) {
      console.error('Failed to delete announcement:', err);
      setError(t.adminLoadError);
    }
  };

  const handleDeleteChatMessage = async (msg: UnifiedAdminChatMessage) => {
    try {
      if (msg.kind === 'direct') {
        await deleteDirectChatMessageForAdmin(msg.threadId, msg.id);
      } else {
        await deleteRoomChatMessageForAdmin(msg.threadId, msg.id);
      }
      setChatMessages((prev) =>
        prev.filter((m) => !(m.threadId === msg.threadId && m.id === msg.id)),
      );
    } catch (err) {
      console.error('Failed to delete chat message:', err);
      setError(t.adminLoadError);
    }
  };

  const queryText = filter.trim().toLowerCase();

  const filteredChatMessages = useMemo(() => {
    return chatMessages.filter((msg) => {
      if (selectedRoomFilter !== 'all' && msg.threadId !== selectedRoomFilter) {
        return false;
      }
      if (!queryText) return true;
      const haystack = `${msg.threadLabel} ${msg.displayName} ${msg.username || ''} ${msg.text}`.toLowerCase();
      return haystack.includes(queryText);
    });
  }, [chatMessages, selectedRoomFilter, queryText]);

  const filteredUsers = useMemo(() => {
    if (!queryText) return users;
    return users.filter((u) => {
      const haystack = [
        u.displayName,
        u.username || '',
        u.email || '',
        u.currentTrackTitle || '',
        u.currentTrackArtist || '',
        u.lastAction || '',
        u.language,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(queryText);
    });
  }, [users, queryText]);

  const filteredEvents = useMemo(() => {
    if (!queryText) return events;
    return events.filter((ev) => {
      const haystack = [
        ev.displayName,
        ev.userEmail,
        ev.detail,
        t.adminActions[ev.actionType] || ev.actionType,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(queryText);
    });
  }, [events, queryText, t.adminActions]);

  // Real analytics derived strictly from Firestore events & users
  const topTracks = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ev of events) {
      if (ev.actionType !== 'play_track') continue;
      const label = ev.detail.trim();
      if (!label) continue;
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, plays]) => ({ name, plays }));
  }, [events]);

  const dailyActivity = useMemo(() => {
    const dayMs = 24 * 60 * 60 * 1000;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const startOfToday = today.getTime();

    const buckets: Array<{ label: string; count: number; start: number; end: number }> = [];
    for (let offset = 6; offset >= 0; offset--) {
      const start = startOfToday - offset * dayMs;
      const end = start + dayMs;
      const d = new Date(start);
      const label = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
      buckets.push({ label, count: 0, start, end });
    }

    for (const ev of events) {
      if (!ev.createdAtMs) continue;
      for (const b of buckets) {
        if (ev.createdAtMs >= b.start && ev.createdAtMs < b.end) {
          b.count += 1;
          break;
        }
      }
    }
    return buckets;
  }, [events]);

  const languageStats = useMemo(() => {
    const counts = { uz: 0, ru: 0, en: 0 };
    for (const u of users) {
      if (u.language === 'ru') counts.ru += 1;
      else if (u.language === 'en') counts.en += 1;
      else counts.uz += 1;
    }
    return counts;
  }, [users]);

  const nowMs = Date.now();
  const activeNowCount = useMemo(
    () =>
      users.filter((u) => u.lastActiveAtMs && nowMs - u.lastActiveAtMs < 5 * 60 * 1000)
        .length,
    [users, nowMs],
  );
  const listeningCount = useMemo(
    () =>
      users.filter(
        (u) =>
          (u.activityStatus === 'listening' || u.activityStatus === 'mic') &&
          u.lastActiveAtMs &&
          nowMs - u.lastActiveAtMs < 15 * 60 * 1000,
      ).length,
    [users, nowMs],
  );

  if (!open) return null;

  const maxTrackPlays = Math.max(1, topTracks[0]?.plays ?? 1);
  const maxDayCount = Math.max(1, ...dailyActivity.map((d) => d.count));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.adminTitle}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060f]/75 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#080c18]/98 text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/15 text-amber-300">
              <Shield className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-semibold text-white">
                {t.adminTitle}
              </h2>
              <p className="truncate text-xs text-slate-400">{t.adminSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchAdminData()}
              disabled={loading}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/14 bg-white/6 px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/30 hover:bg-white/12 hover:text-white disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">{t.adminRefresh}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-2.5 border-b border-white/10 px-5 py-3.5">
          <div className="rounded-xl border border-white/10 bg-[#0d1326] px-3.5 py-2.5">
            <p className="text-[11px] text-slate-400 truncate">{t.adminTotalUsers}</p>
            <p className="mt-1 font-mono-tabular text-lg font-semibold text-white">
              {users.length}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#0d1326] px-3.5 py-2.5">
            <p className="text-[11px] text-slate-400 truncate">{t.adminActiveNow}</p>
            <p className="mt-1 font-mono-tabular text-lg font-semibold text-emerald-300">
              {activeNowCount}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#0d1326] px-3.5 py-2.5">
            <p className="text-[11px] text-slate-400 truncate">{t.adminListeningNow}</p>
            <p className="mt-1 font-mono-tabular text-lg font-semibold text-indigo-300">
              {listeningCount}
            </p>
          </div>
        </div>

        {/* Tabs & Search */}
        <div className="flex flex-col gap-2.5 border-b border-white/10 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1 overflow-x-auto">
            <button
              type="button"
              onClick={() => setTab('users')}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'users'
                  ? 'bg-white text-slate-950'
                  : 'bg-white/6 text-slate-300 hover:bg-white/12 hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>{t.adminUsersTab}</span>
              <span className="font-mono-tabular opacity-75">({users.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('activity')}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'activity'
                  ? 'bg-white text-slate-950'
                  : 'bg-white/6 text-slate-300 hover:bg-white/12 hover:text-white'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              <span>{t.adminActivityTab}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('chats')}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'chats'
                  ? 'bg-white text-slate-950'
                  : 'bg-white/6 text-slate-300 hover:bg-white/12 hover:text-white'
              }`}
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>{t.adminChatsTab}</span>
              {chatMessages.length > 0 && (
                <span className="font-mono-tabular opacity-75">({chatMessages.length})</span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setTab('analytics')}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'analytics'
                  ? 'bg-white text-slate-950'
                  : 'bg-white/6 text-slate-300 hover:bg-white/12 hover:text-white'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>{t.adminAnalyticsTab}</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('announcements')}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                tab === 'announcements'
                  ? 'bg-white text-slate-950'
                  : 'bg-white/6 text-slate-300 hover:bg-white/12 hover:text-white'
              }`}
            >
              <Megaphone className="h-3.5 w-3.5" />
              <span>{t.adminAnnouncementsTab}</span>
              {announcements.length > 0 && (
                <span className="font-mono-tabular opacity-75">({announcements.length})</span>
              )}
            </button>
          </div>

          {(tab === 'users' || tab === 'activity' || tab === 'chats') && (
            <div className="relative flex-1 sm:max-w-[210px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder={t.adminSearchPlaceholder}
                className="h-9 w-full rounded-xl border border-white/14 bg-[#0d1326] pl-8 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-white/35 focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Body */}
        <div className="cosmic-scroll flex-1 overflow-y-auto px-5 py-3.5">
          {error && (
            <div
              role="alert"
              className="mb-3 rounded-xl border border-rose-400/35 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-100"
            >
              {error}
            </div>
          )}

          {loading && users.length === 0 && events.length === 0 ? (
            <div className="flex items-center justify-center py-12 text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : tab === 'users' ? (
            filteredUsers.length === 0 ? (
              <p className="py-12 text-center text-xs text-slate-400">
                {t.adminNoUsers}
              </p>
            ) : (
              <div className="space-y-2.5">
                {filteredUsers.map((u) => {
                  const swatch = COSMIC_PALETTES[u.avatarAccent]?.swatch ?? '#9b7cff';
                  const isRecentlyActive =
                    Boolean(u.lastActiveAtMs) &&
                    nowMs - (u.lastActiveAtMs ?? 0) < 5 * 60 * 1000;
                  const status = u.activityStatus ?? 'idle';
                  const statusText =
                    status === 'listening'
                      ? t.adminStatusListening
                      : status === 'mic'
                        ? t.adminStatusMic
                        : t.adminStatusIdle;

                  return (
                    <div
                      key={u.uid}
                      className="rounded-xl border border-white/10 bg-[#0d1326]/90 p-3.5 transition-colors hover:border-white/20"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/15 text-sm font-display font-bold text-white"
                            style={{ backgroundColor: `${swatch}33` }}
                          >
                            {u.photoUrl ? (
                              <img
                                src={u.photoUrl}
                                alt={u.displayName}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span>{u.displayName.slice(0, 1).toUpperCase()}</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-semibold text-white">
                                {u.displayName}
                              </p>
                              {u.username && (
                                <span className="truncate font-mono-tabular text-[11px] text-emerald-300/90">
                                  @{u.username}
                                </span>
                              )}
                              <span className="font-mono-tabular text-[11px] uppercase text-slate-400 shrink-0">
                                {u.language}
                              </span>
                            </div>
                            <p className="truncate text-xs text-slate-400">
                              {u.email || u.uid}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1 shrink-0 text-right">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                              status === 'listening' && isRecentlyActive
                                ? 'text-emerald-300'
                                : status === 'mic' && isRecentlyActive
                                  ? 'text-cyan-300'
                                  : isRecentlyActive
                                    ? 'text-slate-200'
                                    : 'text-slate-400'
                            }`}
                          >
                            {status === 'listening' ? (
                              <Disc3 className="h-3.5 w-3.5" />
                            ) : status === 'mic' ? (
                              <Mic className="h-3.5 w-3.5" />
                            ) : (
                              <Radio className="h-3.5 w-3.5" />
                            )}
                            <span>{statusText}</span>
                          </span>
                          <span className="font-mono-tabular text-[11px] text-slate-500">
                            {formatRelativeTime(u.lastActiveAtMs, t)}
                          </span>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/8 pt-2.5 text-xs text-slate-300">
                        <div className="min-w-0 flex-1 truncate">
                          {u.currentTrackTitle ? (
                            <span>
                              <span className="text-slate-500">{t.adminCurrentTrack}: </span>
                              <span className="font-medium text-white">
                                {u.currentTrackTitle}
                              </span>
                              {u.currentTrackArtist ? (
                                <span className="text-slate-400">
                                  {' '}
                                  — {u.currentTrackArtist}
                                </span>
                              ) : null}
                            </span>
                          ) : u.lastAction ? (
                            <span>
                              <span className="text-slate-500">{t.adminLastAction}: </span>
                              <span>{u.lastAction}</span>
                            </span>
                          ) : (
                            <span className="text-slate-500">
                              {t.cameraViews[u.cameraView]}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-3 shrink-0 text-[11px] text-slate-400">
                          <span>{t.cameraViews[u.cameraView]}</span>
                          <span className="inline-flex items-center gap-1 font-mono-tabular">
                            <Heart className="h-3 w-3 text-rose-400 fill-current" />
                            {u.favoritesCount ?? 0}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : tab === 'activity' ? (
            filteredEvents.length === 0 ? (
              <p className="py-12 text-center text-xs text-slate-400">
                {t.adminNoActivity}
              </p>
            ) : (
              <div className="space-y-2">
                {filteredEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-white/8 bg-[#0d1326]/85 px-3.5 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                        <span className="font-semibold text-white">{ev.displayName}</span>
                        <span className="text-slate-500 truncate">{ev.userEmail}</span>
                        <span aria-hidden="true" className="text-slate-600">·</span>
                        <span className="text-[11px] font-medium text-indigo-300">
                          {t.adminActions[ev.actionType] ?? ev.actionType}
                        </span>
                      </div>
                      {ev.detail && (
                        <p className="mt-1 truncate text-xs text-slate-300">{ev.detail}</p>
                      )}
                    </div>
                    <span className="font-mono-tabular text-[11px] text-slate-500 shrink-0">
                      {formatRelativeTime(ev.createdAtMs, t)}
                    </span>
                  </div>
                ))}
              </div>
            )
          ) : tab === 'analytics' ? (
            <div className="space-y-5">
              {/* TOP-10 Played Songs */}
              <section>
                <h3 className="text-xs font-semibold text-slate-200">{t.adminTopTracksTitle}</h3>
                {topTracks.length === 0 ? (
                  <p className="mt-3 rounded-xl border border-white/8 bg-[#0d1326]/80 py-6 text-center text-xs text-slate-400">
                    {t.adminNoTrackStats}
                  </p>
                ) : (
                  <div className="mt-2.5 space-y-2 rounded-xl border border-white/10 bg-[#0d1326]/85 p-3.5">
                    {topTracks.map((item, idx) => (
                      <div key={item.name} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate text-slate-200">
                            <span className="font-mono-tabular text-slate-500 mr-2">
                              {String(idx + 1).padStart(2, '0')}.
                            </span>
                            {item.name}
                          </span>
                          <span className="font-mono-tabular text-[11px] text-indigo-300 shrink-0">
                            {item.plays} {t.adminPlaysSuffix}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/8">
                          <div
                            className="h-full rounded-full bg-indigo-400/85 transition-all"
                            style={{ width: `${Math.max(8, (item.plays / maxTrackPlays) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* 7-Day Daily Activity Chart + Language Breakdown */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <section className="rounded-xl border border-white/10 bg-[#0d1326]/85 p-3.5">
                  <h3 className="text-xs font-semibold text-slate-200">
                    {t.adminDailyActivityTitle}
                  </h3>
                  <div className="mt-4 flex h-28 items-end justify-between gap-2">
                    {dailyActivity.map((day) => (
                      <div key={day.label} className="flex flex-1 flex-col items-center gap-1.5">
                        <span className="font-mono-tabular text-[10px] text-slate-400">
                          {day.count}
                        </span>
                        <div className="flex h-16 w-full items-end justify-center">
                          <div
                            className="w-full max-w-[24px] rounded-t-md bg-emerald-400/75 transition-all"
                            style={{
                              height: `${day.count > 0 ? Math.max(12, (day.count / maxDayCount) * 100) : 4}%`,
                            }}
                          />
                        </div>
                        <span className="font-mono-tabular text-[10px] text-slate-500">
                          {day.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="rounded-xl border border-white/10 bg-[#0d1326]/85 p-3.5">
                  <h3 className="text-xs font-semibold text-slate-200">
                    {t.adminLanguageBreakdown}
                  </h3>
                  <div className="mt-4 space-y-3">
                    {(
                      [
                        ['O\'zbekcha (UZ)', languageStats.uz, 'bg-indigo-400'],
                        ['Русский (RU)', languageStats.ru, 'bg-cyan-400'],
                        ['English (EN)', languageStats.en, 'bg-amber-400'],
                      ] as const
                    ).map(([label, count, barColor]) => {
                      const pct = users.length > 0 ? Math.round((count / users.length) * 100) : 0;
                      return (
                        <div key={label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-300">{label}</span>
                            <span className="font-mono-tabular text-slate-400">
                              {count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/8">
                            <div
                              className={`h-full rounded-full ${barColor}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            </div>
          ) : tab === 'announcements' ? (
            <div className="space-y-5">
              {/* Broadcast Composer */}
              <form
                onSubmit={(e) => void handlePublishAnnouncement(e)}
                className="rounded-xl border border-white/10 bg-[#0d1326]/90 p-4 space-y-3"
              >
                <h3 className="text-xs font-semibold text-white">{t.adminBroadcastTitle}</h3>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder={t.adminBroadcastTitlePlaceholder}
                  className="h-9 w-full rounded-xl border border-white/15 bg-[#070a14] px-3 text-xs text-white placeholder:text-slate-500 focus:border-white/40 focus:outline-none"
                />
                <textarea
                  required
                  rows={2}
                  maxLength={280}
                  value={annMessage}
                  onChange={(e) => setAnnMessage(e.target.value)}
                  placeholder={t.adminBroadcastMessagePlaceholder}
                  className="w-full rounded-xl border border-white/15 bg-[#070a14] px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-white/40 focus:outline-none resize-none"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-400">
                      {t.adminBroadcastToneLabel}:
                    </span>
                    {(['info', 'highlight', 'alert'] as AnnouncementTone[]).map((tone) => (
                      <button
                        key={tone}
                        type="button"
                        onClick={() => setAnnTone(tone)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                          annTone === tone
                            ? 'bg-white text-slate-950'
                            : 'bg-white/8 text-slate-300 hover:bg-white/15'
                        }`}
                      >
                        {t.adminBroadcastTones[tone]}
                      </button>
                    ))}
                  </div>

                  <button
                    type="submit"
                    disabled={publishing || !annTitle.trim() || !annMessage.trim()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-slate-200 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                  >
                    {publishing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {publishing ? t.adminBroadcastPublishing : t.adminBroadcastPublish}
                    </span>
                  </button>
                </div>
              </form>

              {/* Active Announcements List */}
              <section>
                <h3 className="text-xs font-semibold text-slate-300">
                  {t.adminBroadcastActiveList}
                </h3>
                {announcements.length === 0 ? (
                  <p className="mt-2 rounded-xl border border-white/8 bg-[#0d1326]/70 py-6 text-center text-xs text-slate-400">
                    {t.adminBroadcastEmpty}
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {announcements.map((ann) => (
                      <div
                        key={ann.id}
                        className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-[#0d1326]/90 px-3.5 py-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-semibold text-white">{ann.title}</span>
                            <span aria-hidden="true" className="text-slate-600">·</span>
                            <span className="text-[11px] text-slate-400">
                              {t.adminBroadcastTones[ann.tone]}
                            </span>
                            <span aria-hidden="true" className="text-slate-600">·</span>
                            <span className="font-mono-tabular text-[11px] text-slate-500">
                              {formatRelativeTime(ann.createdAtMs, t)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-slate-300">{ann.message}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteAnnouncement(ann.id)}
                          aria-label={t.adminBroadcastDelete}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : null}

          {tab === 'chats' && (
            <div className="space-y-3">
              {/* Chat Thread Filter Strip */}
              {chatThreads.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedRoomFilter('all')}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      selectedRoomFilter === 'all'
                        ? 'bg-white text-slate-950'
                        : 'border border-white/12 bg-white/5 text-slate-300 hover:text-white'
                    }`}
                  >
                    {t.adminChatsAllRooms} ({chatMessages.length})
                  </button>
                  {chatThreads.map((thread) => {
                    const count = chatMessages.filter((m) => m.threadId === thread.id).length;
                    return (
                      <button
                        key={thread.id}
                        type="button"
                        onClick={() => setSelectedRoomFilter(thread.id)}
                        className={`rounded-lg px-2.5 py-1 font-mono-tabular text-[11px] font-medium transition-colors cursor-pointer ${
                          selectedRoomFilter === thread.id
                            ? 'bg-emerald-400 text-slate-950'
                            : 'border border-white/12 bg-white/5 text-slate-300 hover:text-white'
                        }`}
                      >
                        {thread.label} ({count})
                      </button>
                    );
                  })}
                </div>
              )}

              {filteredChatMessages.length === 0 ? (
                <p className="rounded-xl border border-white/8 bg-[#0d1326]/70 py-10 text-center text-xs text-slate-400">
                  {t.adminChatsEmpty}
                </p>
              ) : (
                <div className="space-y-2">
                  {filteredChatMessages.map((msg) => {
                    const accent = COSMIC_PALETTES[msg.avatarAccent]?.swatch ?? '#9b7cff';
                    const reactionEntries = Object.entries(msg.reactions ?? {}).filter(
                      ([, uids]) => Array.isArray(uids) && uids.length > 0,
                    );
                    return (
                      <div
                        key={`${msg.threadId}_${msg.id}`}
                        className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-[#0d1326]/90 px-3.5 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className="h-2 w-2 rounded-full shrink-0"
                              style={{ backgroundColor: accent }}
                            />
                            <span className="font-semibold text-white">{msg.displayName}</span>
                            {msg.username && (
                              <span className="font-mono-tabular text-[11px] text-slate-400">
                                @{msg.username}
                              </span>
                            )}
                            <span className="rounded-md border border-emerald-400/25 bg-emerald-500/12 px-1.5 py-0.5 font-mono-tabular text-[10px] font-medium text-emerald-200">
                              {msg.threadLabel}
                            </span>
                            <span className="font-mono-tabular text-[11px] text-slate-500">
                              {formatRelativeTime(msg.createdAtMs, t)}
                            </span>
                          </div>
                          <p className="mt-1 break-words text-xs leading-relaxed text-slate-200">
                            {msg.text}
                          </p>
                          {reactionEntries.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {reactionEntries.map(([emoji, uids]) => (
                                <span
                                  key={emoji}
                                  className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-300"
                                >
                                  <span>{emoji}</span>
                                  <span className="font-mono-tabular">{uids?.length ?? 0}</span>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteChatMessage(msg)}
                          aria-label={t.adminChatsDeleteMsg}
                          title={t.adminChatsDeleteMsg}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
