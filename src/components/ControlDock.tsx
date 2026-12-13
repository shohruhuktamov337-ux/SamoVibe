import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Captions,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  Download,
  FolderPlus,
  Heart,
  Link2,
  ListMusic,
  Loader2,
  LogOut,
  Maximize2,
  Megaphone,
  MessageCircle,
  Mic,
  MicOff,
  Minimize2,
  Moon,
  Music2,
  Pause,
  Play,
  Plus,
  Radio,
  Repeat,
  Search,
  Shield,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { TranslationDictionary } from '../i18n/translations';
import {
  COSMIC_PALETTES,
  type AdminAnnouncement,
  type AppLanguage,
  type CameraViewId,
  type ChatBackgroundId,
  type CosmicPaletteId,
  type CosmicTrack,
  type ListeningHistoryItem,
  type ListeningRoom,
  type RoomChatMessage,
  type RoomMessageReactionEmoji,
  type RoomReactionEmoji,
  type SearchTrackItem,
  type UserPlaylist,
  type UserProfile,
} from '../types/universe';
import { RoomChatBox } from './RoomChatBox';

interface ControlDockProps {
  tracks: CosmicTrack[];
  favorites: CosmicTrack[];
  playlists: UserPlaylist[];
  history: ListeningHistoryItem[];
  currentTrack: CosmicTrack | null;
  isPlaying: boolean;
  isMicActive: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isRepeat: boolean;
  isShuffle: boolean;
  cameraView: CameraViewId;
  planetFocusIndex: number;
  paletteId: CosmicPaletteId;
  autoPalette: boolean;
  lyricsEnabled: boolean;
  hasLyrics: boolean;
  activeLyricText: string | null;
  nextLyricText: string | null;
  lyricNudgeSeconds: number;
  onAdjustLyricNudge: (deltaOrReset: number | 'reset') => void;
  isFullscreen: boolean;
  dockCollapsed: boolean;
  errorMessage: string | null;
  language: AppLanguage;
  t: TranslationDictionary;
  userProfile: UserProfile | null;
  isSignedIn: boolean;
  isAdmin: boolean;
  hasActiveFx: boolean;
  sleepSecondsLeft: number | null;
  activeRoom: ListeningRoom | null;
  isRoomHost: boolean;
  currentUserId: string | null;
  roomMessages: RoomChatMessage[];
  roomChatSending: boolean;
  chatBg: ChatBackgroundId;
  activeAnnouncement: AdminAnnouncement | null;
  onDismissAnnouncement: (id: string) => void;
  onOpenStudio: () => void;
  onOpenRoom: () => void;
  onLeaveRoom: () => void;
  onSendReaction: (emoji: RoomReactionEmoji) => void;
  onSendRoomMessage: (text: string) => Promise<void> | void;
  onToggleRoomMessageReaction: (
    message: RoomChatMessage,
    emoji: RoomMessageReactionEmoji,
  ) => void;
  onChangeChatBg: (bg: ChatBackgroundId) => void;
  onCreatePlaylist: (name: string, palette: CosmicPaletteId, planetIndex: number) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onAddCurrentToPlaylist: (playlistId: string) => void;
  onPlayPlaylist: (playlist: UserPlaylist) => void;
  onClearHistory: () => void;
  onOpenProfile: () => void;
  onOpenAdmin: () => void;
  onSearchQuery?: (query: string) => void;
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onSelectTrack: (track: CosmicTrack) => void;
  onRemoveTrack: (trackId: string) => void;
  onToggleFavorite: (track: CosmicTrack) => void;
  onPlaySearchResult: (item: SearchTrackItem) => void;
  onSeek: (seconds: number) => void;
  onVolumeChange: (value: number) => void;
  onToggleMute: () => void;
  onToggleRepeat: () => void;
  onToggleShuffle: () => void;
  onToggleMic: () => void;
  onUploadFiles: (files: FileList) => void;
  onAddUrlTrack: (url: string, title: string) => void;
  onDownloadTrack: (target: { title: string; artist?: string; url?: string }) => void;
  onChangeCameraView: (view: CameraViewId) => void;
  onChangePalette: (palette: CosmicPaletteId) => void;
  onToggleAutoPalette: () => void;
  onToggleLyrics: () => void;
  onToggleFullscreen: () => void;
  onToggleDock: () => void;
  onClearError: () => void;
}

const CAMERA_VIEW_IDS: CameraViewId[] = ['galaxy', 'planet', 'core', 'voyage'];
const PALETTE_LIST = Object.values(COSMIC_PALETTES);

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function TrackThumbnail({ src, alt }: { src?: string; alt: string }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-slate-300">
        <Music2 className="h-4 w-4" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-9 w-9 shrink-0 rounded-lg object-cover bg-white/10"
    />
  );
}

