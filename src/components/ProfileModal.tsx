import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AtSign,
  Check,
  Clock,
  Globe,
  Heart,
  Loader2,
  LogIn,
  LogOut,
  Music2,
  Pause,
  Play,
  Shield,
  Trash2,
  User,
  X,
} from 'lucide-react';
import {
  checkUsernameAvailability,
  isValidUsernameKey,
  normalizeUsernameKey,
  suggestBaseUsername,
} from '../firebase/client';
import { LANGUAGE_OPTIONS, type TranslationDictionary } from '../i18n/translations';
import {
  COSMIC_PALETTES,
  type AppLanguage,
  type CosmicPaletteId,
  type CosmicTrack,
  type ListeningHistoryItem,
  type UserProfile,
} from '../types/universe';

interface ProfileModalProps {
  open: boolean;
  isOnboarding: boolean;
  isSignedIn: boolean;
  isAdmin: boolean;
  isSigningIn: boolean;
  isSaving: boolean;
  authError: string | null;
  profileSaveError: string | null;
  userUid: string | null;
  userEmail: string | null;
  userPhotoUrl: string | null;
  defaultDisplayName: string;
  profile: UserProfile | null;
  language: AppLanguage;
  favorites: CosmicTrack[];
  history: ListeningHistoryItem[];
  currentTrackId: string;
  isPlaying: boolean;
  t: TranslationDictionary;
  onChangeLanguage: (lang: AppLanguage) => void;
  onSignInGoogle: () => void;
  onSaveProfile: (data: {
    displayName: string;
    username: string;
    language: AppLanguage;
    avatarAccent: CosmicPaletteId;
  }) => Promise<boolean>;
  onSelectTrack: (track: CosmicTrack) => void;
  onToggleFavorite: (track: CosmicTrack) => void;
  onClearHistory: () => void;
  onOpenAdmin: () => void;
  onSignOut: () => void;
  onClose: () => void;
}

const PALETTE_LIST = Object.values(COSMIC_PALETTES);

function formatTrackDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '--:--';
  const total = Math.floor(sec);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function ProfileModal({
  open,
  isOnboarding,
  isSignedIn,
  isAdmin,
  isSigningIn,
  isSaving,
  authError,
  profileSaveError,
  userUid,
  userEmail,
  userPhotoUrl,
  defaultDisplayName,
  profile,
  language,
  favorites,
  history,
  currentTrackId,
  isPlaying,
  t,
  onChangeLanguage,
  onSignInGoogle,
  onSaveProfile,
  onSelectTrack,
  onToggleFavorite,
  onClearHistory,
  onOpenAdmin,
  onSignOut,
  onClose,
}: ProfileModalProps) {
  const [activeTab, setActiveTab] = useState<'settings' | 'favorites' | 'history'>('settings');
  const [displayName, setDisplayName] = useState(
    profile?.displayName || defaultDisplayName || '',
  );
  const [usernameInput, setUsernameInput] = useState(
    profile?.username ||
      suggestBaseUsername(profile?.displayName || defaultDisplayName || '', userEmail || undefined, userUid || undefined),
  );
  const [avatarAccent, setAvatarAccent] = useState<CosmicPaletteId>(
    profile?.avatarAccent || 'somoni',
  );
  const [photoFailed, setPhotoFailed] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken' | 'invalid'
  >('idle');

  useEffect(() => {
    if (!open) return;
    setActiveTab('settings');
    const name = profile?.displayName || defaultDisplayName || '';
    setDisplayName(name);
    setUsernameInput(
      profile?.username ||
        suggestBaseUsername(name, userEmail || undefined, userUid || undefined),
    );
    setAvatarAccent(profile?.avatarAccent || 'somoni');
    setPhotoFailed(false);
    setSavedNotice(false);
    setUsernameStatus('idle');
  }, [open, profile?.displayName, profile?.username, profile?.avatarAccent, defaultDisplayName, userEmail, userUid]);

  // Debounced live uniqueness check for username
  useEffect(() => {
    if (!open || !isSignedIn) return;
    const normalized = normalizeUsernameKey(usernameInput);
    if (!normalized || !isValidUsernameKey(normalized)) {
      setUsernameStatus(usernameInput.trim().length > 0 ? 'invalid' : 'idle');
      return;
    }
    if (profile?.username && normalized === profile.username) {
      setUsernameStatus('available');
      return;
    }

    let cancelled = false;
    setUsernameStatus('checking');
    const timer = window.setTimeout(() => {
      void checkUsernameAvailability(normalized, userUid ?? undefined)
        .then((res) => {
          if (cancelled) return;
          if (!res.valid) setUsernameStatus('invalid');
          else setUsernameStatus(res.available ? 'available' : 'taken');
        })
        .catch(() => {
          if (!cancelled) setUsernameStatus('idle');
        });
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, isSignedIn, usernameInput, profile?.username, userUid]);

  if (!open) return null;

  const accentSwatch = COSMIC_PALETTES[avatarAccent]?.swatch ?? '#9b7cff';
  const effectivePhoto = isSignedIn ? profile?.photoUrl || userPhotoUrl || undefined : undefined;
  const initials = (displayName.trim() || 'K').slice(0, 1).toUpperCase();
  const normalizedUsername = normalizeUsernameKey(usernameInput);
  const isUsernameValid = isValidUsernameKey(normalizedUsername);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = displayName.trim().slice(0, 60);
    if (!trimmed || !isUsernameValid || usernameStatus === 'taken') return;
    const ok = await onSaveProfile({
      displayName: trimmed,
      username: normalizedUsername,
      language,
      avatarAccent,
    });
    if (ok) {
      setSavedNotice(true);
      if (isOnboarding) {
        onClose();
      } else {
        window.setTimeout(() => setSavedNotice(false), 1800);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isOnboarding ? t.profileSetupTitle : t.profileTitle}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#04060f]/75 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isOnboarding) {
          onClose();
        }
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-white/14 bg-[#080c18]/98 text-white shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/20 text-base font-display font-bold text-white"
              style={{ backgroundColor: `${accentSwatch}33` }}
            >
              {effectivePhoto && !photoFailed ? (
                <img
                  src={effectivePhoto}
                  alt={displayName || t.profileTitle}
                  referrerPolicy="no-referrer"
                  onError={() => setPhotoFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : isSignedIn ? (
                <span>{initials}</span>
              ) : (
                <User className="h-5 w-5 text-slate-200" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-semibold text-white">
                {isOnboarding ? t.profileSetupTitle : t.profileTitle}
              </h2>
              <p className="truncate text-xs text-slate-400">
                {isOnboarding
                  ? t.profileSetupSubtitle
                  : isSignedIn
                    ? profile?.username
                      ? `@${profile.username} · ${userEmail || t.profileCloudSynced}`
                      : userEmail || t.profileCloudSynced
                    : t.profileGuestSubtitle}
              </p>
            </div>
          </div>

          {!isOnboarding && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Profile Tabs (Settings / Favorites / Listened Songs) */}
        {!isOnboarding && (
          <div className="grid shrink-0 grid-cols-3 gap-1 border-b border-white/10 bg-[#0b1020] px-4 py-2">
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-white text-slate-950'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              <span>{t.profileTabSettings}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('favorites')}
              className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'favorites'
                  ? 'bg-white text-slate-950'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              }`}
            >
              <Heart className="h-3.5 w-3.5" />
              <span className="truncate">{t.profileTabFavorites}</span>
              <span className="font-mono-tabular text-[10px] opacity-75">
                ({favorites.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-white text-slate-950'
                  : 'text-slate-300 hover:bg-white/8 hover:text-white'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              <span className="truncate">{t.profileTabHistory}</span>
              <span className="font-mono-tabular text-[10px] opacity-75">
                ({history.length})
              </span>
            </button>
          </div>
        )}

        {/* Scrollable Content */}
        <div className="cosmic-scroll flex-1 overflow-y-auto p-5">
          {activeTab === 'favorites' && !isOnboarding ? (
            <div className="space-y-2">
              {favorites.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-white/8 bg-[#0d1326]/70 py-10 px-4 text-center text-slate-400">
                  <Heart className="h-5 w-5 opacity-60" />
                  <p className="text-xs leading-relaxed">{t.profileFavoritesEmpty}</p>
                </div>
              ) : (
                favorites.map((track) => {
                  const isActive = currentTrackId === track.id;
                  return (
                    <div
                      key={track.id}
                      className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2 transition-colors ${
                        isActive
                          ? 'border-white/25 bg-white/12 text-white'
                          : 'border-white/8 bg-[#0d1326]/85 text-slate-200 hover:border-white/20'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectTrack(track)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                      >
                        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/10">
                          {track.artwork ? (
                            <img
                              src={track.artwork}
                              alt={track.title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Music2 className="h-4 w-4 text-slate-300" />
                          )}
                          <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-white">
                            {isActive && isPlaying ? (
                              <Pause className="h-3.5 w-3.5 fill-current" />
                            ) : (
                              <Play className="h-3.5 w-3.5 fill-current translate-x-[0.5px]" />
                            )}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-white">
                            {track.title}
                          </p>
                          <p className="truncate text-[11px] text-slate-400">
                            {track.artist}
                          </p>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="font-mono-tabular text-[11px] text-slate-400">
                          {formatTrackDuration(track.duration)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(track)}
                          aria-label={t.favoriteRemove}
                          title={t.favoriteRemove}
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                        >
                          <Heart className="h-3.5 w-3.5 fill-current" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : activeTab === 'history' && !isOnboarding ? (
            <div className="space-y-2.5">
              {history.length > 0 && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={onClearHistory}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:border-rose-400/35 hover:bg-rose-500/15 hover:text-rose-200 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>{t.historyClear}</span>
                  </button>
                </div>
              )}
              {history.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-white/8 bg-[#0d1326]/70 py-10 px-4 text-center text-slate-400">
                  <Clock className="h-5 w-5 opacity-60" />
                  <p className="text-xs leading-relaxed">{t.profileHistoryEmpty}</p>
                </div>
              ) : (
                history.map((item) => {
                  const isActive = currentTrackId === item.track.id;
                  const isFav = favorites.some((f) => f.id === item.track.id);
                  return (
                    <div
                      key={`${item.track.id}-${item.playedAtMs}`}
                      className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2 transition-colors ${
                        isActive
                          ? 'border-white/25 bg-white/12 text-white'
                          : 'border-white/8 bg-[#0d1326]/85 text-slate-200 hover:border-white/20'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectTrack(item.track)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                      >
                        <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white/10">
                          {item.track.artwork ? (
                            <img
                              src={item.track.artwork}
                              alt={item.track.title}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <Music2 className="h-4 w-4 text-slate-300" />
                          )}
                          <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-white">
                            {isActive && isPlaying ? (
                              <Pause className="h-3.5 w-3.5 fill-current" />
                            ) : (
                              <Play className="h-3.5 w-3.5 fill-current translate-x-[0.5px]" />
                            )}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-white">
                            {item.track.title}
                          </p>
                          <p className="truncate text-[11px] text-slate-400">
                            {item.track.artist}
                          </p>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="font-mono-tabular text-[11px] text-slate-400">
                          {formatTrackDuration(item.track.duration)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(item.track)}
                          aria-label={isFav ? t.favoriteRemove : t.favoriteSave}
                          className={`flex h-7 w-7 items-center justify-center rounded-lg cursor-pointer ${
                            isFav
                              ? 'text-rose-400 hover:bg-rose-500/20'
                              : 'text-slate-400 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <Heart className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <>
              {/* Language Selector — always visible and instant */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                  <Globe className="h-3.5 w-3.5 text-slate-400" />
                  <span>{t.profileLanguageLabel}</span>
                </label>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {LANGUAGE_OPTIONS.map((opt) => {
                    const active = language === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => onChangeLanguage(opt.code)}
                        aria-pressed={active}
                        className={`flex h-10 items-center justify-center gap-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'border-white bg-white text-slate-950'
                            : 'border-white/12 bg-white/5 text-slate-200 hover:border-white/28 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <span>{opt.nativeName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Google Profile Form */}
              {isSignedIn ? (
                <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
                  {profileSaveError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-rose-400/35 bg-rose-950/60 px-3 py-2.5 text-xs text-rose-100"
                    >
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-300" />
                      <span>{profileSaveError}</span>
                    </div>
                  )}

                  {/* Unique Username Input */}
                  <div>
                    <label
                      htmlFor="profile-username"
                      className="block text-xs font-medium text-slate-300"
                    >
                      {t.profileUsernameLabel}
                    </label>
                    <div className="relative mt-1.5">
                      <AtSign className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-emerald-400" />
                      <input
                        id="profile-username"
                        type="text"
                        required
                        minLength={3}
                        maxLength={30}
                        value={usernameInput}
                        onChange={(e) => setUsernameInput(e.target.value)}
                        placeholder={t.profileUsernamePlaceholder}
                        className={`h-10 w-full rounded-xl border bg-[#0d1326] pl-8 pr-9 font-mono-tabular text-sm text-white placeholder:text-slate-500 focus:outline-none ${
                          usernameStatus === 'taken' || usernameStatus === 'invalid'
                            ? 'border-rose-400/60 focus:border-rose-400'
                            : usernameStatus === 'available'
                              ? 'border-emerald-400/50 focus:border-emerald-400'
                              : 'border-white/15 focus:border-white/40'
                        }`}
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2">
                        {usernameStatus === 'checking' ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />
                        ) : usernameStatus === 'available' ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : usernameStatus === 'taken' || usernameStatus === 'invalid' ? (
                          <AlertCircle className="h-3.5 w-3.5 text-rose-400" />
                        ) : null}
                      </span>
                    </div>
                    <p
                      className={`mt-1 text-[11px] leading-snug ${
                        usernameStatus === 'taken' || usernameStatus === 'invalid'
                          ? 'text-rose-300'
                          : usernameStatus === 'available'
                            ? 'text-emerald-300'
                            : 'text-slate-400'
                      }`}
                    >
                      {usernameStatus === 'taken'
                        ? t.profileUsernameTaken
                        : usernameStatus === 'invalid'
                          ? t.profileUsernameInvalid
                          : usernameStatus === 'available'
                            ? `@${normalizedUsername} — ${t.profileUsernameAvailable}`
                            : t.profileUsernameHint}
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="profile-display-name"
                      className="block text-xs font-medium text-slate-300"
                    >
                      {t.profileNameLabel}
                    </label>
                    <input
                      id="profile-display-name"
                      type="text"
                      required
                      minLength={1}
                      maxLength={60}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={t.profileNamePlaceholder}
                      className="mt-1.5 h-10 w-full rounded-xl border border-white/15 bg-[#0d1326] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-white/40 focus:outline-none"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-slate-300">
                      {t.profileAccentLabel}
                    </span>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {PALETTE_LIST.map((p) => {
                        const active = avatarAccent === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setAvatarAccent(p.id)}
                            aria-pressed={active}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? 'border-white/60 bg-white/14 text-white'
                                : 'border-white/10 bg-white/4 text-slate-300 hover:border-white/25 hover:text-white'
                            }`}
                          >
                            <span
                              className="h-2.5 w-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: p.swatch }}
                            />
                            <span>{t.palettes[p.id]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {!isOnboarding && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveTab('favorites')}
                        className="flex items-center justify-between rounded-xl border border-white/10 bg-white/4 px-3 py-2.5 text-xs text-slate-300 hover:border-white/25 hover:bg-white/8 cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <Heart className="h-3.5 w-3.5 text-rose-400 fill-current shrink-0" />
                          <span className="truncate">{t.profileTabFavorites}</span>
                        </span>
                        <span className="font-mono-tabular font-semibold text-white">
                          {favorites.length}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab('history')}
                        className="flex items-center justify-between rounded-xl border border-white/10 bg-white/4 px-3 py-2.5 text-xs text-slate-300 hover:border-white/25 hover:bg-white/8 cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <Clock className="h-3.5 w-3.5 text-cyan-300 shrink-0" />
                          <span className="truncate">{t.profileTabHistory}</span>
                        </span>
                        <span className="font-mono-tabular font-semibold text-white">
                          {history.length}
                        </span>
                      </button>
                    </div>
                  )}

                  {isAdmin && !isOnboarding && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAdmin();
                      }}
                      className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/12 px-4 text-xs font-semibold text-amber-200 transition-colors hover:border-amber-300/60 hover:bg-amber-500/20 cursor-pointer"
                    >
                      <Shield className="h-4 w-4" />
                      <span>{t.adminTitle}</span>
                    </button>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    {!isOnboarding ? (
                      <button
                        type="button"
                        onClick={onSignOut}
                        className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3.5 text-xs font-medium text-slate-300 transition-colors hover:border-rose-400/35 hover:bg-rose-500/15 hover:text-rose-200 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>{t.profileSignOut}</span>
                      </button>
                    ) : (
                      <div />
                    )}

                    <button
                      type="submit"
                      disabled={
                        isSaving ||
                        !displayName.trim() ||
                        !isUsernameValid ||
                        usernameStatus === 'taken' ||
                        usernameStatus === 'checking'
                      }
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white px-5 text-xs font-semibold text-slate-950 transition-colors hover:bg-slate-200 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {isSaving ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>{t.profileSaving}</span>
                        </>
                      ) : savedNotice ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>{t.profileSaved}</span>
                        </>
                      ) : (
                        <span>
                          {isOnboarding ? t.profileSaveAndContinue : t.profileSaveChanges}
                        </span>
                      )}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="mt-5 space-y-3 border-t border-white/10 pt-4">
                  {authError && (
                    <div
                      role="alert"
                      className="rounded-xl border border-rose-400/35 bg-rose-950/60 px-3 py-2.5 text-xs leading-relaxed text-rose-100"
                    >
                      {authError}
                    </div>
                  )}

                  <p className="text-xs leading-relaxed text-slate-300">
                    {t.profileGoogleNote}
                  </p>
                  <button
                    type="button"
                    onClick={onSignInGoogle}
                    disabled={isSigningIn}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-slate-950 transition-colors hover:bg-slate-200 disabled:opacity-60 cursor-pointer"
                  >
                    {isSigningIn ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>{t.profileSigningIn}</span>
                      </>
                    ) : (
                      <>
                        <LogIn className="h-4 w-4" />
                        <span>{t.profileSignInGoogle}</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