export function ControlDock({
  tracks,
  favorites,
  playlists,
  history,
  currentTrack,
  isPlaying,
  isMicActive,
  currentTime,
  duration,
  volume,
  isMuted,
  isRepeat,
  isShuffle,
  cameraView,
  planetFocusIndex,
  paletteId,
  autoPalette,
  lyricsEnabled,
  hasLyrics,
  activeLyricText,
  nextLyricText,
  lyricNudgeSeconds,
  onAdjustLyricNudge,
  isFullscreen,
  dockCollapsed,
  errorMessage,
  language,
  t,
  userProfile,
  isSignedIn,
  isAdmin,
  hasActiveFx,
  sleepSecondsLeft,
  activeRoom,
  isRoomHost,
  currentUserId,
  roomMessages,
  roomChatSending,
  chatBg,
  activeAnnouncement,
  onDismissAnnouncement,
  onOpenStudio,
  onOpenRoom,
  onLeaveRoom,
  onSendReaction,
  onSendRoomMessage,
  onToggleRoomMessageReaction,
  onChangeChatBg,
  onCreatePlaylist,
  onDeletePlaylist,
  onAddCurrentToPlaylist,
  onPlayPlaylist,
  onClearHistory,
  onOpenProfile,
  onOpenAdmin,
  onSearchQuery,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  onSelectTrack,
  onRemoveTrack,
  onToggleFavorite,
  onPlaySearchResult,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleRepeat,
  onToggleShuffle,
  onToggleMic,
  onUploadFiles,
  onAddUrlTrack,
  onDownloadTrack,
  onChangeCameraView,
  onChangePalette,
  onToggleAutoPalette,
  onToggleLyrics,
  onToggleFullscreen,
  onToggleDock,
  onClearError,
}: ControlDockProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [playlistOpen, setPlaylistOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'queue' | 'favorites' | 'playlists' | 'history'>('queue');
  const [urlFormOpen, setUrlFormOpen] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [urlTitle, setUrlTitle] = useState('');
  const [plFormOpen, setPlFormOpen] = useState(false);
  const [plName, setPlName] = useState('');
  const [plPalette, setPlPalette] = useState<CosmicPaletteId>('somoni');
  const [plPlanet, setPlPlanet] = useState<number>(0);
  const [roomCopied, setRoomCopied] = useState(false);
  const [roomChatOpen, setRoomChatOpen] = useState(false);
  const [lastSeenChatCount, setLastSeenChatCount] = useState(0);
  const [avatarPhotoFailed, setAvatarPhotoFailed] = useState(false);

  useEffect(() => {
    if (!activeRoom) {
      setRoomChatOpen(false);
      setLastSeenChatCount(0);
    }
  }, [activeRoom]);

  useEffect(() => {
    if (roomChatOpen) {
      setLastSeenChatCount(roomMessages.length);
    }
  }, [roomChatOpen, roomMessages.length]);

  const unreadChatCount = roomChatOpen
    ? 0
    : Math.max(0, roomMessages.length - lastSeenChatCount);

  // Collapsible YouTube-style song search state
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchTrackItem[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    setAvatarPhotoFailed(false);
  }, [userProfile?.photoUrl]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
        setSearchExpanded(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    if (searchExpanded) {
      const id = requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
      return () => cancelAnimationFrame(id);
    }
  }, [searchExpanded]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) {
      onUploadFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleUrlSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    onAddUrlTrack(trimmed, urlTitle.trim());
    setUrlInput('');
    setUrlTitle('');
    setUrlFormOpen(false);
  };

  const handleCreatePlaylistSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = plName.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed, plPalette, plPlanet);
    setPlName('');
    setPlFormOpen(false);
  };

  const handleCopyRoomInvite = async () => {
    if (!activeRoom) return;
    const url = new URL(window.location.href);
    url.searchParams.set('room', activeRoom.id);
    try {
      await navigator.clipboard.writeText(url.toString());
      setRoomCopied(true);
      window.setTimeout(() => setRoomCopied(false), 1800);
    } catch {
      setRoomCopied(false);
    }
  };

  const RECOMMENDED_QUERIES =
    language === 'ru'
      ? ['Мияги', 'Konsta', 'Скриптонит', 'Tarkan', 'Sweater Weather', 'BTS']
      : language === 'en'
        ? ['Sweater Weather', 'Konsta', 'Miyagi', 'Tarkan', 'BTS', 'Munisa Rizayeva']
        : ['Konsta', 'Munisa Rizayeva', 'Мияги', 'Tarkan', 'Sweater Weather', 'BTS'];

  const performSearch = async (query: string) => {
    const q = query.trim();
    if (!q) return;

    setIsSearching(true);
    setSearchError(null);
    setSearchOpen(true);

    try {
      const resp = await fetch(
        `/api/music/search?q=${encodeURIComponent(q)}&lang=${encodeURIComponent(language)}`,
      );
      if (!resp.ok) {
        throw new Error('Search failed');
      }
      const data = (await resp.json()) as { tracks?: SearchTrackItem[] };
      const list = Array.isArray(data.tracks) ? data.tracks : [];
      setSearchResults(list);
      if (list.length === 0) {
        setSearchError(t.searchNoResults);
      }
    } catch {
      setSearchError(t.searchError);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearchSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      onSearchQuery?.(trimmed);
    }
    await performSearch(searchQuery);
  };

  const activeTitle = isMicActive
    ? t.liveMicTitle
    : currentTrack?.title ?? t.noTrackSelected;

  const activeArtist = isMicActive
    ? t.liveMicSubtitle
    : currentTrack?.source === 'file'
      ? t.personalAudioFile
      : currentTrack?.source === 'url'
        ? t.externalLinkArtist
        : currentTrack?.artist ?? t.noTrackSubtitle;

  const profileAccent =
    COSMIC_PALETTES[userProfile?.avatarAccent ?? 'somoni']?.swatch ?? '#9b7cff';
  const profileDisplay = userProfile?.displayName || t.profileButton;

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,video/*,.mp3,.wav,.flac,.ogg,.oga,.m4a,.m4b,.aac,.opus,.webm,.mp4,.mov,.3gp,.amr,.wma,.aiff,.aif,.mpeg,.mpga,.caf"
        multiple
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Compact Top-Left Listening Room HUD (narrow so it never overlaps Search) */}
      {activeRoom && !dockCollapsed && (
        <div className="fixed top-3.5 left-4 z-20 flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-[#080f18]/92 px-2.5 py-1.5 text-xs text-white shadow-xl">
          <button
            type="button"
            onClick={onOpenRoom}
            title={isRoomHost ? t.roomHostBadge : t.roomListenerBadge}
            className="inline-flex items-center gap-1.5 font-mono-tabular font-semibold text-emerald-200 hover:text-white cursor-pointer whitespace-nowrap"
          >
            <Radio className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <span>#{activeRoom.id}</span>
          </button>
          <div className="flex items-center gap-1 border-l border-white/12 pl-1.5">
            <button
              type="button"
              onClick={() => setRoomChatOpen((v) => !v)}
              aria-label={t.roomChatTitle}
              title={t.roomChatTitle}
              className={`inline-flex h-6 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                roomChatOpen
                  ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{t.roomChatButton}</span>
              {unreadChatCount > 0 && (
                <span className="ml-0.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-md bg-emerald-400 px-1 font-mono-tabular text-[10px] font-bold text-slate-950">
                  {unreadChatCount > 9 ? '9+' : unreadChatCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyRoomInvite()}
              title={t.roomCopyInvite}
              className="flex h-6 w-6 items-center justify-center rounded-md text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
            >
              {roomCopied ? <Check className="h-3.5 w-3.5 text-emerald-300" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onLeaveRoom}
              title={t.roomLeave}
              className="flex h-6 w-6 items-center justify-center rounded-md text-slate-300 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Floating Bottom-Right Live Room Chat (never overlaps Player or Top Search) */}
      {activeRoom && roomChatOpen && (
        <aside
          aria-label={t.roomChatTitle}
          className="fixed bottom-4 right-4 z-30 flex max-h-[calc(100vh-5.5rem)] w-[min(352px,calc(100vw-2rem))] flex-col rounded-2xl border border-emerald-400/30 bg-[#080d1a]/94 p-3.5 text-white shadow-2xl backdrop-blur-md"
        >
          <div className="mb-2 flex shrink-0 items-center justify-between gap-2 border-b border-white/10 pb-2">
            <div className="flex items-center gap-1.5 min-w-0 text-xs font-semibold text-white">
              <MessageCircle className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
              <span className="truncate">{t.roomChatTitle}</span>
              <span className="font-mono-tabular text-[11px] font-normal text-emerald-300/80">
                #{activeRoom.id}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {(['✨', '🔥', '💜', '🪐', '🎵'] as RoomReactionEmoji[]).map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onSendReaction(emoji)}
                  title={t.roomReactionsLabel}
                  className="flex h-6 w-6 items-center justify-center rounded-md text-xs transition-transform hover:scale-115 hover:bg-white/10 active:scale-95 cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setRoomChatOpen(false)}
                aria-label={t.close}
                className="ml-0.5 flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <RoomChatBox
            messages={roomMessages}
            currentUserId={currentUserId}
            sending={roomChatSending}
            chatBg={chatBg}
            t={t}
            onChangeChatBg={onChangeChatBg}
            onSendMessage={onSendRoomMessage}
            onToggleMessageReaction={onToggleRoomMessageReaction}
            compact
          />
        </aside>
      )}

      {/* Dismissible Admin Broadcast Announcement Banner */}
      {activeAnnouncement && !dockCollapsed && (
        <div
          role="status"
          className={`fixed top-16 left-1/2 z-20 flex w-[min(460px,calc(100vw-2rem))] -translate-x-1/2 items-start justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs shadow-2xl ${
            activeAnnouncement.tone === 'alert'
              ? 'border-rose-400/40 bg-[#1a0c14]/94 text-rose-100'
              : activeAnnouncement.tone === 'highlight'
                ? 'border-amber-400/40 bg-[#1a1408]/94 text-amber-100'
                : 'border-indigo-400/35 bg-[#0a1024]/94 text-slate-100'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <Megaphone className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-85" />
            <div className="min-w-0">
              <p className="font-semibold text-white">{activeAnnouncement.title}</p>
              <p className="mt-0.5 text-[11px] opacity-85 leading-relaxed">
                {activeAnnouncement.message}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDismissAnnouncement(activeAnnouncement.id)}
            aria-label={t.announcementDismiss}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md opacity-75 transition-opacity hover:bg-white/10 hover:opacity-100 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Collapsible Top-Right Song Search + Profile + Fullscreen */}
      <header
        className={`fixed top-0 right-0 z-20 flex items-center justify-end gap-2 px-4 py-3.5 transition-opacity duration-200 pointer-events-none ${
          dockCollapsed ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <div
          ref={searchBoxRef}
          className={`pointer-events-auto relative transition-all duration-200 ${
            searchExpanded ? 'w-[min(360px,calc(100vw-9.5rem))]' : 'w-auto'
          }`}
        >
          {!searchExpanded ? (
            <button
              type="button"
              onClick={() => {
                setSearchExpanded(true);
                setSearchOpen(true);
              }}
              aria-label={t.searchOpenAria}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-[#080c18]/90 px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/30 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <Search className="h-4 w-4" />
              <span>{t.searchButton}</span>
            </button>
          ) : (
            <form
              onSubmit={handleSearchSubmit}
              className="flex h-10 items-center overflow-hidden rounded-xl border border-white/18 bg-[#080c18]/94 shadow-lg focus-within:border-white/38"
            >
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchInputAria}
                className="h-full min-w-0 flex-1 bg-transparent px-3.5 text-sm text-white placeholder:text-slate-400 focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchResults([]);
                    setSearchError(null);
                    searchInputRef.current?.focus();
                  }}
                  aria-label={t.searchClearAria}
                  className="flex h-8 w-8 items-center justify-center text-slate-400 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="submit"
                aria-label={t.searchSubmitAria}
                className="flex h-full items-center justify-center border-l border-white/12 bg-white/8 px-3 text-slate-200 transition-colors hover:bg-white/16 hover:text-white cursor-pointer shrink-0"
              >
                {isSearching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  setSearchExpanded(false);
                }}
                aria-label={t.searchCollapseAria}
                title={t.searchCollapseTitle}
                className="flex h-full items-center justify-center border-l border-white/12 px-2.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer shrink-0"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </form>
          )}

          {/* Search Results & Recommended Queries Dropdown */}
          {searchExpanded && searchOpen && (
            <div className="absolute right-0 left-0 top-12 z-30 rounded-xl border border-white/14 bg-[#080c18]/96 p-2 shadow-2xl">
              <div className="flex items-center justify-between px-2 pb-1.5 border-b border-white/10">
                <span className="text-xs font-medium text-slate-300">
                  {searchResults.length > 0 || isSearching || searchError
                    ? t.searchResultsTitle
                    : t.recommendedSongsTitle}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    setSearchExpanded(false);
                  }}
                  className="text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  {t.close}
                </button>
              </div>

              {isSearching ? (
                <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-300">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>{t.searchingSongs}</span>
                </div>
              ) : searchError ? (
                <p className="py-5 px-3 text-center text-xs text-slate-300">
                  {searchError}
                </p>
              ) : searchResults.length === 0 ? (
                <div className="p-2 flex flex-wrap gap-1.5">
                  {RECOMMENDED_QUERIES.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => {
                        setSearchQuery(q);
                        onSearchQuery?.(q);
                        void performSearch(q);
                      }}
                      className="rounded-lg border border-white/12 bg-white/6 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/14 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="cosmic-scroll mt-1.5 max-h-72 overflow-y-auto space-y-1 pr-1">
                  {searchResults.map((item) => (
                    <div
                      key={item.id}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 transition-colors hover:bg-white/10"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onPlaySearchResult(item);
                          setSearchOpen(false);
                          setSearchExpanded(false);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left cursor-pointer"
                      >
                        <TrackThumbnail src={item.artwork} alt={item.title} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-white">
                            {item.title}
                          </p>
                          <p className="truncate text-xs text-slate-400">
                            {item.artist}
                            <span aria-hidden="true"> · </span>
                            <span>{item.isFullTrack ? t.fullTrackBadge : t.previewBadge}</span>
                          </p>
                        </div>
                        <span className="font-mono-tabular text-xs text-slate-400 shrink-0">
                          {item.duration > 0 ? formatTime(item.duration) : '--:--'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onDownloadTrack({
                            title: item.title,
                            artist: item.artist,
                            url: item.streamUrl,
                          })
                        }
                        title={t.downloadTrackTitle}
                        aria-label={`${item.title} — ${t.downloadTrackAria}`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/12 hover:text-white cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Admin Panel Button (visible strictly for verified admin) */}
        {isAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            aria-label={t.adminTitle}
            title={t.adminTitle}
            className="pointer-events-auto inline-flex h-10 items-center gap-1.5 rounded-xl border border-amber-400/45 bg-[#1f180b]/95 px-3 text-xs font-semibold text-amber-200 transition-colors hover:border-amber-300/75 hover:bg-[#2c210e] hover:text-amber-100 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Shield className="h-4 w-4 shrink-0" />
            <span>{t.adminButton}</span>
          </button>
        )}

        {/* Personal Profile & Language Button */}
        <button
          type="button"
          onClick={onOpenProfile}
          aria-label={t.profileTitle}
          title={t.profileTitle}
          className="pointer-events-auto inline-flex h-10 max-w-[168px] items-center gap-2 rounded-xl border border-white/15 bg-[#080c18]/90 px-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/30 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
        >
          {isSignedIn && userProfile?.photoUrl && !avatarPhotoFailed ? (
            <img
              src={userProfile.photoUrl}
              alt={profileDisplay}
              referrerPolicy="no-referrer"
              onError={() => setAvatarPhotoFailed(true)}
              className="h-6 w-6 rounded-lg object-cover shrink-0"
            />
          ) : isSignedIn ? (
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold text-white"
              style={{ backgroundColor: `${profileAccent}55` }}
            >
              {profileDisplay.slice(0, 1).toUpperCase()}
            </span>
          ) : (
            <User className="h-4 w-4 shrink-0" />
          )}
          <span className="truncate hidden sm:inline">
            {isSignedIn ? profileDisplay : t.profileButton}
          </span>
          <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono-tabular text-[10px] uppercase text-slate-300 shrink-0">
            {language}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? t.fullscreenExit : t.fullscreenEnter}
          title={isFullscreen ? t.fullscreenExit : t.fullscreenEnter}
          className="pointer-events-auto flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#080c18]/90 text-slate-200 transition-colors hover:border-white/30 hover:text-white cursor-pointer shrink-0"
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" />
          ) : (
            <Maximize2 className="h-4 w-4" />
          )}
        </button>
      </header>

      {/* Floating Cinema Lyrics Overlay */}
      {lyricsEnabled && !isMicActive && hasLyrics && (isPlaying || currentTime > 0) && (activeLyricText || nextLyricText) && (
        <div
          aria-live="polite"
          className={`pointer-events-none fixed z-10 flex justify-center px-4 transition-all duration-300 ${
            dockCollapsed
              ? 'bottom-8 left-0 right-0'
              : 'bottom-[246px] left-0 right-0 md:bottom-7 md:left-[416px] md:right-6'
          }`}
        >
          <div className="group pointer-events-auto relative max-w-xl rounded-xl border border-white/10 bg-[#060914]/84 px-5 py-2.5 text-center shadow-xl">
            {activeLyricText && (
              <p className="font-display text-sm md:text-base font-semibold tracking-wide text-white">
                {activeLyricText}
              </p>
            )}
            {nextLyricText && (
              <p className="mt-1 text-xs md:text-sm text-slate-300/85">
                {nextLyricText}
              </p>
            )}
            {activeLyricText !== t.aligningLyrics && (
              <div
                className={`mt-1.5 flex items-center justify-center gap-1.5 transition-opacity duration-200 ${
                  lyricNudgeSeconds !== 0
                    ? 'opacity-90'
                    : 'opacity-0 group-hover:opacity-85 focus-within:opacity-90'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onAdjustLyricNudge(-0.5)}
                  title={t.lyricSyncEarlier}
                  aria-label={t.lyricSyncEarlier}
                  className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-medium text-slate-300 transition-colors hover:border-white/25 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  -0.5s
                </button>
                {lyricNudgeSeconds !== 0 && (
                  <button
                    type="button"
                    onClick={() => onAdjustLyricNudge('reset')}
                    title={t.lyricSyncReset}
                    aria-label={t.lyricSyncReset}
                    className="rounded border border-cyan-400/25 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-cyan-200 transition-colors hover:border-cyan-300/40 hover:text-white cursor-pointer"
                  >
                    {lyricNudgeSeconds > 0 ? `+${lyricNudgeSeconds.toFixed(1)}s` : `${lyricNudgeSeconds.toFixed(1)}s`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onAdjustLyricNudge(0.5)}
                  title={t.lyricSyncLater}
                  aria-label={t.lyricSyncLater}
                  className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-medium text-slate-300 transition-colors hover:border-white/25 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  +0.5s
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Error Toast */}
      {errorMessage && (
        <div
          role="alert"
          className="fixed top-16 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-rose-400/35 bg-[#190c14]/95 px-4 py-2 text-xs text-rose-100 shadow-lg max-w-[90vw]"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={onClearError}
            className="font-medium text-rose-300 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.close}
          </button>
        </div>
      )}

      {/* Collapsed Handle in Bottom-Left */}
      {dockCollapsed && (
        <div className="fixed bottom-4 left-4 z-20 flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleDock}
            aria-label={t.openPlayer}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-[#080c18]/90 px-3.5 text-xs font-medium text-slate-200 transition-colors duration-150 hover:border-white/30 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <ChevronUp className="h-4 w-4" />
            <span>{t.playerLabel}</span>
          </button>
          {isFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              aria-label={t.fullscreenExit}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-[#080c18]/90 text-slate-200 transition-colors duration-150 hover:border-white/30 hover:text-white cursor-pointer shrink-0"
            >
              <Minimize2 className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* Compact Corner Music Widget (Bottom-Left) */}
      <aside
        aria-label={t.playerAriaLabel}
        className={`fixed bottom-4 left-4 z-20 w-[min(388px,calc(100vw-2rem))] transition-all duration-200 ${
          dockCollapsed
            ? 'pointer-events-none translate-y-[120%] opacity-0'
            : 'pointer-events-auto translate-y-0 opacity-100'
        }`}
      >
        {/* Compact Queue / Favorites / Playlists / History Drawer anchored above corner player */}
        {playlistOpen && (
          <div className="mb-2 rounded-2xl border border-white/12 bg-[#080c18]/96 p-3 shadow-2xl">
            <div className="flex items-center justify-between gap-1.5 border-b border-white/10 pb-2">
              <div className="flex items-center gap-0.5 rounded-lg bg-white/6 p-0.5 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setDrawerTab('queue')}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    drawerTab === 'queue'
                      ? 'bg-white text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t.queueTab} ({tracks.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('favorites')}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    drawerTab === 'favorites'
                      ? 'bg-white text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t.favoritesTab} ({favorites.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('playlists')}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    drawerTab === 'playlists'
                      ? 'bg-white text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t.playlistsTab} ({playlists.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('history')}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    drawerTab === 'history'
                      ? 'bg-white text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {t.historyTab}
                </button>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {drawerTab === 'playlists' ? (
                  <button
                    type="button"
                    onClick={() => setPlFormOpen((v) => !v)}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/14 bg-white/8 px-2 text-[11px] font-medium text-white hover:bg-white/15 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span>{t.addButton}</span>
                  </button>
                ) : drawerTab === 'history' ? (
                  history.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearHistory}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-white/14 bg-white/8 px-2 text-[11px] font-medium text-slate-300 hover:bg-white/15 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{t.historyClear}</span>
                    </button>
                  )
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      title={t.fileButton}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/14 bg-white/8 text-white hover:bg-white/15 shrink-0 cursor-pointer"
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setUrlFormOpen((v) => !v)}
                      title={t.linkButton}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/14 bg-white/8 text-white hover:bg-white/15 shrink-0 cursor-pointer"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {urlFormOpen && (drawerTab === 'queue' || drawerTab === 'favorites') && (
              <form
                onSubmit={handleUrlSubmit}
                className="mt-2 space-y-1.5 rounded-xl border border-white/10 bg-[#0d1326] p-2.5"
              >
                <input
                  type="url"
                  required
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder={t.urlPlaceholder}
                  className="h-8 w-full rounded-lg border border-white/15 bg-[#070a14] px-2.5 text-xs text-white placeholder:text-slate-500 focus:border-white/40 focus:outline-none"
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={urlTitle}
                    onChange={(e) => setUrlTitle(e.target.value)}
                    placeholder={t.urlTitlePlaceholder}
                    className="h-8 min-w-0 flex-1 rounded-lg border border-white/15 bg-[#070a14] px-2.5 text-xs text-white placeholder:text-slate-500 focus:border-white/40 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="h-8 rounded-lg bg-white px-3 text-xs font-semibold text-slate-950 hover:bg-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {t.addButton}
                  </button>
                </div>
              </form>
            )}

            {plFormOpen && drawerTab === 'playlists' && (
              <form
                onSubmit={handleCreatePlaylistSubmit}
                className="mt-2 space-y-2 rounded-xl border border-white/10 bg-[#0d1326] p-2.5"
              >
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={plName}
                  onChange={(e) => setPlName(e.target.value)}
                  placeholder={t.playlistNamePlaceholder}
                  className="h-8 w-full rounded-lg border border-white/15 bg-[#070a14] px-2.5 text-xs text-white placeholder:text-slate-500 focus:border-white/40 focus:outline-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-400">{t.playlistPaletteLabel}:</span>
                    {PALETTE_LIST.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPlPalette(p.id)}
                        className={`h-4 w-4 rounded-full cursor-pointer ${
                          plPalette === p.id ? 'ring-2 ring-white ring-offset-1 ring-offset-[#0d1326]' : 'opacity-65'
                        }`}
                        style={{ backgroundColor: p.swatch }}
                        title={t.palettes[p.id]}
                      />
                    ))}
                  </div>
                  <select
                    value={plPlanet}
                    onChange={(e) => setPlPlanet(Number(e.target.value))}
                    aria-label={t.playlistPlanetLabel}
                    className="h-7 rounded-lg border border-white/14 bg-[#070a14] px-2 text-[11px] text-slate-200 focus:outline-none"
                  >
                    {t.planetNames.map((name, idx) => (
                      <option key={name} value={idx}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  className="h-8 w-full rounded-lg bg-white text-xs font-semibold text-slate-950 hover:bg-slate-200 cursor-pointer"
                >
                  {t.playlistCreateButton}
                </button>
              </form>
            )}

            <div className="cosmic-scroll mt-2 max-h-48 overflow-y-auto space-y-1 pr-1">
              {drawerTab === 'queue' ? (
                tracks.length === 0 ? (
                  <p className="py-4 px-2 text-center text-xs text-slate-400">
                    {t.queueEmpty}
                  </p>
                ) : (
                  tracks.map((track) => {
                    const isActive = !isMicActive && currentTrack?.id === track.id;
                    const isFav = favorites.some((f) => f.id === track.id);
                    const artistLabel =
                      track.source === 'file'
                        ? t.personalAudioFile
                        : track.source === 'url'
                          ? t.externalLinkArtist
                          : track.artist;
                    return (
                      <div
                        key={track.id}
                        className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors ${
                          isActive
                            ? 'bg-white/12 text-white'
                            : 'text-slate-300 hover:bg-white/6 hover:text-white'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectTrack(track)}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/10 text-white">
                            {isActive && isPlaying ? (
                              <Pause className="h-3 w-3" />
                            ) : (
                              <Play className="h-3 w-3 translate-x-[0.5px]" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium">{track.title}</p>
                            <p className="truncate text-[11px] text-slate-400">{artistLabel}</p>
                          </div>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="font-mono-tabular text-[11px] text-slate-400">
                            {track.duration > 0 ? formatTime(track.duration) : '--:--'}
                          </span>
                          {track.url && (
                            <button
                              type="button"
                              onClick={() => onDownloadTrack(track)}
                              title={t.downloadTrackTitle}
                              aria-label={`${track.title} — ${t.downloadTrackAria}`}
                              className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                            >
                              <Download className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(track)}
                            aria-label={isFav ? t.favoriteRemove : t.favoriteSave}
                            className={`flex h-6 w-6 items-center justify-center rounded-md transition-colors cursor-pointer ${
                              isFav
                                ? 'text-rose-400 hover:bg-rose-500/15'
                                : 'text-slate-400 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            <Heart className={`h-3 w-3 ${isFav ? 'fill-current' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveTrack(track.id)}
                            aria-label={`${track.title} ${t.removeTrackSuffix}`}
                            className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )
              ) : drawerTab === 'favorites' ? (
                favorites.length === 0 ? (
                  <p className="py-4 px-2 text-center text-xs text-slate-400">
                    {t.favoritesEmpty}
                  </p>
                ) : (
                  favorites.map((track) => {
                    const isActive = !isMicActive && currentTrack?.id === track.id;
                    return (
                      <div
                        key={track.id}
                        className={`flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 transition-colors ${
                          isActive
                            ? 'bg-white/12 text-white'
                            : 'text-slate-300 hover:bg-white/6 hover:text-white'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectTrack(track)}
                          className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
                        >
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/10 text-white">
                            {isActive && isPlaying ? (
                              <Pause className="h-3 w-3" />
                            ) : (
                              <Play className="h-3 w-3 translate-x-[0.5px]" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium">{track.title}</p>
                            <p className="truncate text-[11px] text-slate-400">{track.artist}</p>
                          </div>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="font-mono-tabular text-[11px] text-slate-400">
                            {track.duration > 0 ? formatTime(track.duration) : '--:--'}
                          </span>
                          {track.url && (
                            <button
                              type="button"
                              onClick={() => onDownloadTrack(track)}
                              title={t.downloadTrackTitle}
                              aria-label={`${track.title} — ${t.downloadTrackAria}`}
                              className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                            >
                              <Download className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(track)}
                            aria-label={t.favoriteRemove}
                            className="flex h-6 w-6 items-center justify-center rounded-md text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                          >
                            <Heart className="h-3 w-3 fill-current" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )
              ) : drawerTab === 'playlists' ? (
                playlists.length === 0 ? (
                  <p className="py-4 px-2 text-center text-xs text-slate-400">
                    {t.playlistEmpty}
                  </p>
                ) : (
                  playlists.map((pl) => {
                    const swatch = COSMIC_PALETTES[pl.paletteId]?.swatch ?? '#9b7cff';
                    const planetName = t.planetNames[pl.planetIndex] ?? '';
                    const canAddCurrent = Boolean(
                      currentTrack && currentTrack.url && currentTrack.source !== 'file',
                    );
                    return (
                      <div
                        key={pl.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-white/8 bg-[#0d1326]/75 px-2.5 py-2"
                      >
                        <button
                          type="button"
                          onClick={() => onPlayPlaylist(pl)}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                        >
                          <span
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white"
                            style={{ backgroundColor: `${swatch}40` }}
                          >
                            <Play className="h-3 w-3 translate-x-[0.5px]" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-white">
                              {pl.name}
                            </p>
                            <p className="truncate text-[11px] text-slate-400">
                              {pl.tracks.length} {t.playlistTrackCount}
                              <span aria-hidden="true"> · </span>
                              {planetName}
                            </p>
                          </div>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          {canAddCurrent && (
                            <button
                              type="button"
                              onClick={() => onAddCurrentToPlaylist(pl.id)}
                              title={t.playlistAddCurrent}
                              className="flex h-6 w-6 items-center justify-center rounded-md text-slate-300 hover:bg-white/12 hover:text-white cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeletePlaylist(pl.id)}
                            aria-label={`${pl.name} ${t.removeTrackSuffix}`}
                            className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-rose-500/20 hover:text-rose-200 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )
              ) : history.length === 0 ? (
                <p className="py-4 px-2 text-center text-xs text-slate-400">
                  {t.historyEmpty}
                </p>
              ) : (
                history.map((item) => {
                  const isActive = !isMicActive && currentTrack?.id === item.track.id;
                  return (
                    <button
                      key={`${item.track.id}-${item.playedAtMs}`}
                      type="button"
                      onClick={() => onSelectTrack(item.track)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-white/12 text-white'
                          : 'text-slate-300 hover:bg-white/6 hover:text-white'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-medium">{item.track.title}</p>
                          <p className="truncate text-[11px] text-slate-400">
                            {item.track.artist}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono-tabular text-[11px] text-slate-500 shrink-0">
                        {item.track.duration > 0 ? formatTime(item.track.duration) : '--:--'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Main Compact Corner Card */}
        <div className="overflow-hidden rounded-2xl border border-white/12 bg-[#080c18]/92 p-3.5 shadow-2xl">
          {/* Header Row: Track Info + Favorite + Collapse Button */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <TrackThumbnail
                src={isMicActive ? undefined : currentTrack?.artwork}
                alt={activeTitle}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display text-sm font-semibold text-white">
                  {activeTitle}
                </p>
                <p className="truncate text-xs text-slate-400">{activeArtist}</p>
              </div>
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label={t.uploadFileAria}
                title={t.uploadFileTitle}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
              </button>
              {currentTrack && !isMicActive && currentTrack.url && (
                <button
                  type="button"
                  onClick={() => onDownloadTrack(currentTrack)}
                  aria-label={t.downloadTrackAria}
                  title={t.downloadTrackTitle}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
              )}
              {currentTrack && !isMicActive && (
                <button
                  type="button"
                  onClick={() => onToggleFavorite(currentTrack)}
                  aria-label={
                    favorites.some((f) => f.id === currentTrack.id)
                      ? t.favoriteRemove
                      : t.favoriteSave
                  }
                  title={
                    favorites.some((f) => f.id === currentTrack.id)
                      ? t.favoriteRemove
                      : t.favoriteSave
                  }
                  className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                    favorites.some((f) => f.id === currentTrack.id)
                      ? 'text-rose-400 hover:bg-rose-500/15'
                      : 'text-slate-400 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${
                      favorites.some((f) => f.id === currentTrack.id) ? 'fill-current' : ''
                    }`}
                  />
                </button>
              )}
              <button
                type="button"
                onClick={onToggleDock}
                aria-label={t.hidePlayer}
                title={t.hidePlayer}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Scrubber + Timecode */}
          <div className="mt-2.5 flex items-center gap-2">
            <span className="font-mono-tabular text-[11px] text-slate-300 shrink-0">
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration > 0 ? duration : 100}
              step={0.25}
              value={duration > 0 ? Math.min(currentTime, duration) : 0}
              disabled={isMicActive || duration <= 0}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label={t.seekAria}
              className="cosmic-range w-full disabled:opacity-40"
            />
            <span className="font-mono-tabular text-[11px] text-slate-400 shrink-0">
              {duration > 0 ? formatTime(duration) : '--:--'}
            </span>
          </div>

          {/* Compact Transport Controls */}
          <div className="mt-2.5 flex items-center justify-between gap-1">
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={onToggleShuffle}
                aria-label={t.shuffleAria}
                aria-pressed={isShuffle}
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  isShuffle ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Shuffle className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onPrevTrack}
                aria-label={t.prevTrackAria}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <SkipBack className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? t.pauseAria : t.playAria}
                className="mx-0.5 flex h-8 w-8 items-center justify-center rounded-xl bg-white text-slate-950 transition-transform duration-150 hover:scale-[1.04] active:scale-[0.97] cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5 fill-current" />
                ) : (
                  <Play className="h-3.5 w-3.5 fill-current translate-x-[0.5px]" />
                )}
              </button>
              <button
                type="button"
                onClick={onNextTrack}
                aria-label={t.nextTrackAria}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-200 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onToggleRepeat}
                aria-label={t.repeatAria}
                aria-pressed={isRepeat}
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  isRepeat ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Repeat className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={onOpenStudio}
                title={t.studioButtonTitle}
                aria-label={t.studioTitle}
                className={`flex h-7 items-center justify-center gap-1 rounded-lg px-1.5 transition-colors cursor-pointer ${
                  hasActiveFx || sleepSecondsLeft !== null
                    ? 'bg-indigo-500/25 text-indigo-200'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {sleepSecondsLeft !== null ? (
                  <>
                    <Moon className="h-3 w-3 text-amber-300" />
                    <span className="font-mono-tabular text-[10px] text-amber-200">
                      {Math.ceil(sleepSecondsLeft / 60)}m
                    </span>
                  </>
                ) : (
                  <Sliders className="h-3.5 w-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={onOpenRoom}
                title={t.roomButtonTitle}
                aria-label={t.roomModalTitle}
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  activeRoom
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={onToggleMic}
                aria-pressed={isMicActive}
                title={t.micTitle}
                aria-label={t.micAria}
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  isMicActive
                    ? 'bg-emerald-500/20 text-emerald-200'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {isMicActive ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                aria-label={isMuted ? t.unmuteAria : t.muteAria}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={onToggleLyrics}
                aria-pressed={lyricsEnabled}
                title={t.lyricsTitle}
                aria-label={t.lyricsAria}
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  lyricsEnabled
                    ? 'bg-white/15 text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Captions className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setPlaylistOpen((v) => !v)}
                aria-expanded={playlistOpen}
                title={t.playlistTitle}
                aria-label={t.playlistAria}
                className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  playlistOpen
                    ? 'bg-white/15 text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <ListMusic className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Compact Volume + Scene Controls */}
          <div className="mt-2.5 space-y-2 border-t border-white/10 pt-2.5">
            <div className="flex items-center justify-between gap-2">
              <div
                className="flex items-center gap-0.5 rounded-lg bg-white/6 p-0.5"
                role="group"
                aria-label={t.cameraViewsAria}
              >
                {CAMERA_VIEW_IDS.map((viewId) => {
                  const active = cameraView === viewId;
                  const label = t.cameraViews[viewId];
                  return (
                    <button
                      key={viewId}
                      type="button"
                      onClick={() => onChangeCameraView(viewId)}
                      title={
                        viewId === 'planet'
                          ? `${t.planetNames[planetFocusIndex] ?? ''} ${t.nextPlanetHint}`
                          : label
                      }
                      className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-white text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <div
                className="flex items-center gap-1.5 shrink-0 pr-0.5"
                role="group"
                aria-label={t.palettesAria}
              >
                {PALETTE_LIST.map((p) => {
                  const active = paletteId === p.id;
                  const paletteLabel = t.palettes[p.id];
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onChangePalette(p.id)}
                      title={paletteLabel}
                      aria-label={`${paletteLabel} ${t.paletteColorSuffix}`}
                      aria-pressed={active}
                      className={`h-3.5 w-3.5 rounded-full transition-transform duration-150 cursor-pointer ${
                        active
                          ? 'scale-115 ring-2 ring-white ring-offset-1 ring-offset-[#080c18]'
                          : 'opacity-70 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: p.swatch }}
                    />
                  );
                })}
              </div>
            </div>

            {cameraView === 'planet' && (
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>{t.planetNames[planetFocusIndex] ?? ''}</span>
                <button
                  type="button"
                  onClick={() => onChangeCameraView('planet')}
                  className="text-slate-200 hover:text-white underline underline-offset-2 cursor-pointer"
                >
                  {t.nextPlanet}
                </button>
              </div>
            )}

            {/* Slim Volume Slider + Auto Mood Color Toggle */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400 shrink-0">{t.volumeLabel}</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={isMuted ? 0 : volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label={t.volumeAria}
                className="cosmic-range min-w-0 flex-1"
              />
              <button
                type="button"
                onClick={onToggleAutoPalette}
                aria-pressed={autoPalette}
                title={t.autoMoodTitle}
                className={`flex h-6 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  autoPalette
                    ? 'bg-white/18 text-white'
                    : 'bg-white/6 text-slate-400 hover:text-white'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                <span>{t.autoMoodLabel}</span>
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
