import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  CosmicAudioEngine,
  DEFAULT_AUDIO_FX,
  type AudioErrorCode,
} from './audio/audioEngine';
import { AdminPanel } from './components/AdminPanel';
import { AudioStudioModal } from './components/AudioStudioModal';
import { ControlDock } from './components/ControlDock';
import {
  CosmicEffectsOverlay,
  type FloatingReactionBurst,
} from './components/CosmicEffectsOverlay';
import { DirectChatModal } from './components/DirectChatModal';
import { ProfileModal } from './components/ProfileModal';
import { UniverseViewport } from './components/UniverseViewport';
import {
  auth,
  clearUserHistoryCloud,
  createUserProfile,
  deleteUserFavorite,
  deleteUserPlaylist,
  ensureUserHasUsername,
  isAdminUser,
  isUsernameTakenError,
  loadUserFavorites,
  loadUserHistory,
  loadUserPlaylists,
  loadUserProfile,
  logActivityEvent,
  markDirectChatRead,
  openOrCreateDirectChat,
  saveUserFavorite,
  saveUserHistoryItem,
  saveUserPlaylist,
  sendDirectChatMessage,
  signInWithGoogle,
  signOutUser,
  subscribeDirectChatMessages,
  subscribeMyDirectChats,
  syncUserPreferences,
  toSafeDocId,
  toggleDirectMessageReaction,
  touchUsernameLastActive,
  updateUserActivity,
  updateUserPlaylistTracks,
  updateUserProfileIdentity,
} from './firebase/client';
import { TRANSLATIONS, type TranslationDictionary } from './i18n/translations';
import {
  alignPreviewLyrics,
  extractDirectAudioUrl,
  fetchMusicLyrics,
  isBackendApiUnavailable,
  searchMusicTracks,
} from './services/musicApi';
import type {
  ActivityActionType,
  AppLanguage,
  AudioAnalysisData,
  AudioFxSettings,
  CameraViewId,
  ChatBackgroundId,
  CosmicPaletteId,
  CosmicTrack,
  DirectChat,
  DirectChatMessage,
  ListeningHistoryItem,
  LyricLine,
  RoomChatMessage,
  RoomMessageReactionEmoji,
  SearchTrackItem,
  UserActivityStatus,
  UsernameDirectoryItem,
  UserPlaylist,
  UserProfile,
  VisualFxSettings,
} from './types/universe';

const DEFAULT_TRACKS: CosmicTrack[] = [
  {
    id: 'recommended-sweater-weather',
    title: 'Sweater Weather',
    artist: 'The Neighbourhood',
    source: 'search',
    duration: 240,
    isFullTrack: true,
  },
];

const PREFS_KEY = 'koinot_sadosi_prefs_v1';
const FAVORITES_KEY = 'koinot_sadosi_favorites_v1';
const PLAYLISTS_KEY = 'koinot_sadosi_playlists_v1';
const HISTORY_KEY = 'koinot_sadosi_history_v1';
const PROFILE_CACHE_PREFIX = 'koinot_sadosi_profile_v1_';

interface SavedPrefs {
  language?: AppLanguage;
  paletteId?: CosmicPaletteId;
  cameraView?: CameraViewId;
  volume?: number;
  autoPalette?: boolean;
  lyricsEnabled?: boolean;
  cometTrail?: boolean;
  auroraWaves?: boolean;
}

function normalizeLanguage(val: unknown): AppLanguage {
  return val === 'ru' || val === 'en' || val === 'uz' ? val : 'uz';
}

function normalizePaletteId(val: unknown): CosmicPaletteId {
  return val === 'somoni' || val === 'oltin' || val === 'aurora' || val === 'alvon'
    ? val
    : 'somoni';
}

function normalizeCameraView(val: unknown): CameraViewId {
  return val === 'galaxy' || val === 'planet' || val === 'core' || val === 'voyage'
    ? val
    : 'galaxy';
}

function loadPrefs(): SavedPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? (JSON.parse(raw) as SavedPrefs) : {};
  } catch {
    return {};
  }
}

function loadFavorites(): CosmicTrack[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CosmicTrack[];
    return Array.isArray(parsed)
      ? parsed.filter((t) => t && t.id && t.title && t.source !== 'file')
      : [];
  } catch {
    return [];
  }
}

function saveFavoritesLocal(list: CosmicTrack[]): void {
  try {
    const persistable = list.filter((t) => t.source !== 'file');
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(persistable));
  } catch {
    // Ignore storage quota errors
  }
}

function loadLocalPlaylists(): UserPlaylist[] {
  try {
    const raw = localStorage.getItem(PLAYLISTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as UserPlaylist[];
    return Array.isArray(parsed)
      ? parsed.filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string')
      : [];
  } catch {
    return [];
  }
}

function loadLocalHistory(): ListeningHistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ListeningHistoryItem[];
    return Array.isArray(parsed)
      ? parsed.filter((item) => item && item.track && item.track.id && item.track.source !== 'file')
      : [];
  } catch {
    return [];
  }
}

function saveHistoryLocal(list: ListeningHistoryItem[]): void {
  try {
    const persistable = list
      .filter((item) => item.track && item.track.source !== 'file')
      .slice(0, 30);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(persistable));
  } catch {
    // Ignore storage quota errors
  }
}

function loadCachedProfile(uid: string): UserProfile | null {
  try {
    const raw = localStorage.getItem(`${PROFILE_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserProfile;
    return parsed && parsed.uid === uid && parsed.displayName ? parsed : null;
  } catch {
    return null;
  }
}

function saveCachedProfile(uid: string, profile: UserProfile): void {
  try {
    localStorage.setItem(`${PROFILE_CACHE_PREFIX}${uid}`, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

function mergeTracksBySafeId(primary: CosmicTrack[], secondary: CosmicTrack[]): CosmicTrack[] {
  const seen = new Set<string>();
  const merged: CosmicTrack[] = [];
  for (const t of [...primary, ...secondary]) {
    if (!t || !t.id || !t.title || t.source === 'file') continue;
    const key = toSafeDocId(t.id);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(t);
  }
  return merged.slice(0, 50);
}

function mergeHistoryBySafeId(
  primary: ListeningHistoryItem[],
  secondary: ListeningHistoryItem[],
): ListeningHistoryItem[] {
  const map = new Map<string, ListeningHistoryItem>();
  for (const item of [...primary, ...secondary]) {
    if (!item?.track?.id || item.track.source === 'file') continue;
    const key = toSafeDocId(item.track.id);
    const prev = map.get(key);
    if (!prev || item.playedAtMs > prev.playedAtMs) {
      map.set(key, item);
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.playedAtMs - a.playedAtMs)
    .slice(0, 30);
}

function cleanTrackTitle(filename: string, fallback: string): string {
  return filename.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim() || fallback;
}

function mapAudioError(code: AudioErrorCode, dict: TranslationDictionary): string {
  switch (code) {
    case 'missing_source':
      return dict.errorAudioSourceMissing;
    case 'file_playback':
      return dict.errorAudioFilePlayback;
    case 'cors':
      return dict.errorAudioCors;
    case 'mic_unsupported':
      return dict.errorMicUnsupported;
    case 'mic_denied':
      return dict.errorMicDenied;
    case 'playback':
    default:
      return dict.errorAudioPlayback;
  }
}

function mapAuthError(code: string, dict: TranslationDictionary): string {
  switch (code) {
    case 'auth/popup-blocked':
      return dict.errorSignInPopupBlocked;
    case 'auth/network-request-failed':
      return dict.errorSignInNetwork;
    case 'auth/unauthorized-domain':
      return `${dict.errorSignInUnauthorizedDomain} (${window.location.hostname})`;
    case 'auth/operation-not-allowed':
      return dict.errorSignInNotAllowed;
    case 'auth/operation-not-supported-in-this-environment':
    case 'auth/web-storage-unsupported':
    case 'auth/internal-error':
      return `${dict.errorSignInEnvironment} (${code})`;
    default:
      return code ? `${dict.errorSignInFailed} (${code})` : dict.errorSignInFailed;
  }
}

function buildPrefsSyncKey(prefs: {
  language: AppLanguage;
  paletteId: CosmicPaletteId;
  cameraView: CameraViewId;
  autoPalette: boolean;
  lyricsEnabled: boolean;
  volume: number;
}): string {
  return JSON.stringify({
    language: prefs.language,
    paletteId: prefs.paletteId,
    cameraView: prefs.cameraView,
    autoPalette: prefs.autoPalette,
    lyricsEnabled: prefs.lyricsEnabled,
    volume: Math.round(prefs.volume * 100) / 100,
  });
}

const NON_ORIGINAL_TRACK_RE =
  /\b(remix|bootleg|flip|mashup|slowed|sped\s*up|speed\s*up|nightcore|chopped|slopped|cover|karaoke|instrumental|live|acoustic|8d|reverb)\b/i;

function isOriginalSweaterWeather(t: SearchTrackItem): boolean {
  const titleLower = t.title.toLowerCase().trim();
  const artistLower = t.artist.toLowerCase();
  if (NON_ORIGINAL_TRACK_RE.test(titleLower) || NON_ORIGINAL_TRACK_RE.test(artistLower)) {
    return false;
  }
  const hasTitle = titleLower === 'sweater weather' || /^sweater weather\b/.test(titleLower);
  const hasArtist =
    artistLower.includes('neighbourhood') || artistLower.includes('neighborhood');
  return hasTitle && hasArtist;
}

async function resolveRecommendedSweaterWeather(): Promise<Partial<CosmicTrack> | null> {
  try {
    const [primaryList, fallbackList] = await Promise.all([
      searchMusicTracks('Sweater Weather', 'en').catch(() => [] as SearchTrackItem[]),
      searchMusicTracks('Sweater Weather The Neighbourhood', 'en').catch(
        () => [] as SearchTrackItem[],
      ),
    ]);

    const combined: SearchTrackItem[] = [...primaryList, ...fallbackList];

    const match =
      combined.find(
        (t) =>
          isOriginalSweaterWeather(t) &&
          t.isFullTrack &&
          t.duration >= 220 &&
          t.duration <= 260,
      ) ??
      combined.find((t) => isOriginalSweaterWeather(t) && t.isFullTrack) ??
      combined.find((t) => isOriginalSweaterWeather(t)) ??
      combined.find((t) => t.title.toLowerCase().trim() === 'sweater weather') ??
      combined[0];

    if (!match) return null;
    return {
      url: match.streamUrl,
      artwork: match.artwork,
      duration: match.duration,
      isFullTrack: match.isFullTrack,
    };
  } catch {
    return null;
  }
}

export default function App() {
  const initialPrefs = useMemo(() => loadPrefs(), []);

  const [language, setLanguage] = useState<AppLanguage>(() =>
    normalizeLanguage(initialPrefs.language),
  );
  const t = TRANSLATIONS[language];
  const tRef = useRef<TranslationDictionary>(t);
  tRef.current = t;

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [adminPanelOpen, setAdminPanelOpen] = useState(false);
  const [isOnboardingProfile, setIsOnboardingProfile] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profileSaveError, setProfileSaveError] = useState<string | null>(null);
  const [lastActionText, setLastActionText] = useState<string>('');

  const isAdmin = isAdminUser(firebaseUser);

  const [tracks, setTracks] = useState<CosmicTrack[]>(DEFAULT_TRACKS);
  const [favorites, setFavorites] = useState<CosmicTrack[]>(() => loadFavorites());
  const [currentTrackId, setCurrentTrackId] = useState<string>(DEFAULT_TRACKS[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMicActive, setIsMicActive] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(DEFAULT_TRACKS[0].duration);
  const [volume, setVolume] = useState(
    typeof initialPrefs.volume === 'number' ? initialPrefs.volume : 0.85,
  );
  const [isMuted, setIsMuted] = useState(false);
  const [isRepeat, setIsRepeat] = useState(false);
  const [isShuffle, setIsShuffle] = useState(false);
  const [cameraView, setCameraView] = useState<CameraViewId>(() =>
    normalizeCameraView(initialPrefs.cameraView),
  );
  const [planetFocusIndex, setPlanetFocusIndex] = useState(0);
  const [paletteId, setPaletteId] = useState<CosmicPaletteId>(() =>
    normalizePaletteId(initialPrefs.paletteId),
  );
  const [autoPalette, setAutoPalette] = useState<boolean>(
    typeof initialPrefs.autoPalette === 'boolean' ? initialPrefs.autoPalette : true,
  );
  const [lyricsEnabled, setLyricsEnabled] = useState<boolean>(
    typeof initialPrefs.lyricsEnabled === 'boolean' ? initialPrefs.lyricsEnabled : true,
  );
  const [syncedLyrics, setSyncedLyrics] = useState<LyricLine[]>([]);
  const [matchedLyricDuration, setMatchedLyricDuration] = useState<number | null>(null);
  const [lyricOffset, setLyricOffset] = useState(0);
  const [userLyricNudge, setUserLyricNudge] = useState(0);
  const [isAligningLyrics, setIsAligningLyrics] = useState(false);
  const [lyricsAligned, setLyricsAligned] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Audio FX Studio, Visual FX, Sleep Timer, Playlists, History, Direct Chat
  const [studioModalOpen, setStudioModalOpen] = useState(false);
  const [chatModalOpen, setChatModalOpen] = useState(false);
  const [audioFx, setAudioFx] = useState<AudioFxSettings>(() => ({
    ...DEFAULT_AUDIO_FX,
    eqGains: [...DEFAULT_AUDIO_FX.eqGains] as [number, number, number, number, number],
  }));
  const [visualFx, setVisualFx] = useState<VisualFxSettings>(() => ({
    cometTrail: typeof initialPrefs.cometTrail === 'boolean' ? initialPrefs.cometTrail : true,
    auroraWaves: typeof initialPrefs.auroraWaves === 'boolean' ? initialPrefs.auroraWaves : true,
  }));
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState<number | null>(null);
  const [playlists, setPlaylists] = useState<UserPlaylist[]>(() => loadLocalPlaylists());
  const [history, setHistory] = useState<ListeningHistoryItem[]>(() => loadLocalHistory());
  const [directChats, setDirectChats] = useState<DirectChat[]>([]);
  const [activeDirectChatId, setActiveDirectChatId] = useState<string | null>(null);
  const [directMessages, setDirectMessages] = useState<DirectChatMessage[]>([]);
  const [pendingDirectMessages, setPendingDirectMessages] = useState<DirectChatMessage[]>([]);
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatBg, setChatBg] = useState<ChatBackgroundId>(() => {
    try {
      const saved = localStorage.getItem('koinot_chat_bg');
      if (
        saved === 'nebula' ||
        saved === 'starfield' ||
        saved === 'aurora' ||
        saved === 'sunset' ||
        saved === 'glass'
      ) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'nebula';
  });
  const [reactionBurst] = useState<FloatingReactionBurst | null>(null);

  const objectUrlsRef = useRef<string[]>([]);
  const engineRef = useRef<CosmicAudioEngine | null>(null);
  const lastAudioAnalysisRef = useRef<AudioAnalysisData | null>(null);
  const lastReadMarkedRef = useRef<string>('');
  const lastSyncedPrefsRef = useRef<string>('');
  const lastSyncedActivityRef = useRef<string>('');
  const languageRef = useRef<AppLanguage>(language);
  languageRef.current = language;
  const favoritesRef = useRef(favorites);
  favoritesRef.current = favorites;
  const historyRef = useRef(history);
  historyRef.current = history;
  const playlistsRef = useRef(playlists);
  playlistsRef.current = playlists;
  const firebaseUserRef = useRef(firebaseUser);
  firebaseUserRef.current = firebaseUser;
  const userProfileRef = useRef(userProfile);
  userProfileRef.current = userProfile;
  const autoPaletteRef = useRef(autoPalette);
  autoPaletteRef.current = autoPalette;
  const moodRef = useRef<{
    energyAvg: number;
    lastSwitchAt: number;
    activePalette: CosmicPaletteId;
  }>({
    energyAvg: 0,
    lastSwitchAt: 0,
    activePalette: normalizePaletteId(initialPrefs.paletteId),
  });
  moodRef.current.activePalette = paletteId;

  const stateRef = useRef({
    tracks,
    currentTrackId,
    isPlaying,
    isMicActive,
    isRepeat,
    isShuffle,
  });
  stateRef.current = {
    tracks,
    currentTrackId,
    isPlaying,
    isMicActive,
    isRepeat,
    isShuffle,
  };

  const currentTrack = useMemo(
    () =>
      tracks.find((t) => t.id === currentTrackId) ??
      favorites.find((t) => t.id === currentTrackId) ??
      tracks[0] ??
      null,
    [tracks, favorites, currentTrackId],
  );

  // Hydrate recommended Sweater Weather stream on startup (and patch any saved favorite/history entry missing URL)
  useEffect(() => {
    let active = true;
    void resolveRecommendedSweaterWeather().then((resolved) => {
      if (!active || !resolved) return;
      setTracks((prev) =>
        prev.map((t) =>
          t.id === 'recommended-sweater-weather' ? { ...t, ...resolved } : t,
        ),
      );
      setFavorites((prev) => {
        let changed = false;
        const next = prev.map((t) => {
          if (t.id === 'recommended-sweater-weather' && !t.url && resolved.url) {
            changed = true;
            return { ...t, ...resolved };
          }
          return t;
        });
        if (changed) {
          saveFavoritesLocal(next);
          const u = firebaseUserRef.current;
          const patched = next.find((t) => t.id === 'recommended-sweater-weather');
          if (u && patched?.url) {
            void saveUserFavorite(u.uid, patched).catch(() => {});
          }
          return next;
        }
        return prev;
      });
      if (stateRef.current.currentTrackId === 'recommended-sweater-weather' && resolved.duration) {
        setDuration(resolved.duration);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const recordActivity = useCallback(
    (actionType: ActivityActionType, detail: string) => {
      const cleanDetail = detail.trim().slice(0, 160);
      if (cleanDetail) {
        setLastActionText(cleanDetail);
      }
      const user = firebaseUserRef.current;
      const profile = userProfileRef.current;
      if (!user || !profile) return;
      void logActivityEvent({
        uid: user.uid,
        displayName: profile.displayName,
        actionType,
        detail: cleanDetail,
        language: languageRef.current,
      }).catch((err) => {
        console.error('Failed to log activity event:', err);
      });
    },
    [],
  );

  const recordPlayedTrack = useCallback((track: CosmicTrack) => {
    if (!track || !track.id || track.source === 'file') return;
    const safeTargetId = toSafeDocId(track.id);
    const now = Date.now();
    setHistory((prev) => {
      const filtered = prev.filter(
        (item) => item.track.id !== track.id && toSafeDocId(item.track.id) !== safeTargetId,
      );
      const next = [{ track, playedAtMs: now }, ...filtered].slice(0, 30);
      saveHistoryLocal(next);
      return next;
    });
    const user = firebaseUserRef.current;
    if (user && track.url && track.source !== 'synth') {
      void saveUserHistoryItem(user.uid, track).catch((err) => {
        console.error('Failed to save history to cloud:', err);
      });
    }
  }, []);

  // Listen to Firebase Auth state and hydrate cloud profile, favorites, history & playlists without wiping local data
  useEffect(() => {
    let seq = 0;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      const currentSeq = ++seq;
      if (!user) {
        setFirebaseUser(null);
        setUserProfile(null);
        setIsOnboardingProfile(false);
        setAdminPanelOpen(false);
        setDirectChats([]);
        setActiveDirectChatId(null);
        setDirectMessages([]);
        setPendingDirectMessages([]);
        lastSyncedPrefsRef.current = '';
        lastSyncedActivityRef.current = '';
        setFavorites(loadFavorites());
        setHistory(loadLocalHistory());
        setPlaylists(loadLocalPlaylists());
        setAuthReady(true);
        return;
      }

      setFirebaseUser(user);
      setAuthError(null);
      setProfileSaveError(null);

      // Immediate optimistic profile hydration from per-UID localStorage cache so refresh never flickers empty
      const cached = loadCachedProfile(user.uid);
      if (cached) {
        setUserProfile(cached);
        setLanguage(cached.language);
        setPaletteId(cached.paletteId);
        setCameraView(cached.cameraView);
        setAutoPalette(cached.autoPalette);
        setLyricsEnabled(cached.lyricsEnabled);
        setVolume(cached.volume);
        engineRef.current?.setVolume(cached.volume);
        moodRef.current.activePalette = cached.paletteId;
      }

      void (async () => {
        try {
          const existing = await loadUserProfile(user.uid);
          if (currentSeq !== seq) return;

          if (existing) {
            // Ensure existing user has a unique searchable @username in /usernames/{key}
            const hydrated = await ensureUserHasUsername(existing);
            if (currentSeq !== seq) return;

            setUserProfile(hydrated);
            saveCachedProfile(user.uid, hydrated);
            setIsOnboardingProfile(false);
            setLanguage(hydrated.language);
            setPaletteId(hydrated.paletteId);
            setCameraView(hydrated.cameraView);
            setAutoPalette(hydrated.autoPalette);
            setLyricsEnabled(hydrated.lyricsEnabled);
            setVolume(hydrated.volume);
            engineRef.current?.setVolume(hydrated.volume);
            moodRef.current.activePalette = hydrated.paletteId;
            lastSyncedPrefsRef.current = buildPrefsSyncKey({
              language: hydrated.language,
              paletteId: hydrated.paletteId,
              cameraView: hydrated.cameraView,
              autoPalette: hydrated.autoPalette,
              lyricsEnabled: hydrated.lyricsEnabled,
              volume: hydrated.volume,
            });

            const [cloudFavs, cloudHistory, cloudPlaylists] = await Promise.all([
              loadUserFavorites(user.uid).catch((err) => {
                console.error('Failed to load cloud favorites:', err);
                return null;
              }),
              loadUserHistory(user.uid).catch((err) => {
                console.error('Failed to load cloud history:', err);
                return null;
              }),
              loadUserPlaylists(user.uid).catch((err) => {
                console.error('Failed to load cloud playlists:', err);
                return null;
              }),
            ]);
            if (currentSeq !== seq) return;

            // Merge cloud & local favorites (never wipe unsynced local favorites on refresh!)
            if (cloudFavs !== null) {
              const localFavs = favoritesRef.current;
              const cloudFavKeys = new Set(cloudFavs.map((f) => toSafeDocId(f.id)));
              const mergedFavs = mergeTracksBySafeId(cloudFavs, localFavs);
              setFavorites(mergedFavs);
              saveFavoritesLocal(mergedFavs);

              const unsyncedFavs = localFavs.filter(
                (f) =>
                  f.source !== 'file' &&
                  f.source !== 'synth' &&
                  Boolean(f.url) &&
                  !cloudFavKeys.has(toSafeDocId(f.id)),
              );
              if (unsyncedFavs.length > 0) {
                void Promise.allSettled(
                  unsyncedFavs.slice(0, 30).map((f) => saveUserFavorite(user.uid, f)),
                );
              }
            }

            // Merge cloud & local listening history (never wipe unsynced local history on refresh!)
            if (cloudHistory !== null) {
              const localHist = historyRef.current;
              const cloudHistKeys = new Set(cloudHistory.map((h) => toSafeDocId(h.track.id)));
              const mergedHist = mergeHistoryBySafeId(cloudHistory, localHist);
              setHistory(mergedHist);
              saveHistoryLocal(mergedHist);

              const unsyncedHist = localHist.filter(
                (h) =>
                  h.track.source !== 'file' &&
                  h.track.source !== 'synth' &&
                  Boolean(h.track.url) &&
                  !cloudHistKeys.has(toSafeDocId(h.track.id)),
              );
              if (unsyncedHist.length > 0) {
                void Promise.allSettled(
                  unsyncedHist.slice(0, 20).map((h) => saveUserHistoryItem(user.uid, h.track)),
                );
              }
            }

            // Merge cloud & local playlists
            if (cloudPlaylists !== null) {
              const localPls = playlistsRef.current;
              const cloudPlIds = new Set(cloudPlaylists.map((p) => p.id));
              const extraLocalPls = localPls.filter((p) => !cloudPlIds.has(p.id));
              const mergedPls = [...cloudPlaylists, ...extraLocalPls];
              setPlaylists(mergedPls);
              if (extraLocalPls.length > 0) {
                void Promise.allSettled(
                  extraLocalPls.slice(0, 10).map((pl) => saveUserPlaylist(user.uid, pl)),
                );
              }
            }

            void logActivityEvent({
              uid: user.uid,
              displayName: hydrated.displayName,
              actionType: 'sign_in',
              detail: user.email || hydrated.displayName,
              language: hydrated.language,
            }).catch(() => {});
          } else {
            setUserProfile(null);
            setIsOnboardingProfile(true);
            setProfileModalOpen(true);
          }
        } catch (err) {
          if (currentSeq !== seq) return;
          console.error('Failed to hydrate user profile:', err);
        } finally {
          if (currentSeq === seq) {
            setAuthReady(true);
          }
        }
      })();
    });

    return () => {
      seq++;
      unsubscribe();
    };
  }, []);

  // Debounced live activity presence sync for Admin Panel monitoring & online chat status
  const activeProfileUid = userProfile?.uid ?? null;
  const activeProfileUsername = userProfile?.username ?? null;
  useEffect(() => {
    if (!authReady || !firebaseUser || !activeProfileUid) return;

    const activityStatus: UserActivityStatus = isMicActive
      ? 'mic'
      : isPlaying
        ? 'listening'
        : 'idle';
    const trackTitle = isMicActive ? '' : currentTrack?.title ?? '';
    const trackArtist = isMicActive ? '' : currentTrack?.artist ?? '';
    const payload = {
      activityStatus,
      currentTrackTitle: trackTitle,
      currentTrackArtist: trackArtist,
      lastAction: lastActionText,
      cameraView,
      favoritesCount: favorites.length,
    };
    const key = JSON.stringify(payload);
    if (key === lastSyncedActivityRef.current) return;

    const timer = window.setTimeout(() => {
      void updateUserActivity(firebaseUser.uid, payload)
        .then(() => {
          lastSyncedActivityRef.current = key;
          if (activeProfileUsername) {
            void touchUsernameLastActive(activeProfileUsername);
          }
        })
        .catch((err) => {
          console.error('Failed to update user activity:', err);
        });
    }, 2000);

    return () => window.clearTimeout(timer);
  }, [
    authReady,
    firebaseUser,
    activeProfileUid,
    activeProfileUsername,
    isMicActive,
    isPlaying,
    currentTrack?.title,
    currentTrack?.artist,
    lastActionText,
    cameraView,
    favorites.length,
  ]);

  // Debounced cloud sync of user preferences when signed in with an active profile
  useEffect(() => {
    if (!authReady || !firebaseUser || !activeProfileUid) return;

    const prefsPayload = {
      language,
      paletteId,
      cameraView,
      autoPalette,
      lyricsEnabled,
      volume: Math.round(volume * 100) / 100,
    };
    const nextKey = buildPrefsSyncKey(prefsPayload);
    if (nextKey === lastSyncedPrefsRef.current) return;

    const timer = window.setTimeout(() => {
      void syncUserPreferences(firebaseUser.uid, prefsPayload)
        .then(() => {
          lastSyncedPrefsRef.current = nextKey;
          setUserProfile((prev) => {
            if (!prev) return prev;
            const nextProfile: UserProfile = {
              ...prev,
              language: prefsPayload.language,
              paletteId: prefsPayload.paletteId,
              cameraView: prefsPayload.cameraView,
              autoPalette: prefsPayload.autoPalette,
              lyricsEnabled: prefsPayload.lyricsEnabled,
              volume: prefsPayload.volume,
            };
            saveCachedProfile(firebaseUser.uid, nextProfile);
            return nextProfile;
          });
        })
        .catch((err) => {
          console.error('Failed to sync preferences:', err);
        });
    }, 1600);

    return () => window.clearTimeout(timer);
  }, [
    authReady,
    firebaseUser,
    activeProfileUid,
    language,
    paletteId,
    cameraView,
    autoPalette,
    lyricsEnabled,
    volume,
  ]);

  useEffect(() => {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({
          language,
          paletteId,
          cameraView,
          volume,
          autoPalette,
          lyricsEnabled,
          cometTrail: visualFx.cometTrail,
          auroraWaves: visualFx.auroraWaves,
        }),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [language, paletteId, cameraView, volume, autoPalette, lyricsEnabled, visualFx]);

  useEffect(() => {
    saveFavoritesLocal(favorites);
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem(PLAYLISTS_KEY, JSON.stringify(playlists));
    } catch {
      // Ignore storage quota errors
    }
  }, [playlists]);

  useEffect(() => {
    saveHistoryLocal(history);
  }, [history]);

  // Apply Audio FX changes to Web Audio engine
  useEffect(() => {
    engineRef.current?.setAudioFx(audioFx);
  }, [audioFx]);

  // Sleep Timer countdown with smooth 15-second fade-out and auto-pause
  useEffect(() => {
    if (sleepSecondsLeft === null) {
      engineRef.current?.setSleepGainScale(1);
      return;
    }

    if (sleepSecondsLeft <= 0) {
      engineRef.current?.pause();
      engineRef.current?.setSleepGainScale(1);
      setIsPlaying(false);
      setAudioFx((prev) =>
        prev.ambientSound !== 'off' ? { ...prev, ambientSound: 'off' } : prev,
      );
      setSleepSecondsLeft(null);
      return;
    }

    if (sleepSecondsLeft <= 15) {
      engineRef.current?.setSleepGainScale(sleepSecondsLeft / 15);
    } else {
      engineRef.current?.setSleepGainScale(1);
    }

    const id = window.setTimeout(() => {
      setSleepSecondsLeft((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [sleepSecondsLeft]);

  const roundedFullTrackDuration = useMemo(() => {
    if (!currentTrack) return 0;
    const isFull = currentTrack.isFullTrack === true || currentTrack.source === 'file';
    if (!isFull) return 0;
    const rawDur = duration > 45 ? duration : currentTrack.duration;
    return rawDur > 45 ? Math.round(rawDur) : 0;
  }, [currentTrack, duration]);

  // High-frequency playback clock sync while lyrics are active for crisp word timing
  useEffect(() => {
    if (!isPlaying || !lyricsEnabled || isMicActive || syncedLyrics.length === 0) {
      return;
    }
    const id = window.setInterval(() => {
      const exactTime = engineRef.current?.getCurrentPlaybackTime();
      if (typeof exactTime === 'number' && Number.isFinite(exactTime)) {
        setCurrentTime(exactTime);
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [isPlaying, lyricsEnabled, isMicActive, syncedLyrics.length]);

  // Fetch strictly matched synced lyrics whenever current track changes
  useEffect(() => {
    const isPreview = Boolean(
      currentTrack &&
        currentTrack.source === 'search' &&
        currentTrack.isFullTrack !== true,
    );
    setLyricOffset(0);
    setUserLyricNudge(0);
    setLyricsAligned(!isPreview);
    setIsAligningLyrics(false);
    setMatchedLyricDuration(null);

    if (!currentTrack || isMicActive || !currentTrack.title || currentTrack.source === 'synth') {
      setSyncedLyrics([]);
      return;
    }

    let cancelled = false;
    setSyncedLyrics([]);

    const artistName =
      currentTrack.source !== 'file' && currentTrack.artist ? currentTrack.artist : '';

    void fetchMusicLyrics(
      currentTrack.title,
      artistName,
      roundedFullTrackDuration > 45 ? roundedFullTrackDuration : undefined,
    )
      .then((data) => {
        if (cancelled) return;
        setSyncedLyrics(data.syncedLines);
        setMatchedLyricDuration(data.matchedDuration);
      })
      .catch(() => {
        // Lyrics are optional; ignore network failures silently
      });

    return () => {
      cancelled = true;
    };
  }, [
    currentTrack?.id,
    currentTrack?.title,
    currentTrack?.artist,
    currentTrack?.source,
    currentTrack?.isFullTrack,
    roundedFullTrackDuration,
    isMicActive,
  ]);

  // Automatically align 30-second preview audio clips with full-song LRC timestamps
  useEffect(() => {
    if (!currentTrack || isMicActive || syncedLyrics.length === 0) {
      setIsAligningLyrics(false);
      setLyricOffset(0);
      setLyricsAligned(
        !(currentTrack?.source === 'search' && currentTrack?.isFullTrack !== true),
      );
      return;
    }

    const needsPreviewAlignment =
      currentTrack.source === 'search' && currentTrack.isFullTrack !== true;

    if (!needsPreviewAlignment) {
      setIsAligningLyrics(false);
      setLyricOffset(0);
      setLyricsAligned(true);
      return;
    }

    if (!currentTrack.url) {
      setIsAligningLyrics(true);
      setLyricsAligned(false);
      return;
    }

    let cancelled = false;
    setIsAligningLyrics(true);
    setLyricsAligned(false);

    void alignPreviewLyrics({
      streamUrl: currentTrack.url,
      title: currentTrack.title,
      artist: currentTrack.artist,
      syncedLines: syncedLyrics,
    })
      .then((res) => {
        if (cancelled) return;
        if (res.aligned && typeof res.offsetSeconds === 'number') {
          setLyricOffset(res.offsetSeconds);
          setLyricsAligned(true);
        } else {
          setLyricsAligned(false);
        }
        setIsAligningLyrics(false);
      })
      .catch(() => {
        if (cancelled) return;
        setIsAligningLyrics(false);
        setLyricsAligned(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    currentTrack?.id,
    currentTrack?.url,
    currentTrack?.source,
    currentTrack?.isFullTrack,
    currentTrack?.title,
    currentTrack?.artist,
    syncedLyrics,
    isMicActive,
  ]);

  useEffect(() => {
    const onFullscreenChange = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const playSpecificTrack = useCallback(async (track: CosmicTrack) => {
    const engine = engineRef.current;
    if (!engine) return;
    setErrorMessage(null);
    setIsMicActive(false);
    setCurrentTrackId(track.id);
    setCurrentTime(0);
    setDuration(track.duration);

    let playableTrack = track;
    if (track.id === 'recommended-sweater-weather' && !track.url) {
      const resolved = await resolveRecommendedSweaterWeather();
      if (resolved?.url) {
        playableTrack = { ...track, ...resolved };
        setTracks((prev) =>
          prev.map((t) => (t.id === track.id ? playableTrack : t)),
        );
        setDuration(playableTrack.duration);
      } else {
        setErrorMessage(tRef.current.errorLoadRecommended);
        setIsPlaying(false);
        return;
      }
    }

    const ok = await engine.playTrack(playableTrack, 0);
    if (stateRef.current.currentTrackId === playableTrack.id) {
      if (ok) {
        setErrorMessage(null);
        recordActivity(
          'play_track',
          playableTrack.artist
            ? `${playableTrack.title} — ${playableTrack.artist}`
            : playableTrack.title,
        );
        recordPlayedTrack(playableTrack);
      }
      setIsPlaying(ok);
    }
  }, [recordActivity, recordPlayedTrack]);

  const handleTrackEnded = useCallback(() => {
    const { tracks: list, currentTrackId: activeId, isRepeat: repeat, isShuffle: shuffle } =
      stateRef.current;
    const currentIdx = list.findIndex((t) => t.id === activeId);
    if (currentIdx === -1 || list.length === 0) {
      setIsPlaying(false);
      return;
    }

    if (repeat) {
      void playSpecificTrack(list[currentIdx]);
      return;
    }

    let nextIdx = (currentIdx + 1) % list.length;
    if (shuffle && list.length > 1) {
      do {
        nextIdx = Math.floor(Math.random() * list.length);
      } while (nextIdx === currentIdx);
    }
    void playSpecificTrack(list[nextIdx]);
  }, [playSpecificTrack]);

  useEffect(() => {
    if (!errorMessage) return;
    const timer = window.setTimeout(() => {
      setErrorMessage(null);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [errorMessage]);

  useEffect(() => {
    const engine = new CosmicAudioEngine({
      onTimeUpdate: (time, dur) => {
        setCurrentTime(time);
        if (dur > 0) setDuration(dur);
        if (time > 0.2) setErrorMessage(null);
      },
      onPlaying: () => {
        setErrorMessage(null);
        setIsPlaying(true);
      },
      onEnded: () => {
        handleTrackEnded();
      },
      onError: (code) => {
        setErrorMessage(mapAudioError(code, tRef.current));
        setIsPlaying(false);
      },
    });
    engine.setVolume(volume);
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
      for (const url of objectUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
      objectUrlsRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleTrackEnded]);

  const sampleAudio = useCallback(
    (delta: number): AudioAnalysisData => {
      const engine = engineRef.current;
      const active = stateRef.current.isPlaying || stateRef.current.isMicActive;
      if (!engine) {
        return {
          bass: 0,
          lowMid: 0,
          mid: 0,
          treble: 0,
          energy: 0,
          beat: 0,
          bins: new Float32Array(64),
          isActive: false,
        };
      }
      const data = engine.sampleAnalysis(delta, active);
      lastAudioAnalysisRef.current = data;

      if (active && autoPaletteRef.current) {
        const mood = moodRef.current;
        mood.energyAvg += (data.energy - mood.energyAvg) * Math.min(1, delta * 1.4);
        const now = performance.now();
        if (now - mood.lastSwitchAt > 5200) {
          let target: CosmicPaletteId = 'somoni';
          if (mood.energyAvg < 0.23) {
            target = 'somoni';
          } else if (mood.energyAvg < 0.41) {
            target = 'aurora';
          } else if (mood.energyAvg < 0.59) {
            target = 'oltin';
          } else {
            target = 'alvon';
          }
          if (target !== mood.activePalette) {
            mood.lastSwitchAt = now;
            mood.activePalette = target;
            setPaletteId(target);
          }
        }
      }

      return data;
    },
    [],
  );

  const getAudioSnapshot = useCallback(() => lastAudioAnalysisRef.current, []);

  const handleTogglePlay = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    setErrorMessage(null);

    if (isMicActive) {
      engine.disableMicrophone();
      setIsMicActive(false);
    }

    if (isPlaying) {
      engine.pause();
      setIsPlaying(false);
      return;
    }

    if (!currentTrack) return;

    if (currentTrack.id === 'recommended-sweater-weather' && !currentTrack.url) {
      await playSpecificTrack(currentTrack);
      return;
    }

    if (currentTime > 0 && currentTrack.source !== 'synth') {
      const resumed = await engine.resume();
      if (resumed) {
        setErrorMessage(null);
        setIsPlaying(true);
        recordPlayedTrack(currentTrack);
        return;
      }
    }

    const ok = await engine.playTrack(currentTrack, currentTime);
    if (ok) {
      setErrorMessage(null);
      recordActivity(
        'play_track',
        currentTrack.artist
          ? `${currentTrack.title} — ${currentTrack.artist}`
          : currentTrack.title,
      );
      recordPlayedTrack(currentTrack);
    }
    setIsPlaying(ok);
  }, [currentTrack, currentTime, isMicActive, isPlaying, playSpecificTrack, recordActivity, recordPlayedTrack]);

  const handlePrevTrack = useCallback(() => {
    if (tracks.length === 0) return;
    const idx = tracks.findIndex((t) => t.id === currentTrackId);
    const prevIdx = idx <= 0 ? tracks.length - 1 : idx - 1;
    void playSpecificTrack(tracks[prevIdx]);
  }, [tracks, currentTrackId, playSpecificTrack]);

  const handleNextTrack = useCallback(() => {
    if (tracks.length === 0) return;
    const idx = tracks.findIndex((t) => t.id === currentTrackId);
    let nextIdx = (idx + 1) % tracks.length;
    if (isShuffle && tracks.length > 1) {
      do {
        nextIdx = Math.floor(Math.random() * tracks.length);
      } while (nextIdx === idx);
    }
    void playSpecificTrack(tracks[nextIdx]);
  }, [tracks, currentTrackId, isShuffle, playSpecificTrack]);

  const handleSelectTrack = useCallback(
    (track: CosmicTrack) => {
      if (!isMicActive && currentTrackId === track.id) {
        void handleTogglePlay();
      } else {
        void playSpecificTrack(track);
      }
    },
    [currentTrackId, handleTogglePlay, isMicActive, playSpecificTrack],
  );

  const handleRemoveTrack = useCallback(
    (trackId: string) => {
      const wasPlaying = stateRef.current.isPlaying;
      setTracks((prev) => {
        const target = prev.find((t) => t.id === trackId);
        if (target?.url && target.source === 'file') {
          URL.revokeObjectURL(target.url);
        }
        const remaining = prev.filter((t) => t.id !== trackId);
        if (trackId === currentTrackId) {
          if (remaining.length > 0) {
            if (wasPlaying) {
              void playSpecificTrack(remaining[0]);
            } else {
              setCurrentTrackId(remaining[0].id);
              setCurrentTime(0);
              setDuration(remaining[0].duration);
            }
          } else {
            engineRef.current?.pause();
            setIsPlaying(false);
            setCurrentTrackId('');
            setCurrentTime(0);
            setDuration(0);
          }
        }
        return remaining;
      });
    },
    [currentTrackId, playSpecificTrack],
  );

  const handlePlaySearchResult = useCallback(
    (item: SearchTrackItem) => {
      const newTrack: CosmicTrack = {
        id: item.id,
        title: item.title,
        artist: item.artist,
        source: 'search',
        duration: item.duration,
        url: item.streamUrl,
        artwork: item.artwork,
        isFullTrack: item.isFullTrack,
      };
      setTracks((prev) => {
        const exists = prev.some((t) => t.id === newTrack.id);
        return exists ? prev : [newTrack, ...prev];
      });
      void playSpecificTrack(newTrack);
    },
    [playSpecificTrack],
  );

  const handleUploadFiles = useCallback(
    (fileList: FileList) => {
      const NON_MEDIA_MIME_RE =
        /^(image|text|font)\/|application\/(pdf|json|zip|x-rar|x-7z|gzip|xml|javascript|msword|vnd\.)/i;
      const NON_MEDIA_EXT_RE =
        /\.(png|jpe?g|gif|webp|svg|bmp|ico|pdf|txt|json|csv|xml|html?|css|js|ts|zip|rar|7z|docx?|xlsx?|pptx?|apk|exe)$/i;
      const MEDIA_EXT_RE =
        /\.(mp3|wav|flac|ogg|oga|m4a|m4b|aac|opus|webm|mp4|mov|m4v|3gp|amr|wma|aiff|aif|mpeg|mpga|caf)$/i;

      const mediaFiles = Array.from(fileList).filter((f) => {
        if (f.type.startsWith('audio/') || f.type.startsWith('video/')) return true;
        if (MEDIA_EXT_RE.test(f.name)) return true;
        if (NON_MEDIA_MIME_RE.test(f.type) || NON_MEDIA_EXT_RE.test(f.name)) return false;
        // Accept mobile/Telegram files whose MIME type is empty or generic octet-stream
        return f.type === '' || f.type === 'application/octet-stream';
      });
      if (mediaFiles.length === 0) {
        setErrorMessage(tRef.current.errorInvalidAudioFile);
        return;
      }

      const newTracks: CosmicTrack[] = mediaFiles.map((file, index) => {
        const url = URL.createObjectURL(file);
        objectUrlsRef.current.push(url);
        return {
          id: `file-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 7)}`,
          title: cleanTrackTitle(file.name, tRef.current.unknownSong),
          artist: tRef.current.personalAudioFile,
          source: 'file',
          duration: 0,
          url,
        };
      });

      setTracks((prev) => [...newTracks, ...prev]);
      void playSpecificTrack(newTracks[0]);
    },
    [playSpecificTrack],
  );

  const handleAddUrlTrack = useCallback(
    (rawUrl: string, title: string) => {
      const trimmed = rawUrl.trim();
      if (!trimmed) return;
      const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      let derivedTitle = title.trim();
      try {
        const parsed = new URL(withProto);
        if (!derivedTitle) {
          const lastSeg = decodeURIComponent(
            parsed.pathname.split('/').filter(Boolean).pop() || '',
          );
          if (lastSeg) {
            derivedTitle = cleanTrackTitle(lastSeg, tRef.current.unknownSong);
          }
        }
      } catch {
        setErrorMessage(tRef.current.errorAudioCors);
        return;
      }

      const proxiedUrl = `/api/music/proxy-url?url=${encodeURIComponent(withProto)}`;
      const newTrack: CosmicTrack = {
        id: `url-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: derivedTitle || tRef.current.unknownSong,
        artist: tRef.current.externalLinkArtist,
        source: 'url',
        duration: 0,
        url: proxiedUrl,
      };
      setTracks((prev) => [newTrack, ...prev]);
      void playSpecificTrack(newTrack);
    },
    [playSpecificTrack],
  );

  const handleDownloadTrack = useCallback(
    (target: { title: string; artist?: string; url?: string }) => {
      const rawUrl = target.url?.trim();
      if (!rawUrl) {
        setErrorMessage(tRef.current.errorAudioSourceMissing);
        return;
      }

      const cleanName =
        [target.artist?.trim(), target.title.trim()]
          .filter(
            (part): part is string =>
              Boolean(part) &&
              part !== tRef.current.personalAudioFile &&
              part !== tRef.current.externalLinkArtist,
          )
          .join(' - ')
          .replace(/[<>:"/\\|?*]+/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 110) || 'SamoVibe-track';

      const triggerAnchor = (href: string, filename: string, revokeLater = false) => {
        const link = document.createElement('a');
        link.href = href;
        link.download = filename;
        link.rel = 'noopener';
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        window.setTimeout(() => {
          link.remove();
          if (revokeLater) {
            URL.revokeObjectURL(href);
          }
        }, 2500);
      };

      if (rawUrl.startsWith('blob:')) {
        triggerAnchor(rawUrl, cleanName);
        return;
      }

      const directUpstream = extractDirectAudioUrl(rawUrl) ?? (/^https?:\/\//i.test(rawUrl) ? rawUrl : null);

      if (
        !isBackendApiUnavailable() &&
        (rawUrl.startsWith('/api/music/stream') || rawUrl.startsWith('/api/music/proxy-url'))
      ) {
        const sep = rawUrl.includes('?') ? '&' : '?';
        triggerAnchor(`${rawUrl}${sep}download=1&filename=${encodeURIComponent(cleanName)}`, cleanName);
        return;
      }

      if (directUpstream) {
        void (async () => {
          try {
            const resp = await fetch(directUpstream);
            if (!resp.ok) throw new Error('Direct download failed');
            const blob = await resp.blob();
            const mime = blob.type.toLowerCase();
            const ext = mime.includes('mp4') || mime.includes('m4a') || mime.includes('aac')
              ? '.m4a'
              : mime.includes('ogg')
                ? '.ogg'
                : mime.includes('wav')
                  ? '.wav'
                  : mime.includes('webm')
                    ? '.webm'
                    : '.mp3';
            const fileNameWithExt = /\.[a-z0-9]{2,5}$/i.test(cleanName) ? cleanName : `${cleanName}${ext}`;
            const blobUrl = URL.createObjectURL(blob);
            triggerAnchor(blobUrl, fileNameWithExt, true);
          } catch {
            if (!isBackendApiUnavailable()) {
              triggerAnchor(
                `/api/music/proxy-url?url=${encodeURIComponent(directUpstream)}&download=1&filename=${encodeURIComponent(cleanName)}`,
                cleanName,
              );
            } else {
              triggerAnchor(directUpstream, cleanName);
            }
          }
        })();
        return;
      }

      triggerAnchor(rawUrl, cleanName);
    },
    [],
  );

  const handleToggleMic = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    setErrorMessage(null);

    if (isMicActive) {
      engine.disableMicrophone();
      setIsMicActive(false);
      return;
    }

    setIsPlaying(false);
    const ok = await engine.enableMicrophone();
    setIsMicActive(ok);
    if (ok) {
      recordActivity('toggle_mic', tRef.current.liveMicTitle);
    }
  }, [isMicActive, recordActivity]);

  const handleSeek = useCallback((seconds: number) => {
    engineRef.current?.seek(seconds);
    setCurrentTime(seconds);
  }, []);

  const handleVolumeChange = useCallback((value: number) => {
    setVolume(value);
    setIsMuted(value === 0);
    engineRef.current?.setMuted(value === 0);
    engineRef.current?.setVolume(value);
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const handleChangeCameraView = useCallback(
    (view: CameraViewId) => {
      if (view === 'planet' && cameraView === 'planet') {
        setPlanetFocusIndex((idx) => (idx + 1) % 7);
      } else {
        setCameraView(view);
        recordActivity('change_view', tRef.current.cameraViews[view]);
      }
    },
    [cameraView, recordActivity],
  );

  const handlePlanetSelected = useCallback((idx: number) => {
    setPlanetFocusIndex(idx);
    setCameraView('planet');
  }, []);

  const handleToggleFavorite = useCallback((track: CosmicTrack) => {
    const safeTargetId = toSafeDocId(track.id);
    const exists = favoritesRef.current.some(
      (f) => f.id === track.id || toSafeDocId(f.id) === safeTargetId,
    );

    setFavorites((prev) => {
      const next = exists
        ? prev.filter(
            (f) => f.id !== track.id && toSafeDocId(f.id) !== safeTargetId,
          )
        : [track, ...prev];
      saveFavoritesLocal(next);
      return next;
    });

    const activeUser = firebaseUserRef.current;
    if (activeUser && track.source !== 'file' && track.source !== 'synth') {
      if (exists) {
        void deleteUserFavorite(activeUser.uid, track.id).catch((err) => {
          console.error('Failed to delete favorite from cloud:', err);
        });
      } else if (track.url) {
        void saveUserFavorite(activeUser.uid, track).catch((err) => {
          console.error('Failed to save favorite to cloud:', err);
        });
        recordActivity(
          'add_favorite',
          track.artist ? `${track.title} — ${track.artist}` : track.title,
        );
      } else if (track.id === 'recommended-sweater-weather') {
        void resolveRecommendedSweaterWeather().then((resolved) => {
          if (!resolved?.url) return;
          const fullTrack: CosmicTrack = { ...track, ...resolved };
          setFavorites((prev) => {
            const patched = prev.map((f) => (f.id === track.id ? fullTrack : f));
            saveFavoritesLocal(patched);
            return patched;
          });
          void saveUserFavorite(activeUser.uid, fullTrack).catch(() => {});
        });
      }
    }
  }, [recordActivity]);

  const signingInRef = useRef(false);

  const handleSignInGoogle = useCallback(async () => {
    if (signingInRef.current) return;
    signingInRef.current = true;
    setIsSigningIn(true);
    setAuthError(null);
    setErrorMessage(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const rawMessage = err instanceof Error ? err.message : String(err ?? '');
      const isCancelled =
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        rawMessage.includes('Pending promise was never set');

      if (!isCancelled) {
        console.error('Google sign-in error:', code, err);
        const message = mapAuthError(code, tRef.current);
        setAuthError(message);
        setErrorMessage(message);
      }
    } finally {
      signingInRef.current = false;
      setIsSigningIn(false);
    }
  }, []);

  const handleChangeLanguage = useCallback(
    (nextLang: AppLanguage) => {
      setLanguage(nextLang);
      recordActivity('change_language', nextLang.toUpperCase());
    },
    [recordActivity],
  );

  const handleSearchQuery = useCallback(
    (q: string) => {
      recordActivity('search_song', q);
    },
    [recordActivity],
  );

  const handleSaveProfile = useCallback(
    async (data: {
      displayName: string;
      username: string;
      language: AppLanguage;
      avatarAccent: CosmicPaletteId;
    }): Promise<boolean> => {
      setLanguage(data.language);
      setAuthError(null);
      setProfileSaveError(null);
      const user = firebaseUserRef.current;
      if (!user) return false;

      setIsSavingProfile(true);
      setErrorMessage(null);
      try {
        const existing = userProfileRef.current;
        if (!existing) {
          const created = await createUserProfile(user.uid, {
            email: user.email ?? undefined,
            displayName: data.displayName,
            username: data.username,
            language: data.language,
            avatarAccent: data.avatarAccent,
            photoUrl: user.photoURL ?? undefined,
            paletteId,
            cameraView,
            autoPalette,
            lyricsEnabled,
            volume,
            favoritesCount: favoritesRef.current.length,
          });
          setUserProfile(created);
          saveCachedProfile(user.uid, created);
          setIsOnboardingProfile(false);
          lastSyncedPrefsRef.current = buildPrefsSyncKey({
            language: created.language,
            paletteId: created.paletteId,
            cameraView: created.cameraView,
            autoPalette: created.autoPalette,
            lyricsEnabled: created.lyricsEnabled,
            volume: created.volume,
          });

          // Migrate any guest local favorites & history into the newly created profile
          const localFavsToSync = favoritesRef.current.filter(
            (item) => item.source !== 'file' && item.source !== 'synth' && Boolean(item.url),
          );
          if (localFavsToSync.length > 0) {
            void Promise.allSettled(
              localFavsToSync.slice(0, 50).map((item) => saveUserFavorite(user.uid, item)),
            );
          }
          const localHistToSync = historyRef.current.filter(
            (item) => item.track.source !== 'file' && item.track.source !== 'synth' && Boolean(item.track.url),
          );
          if (localHistToSync.length > 0) {
            void Promise.allSettled(
              localHistToSync.slice(0, 30).map((item) => saveUserHistoryItem(user.uid, item.track)),
            );
          }

          void logActivityEvent({
            uid: user.uid,
            displayName: created.displayName,
            actionType: 'sign_in',
            detail: user.email || created.displayName,
            language: created.language,
          }).catch(() => {});

          return true;
        }

        const updatedRes = await updateUserProfileIdentity(user.uid, {
          displayName: data.displayName,
          username: data.username,
          language: data.language,
          avatarAccent: data.avatarAccent,
          photoUrl: user.photoURL ?? existing.photoUrl,
        });
        setUserProfile((prev) => {
          if (!prev) return prev;
          const nextProfile: UserProfile = {
            ...prev,
            email: user.email ?? prev.email,
            displayName: data.displayName,
            username: updatedRes.username ?? data.username,
            language: data.language,
            avatarAccent: data.avatarAccent,
            photoUrl: user.photoURL ?? prev.photoUrl,
          };
          saveCachedProfile(user.uid, nextProfile);
          return nextProfile;
        });
        lastSyncedPrefsRef.current = buildPrefsSyncKey({
          language: data.language,
          paletteId,
          cameraView,
          autoPalette,
          lyricsEnabled,
          volume,
        });
        return true;
      } catch (err) {
        console.error('Profile save failed:', err);
        if (isUsernameTakenError(err)) {
          setProfileSaveError(tRef.current.profileUsernameTaken);
        } else if (err instanceof Error && err.message === 'INVALID_USERNAME') {
          setProfileSaveError(tRef.current.profileUsernameInvalid);
        } else {
          setProfileSaveError(tRef.current.errorProfileSaveFailed);
        }
        return false;
      } finally {
        setIsSavingProfile(false);
      }
    },
    [paletteId, cameraView, autoPalette, lyricsEnabled, volume],
  );

  const handleSignOut = useCallback(async () => {
    try {
      await signOutUser();
      setProfileModalOpen(false);
      setAdminPanelOpen(false);
      setChatModalOpen(false);
    } catch (err) {
      console.error('Sign out failed:', err);
    }
  }, []);

  const handleManualPaletteChange = useCallback((next: CosmicPaletteId) => {
    setAutoPalette(false);
    setPaletteId(next);
  }, []);

  // --- New Feature Handlers: Audio Studio, Playlists, Listening Rooms, Announcements ---
  const handleChangeAudioFx = useCallback(
    (next: AudioFxSettings) => {
      setAudioFx((prev) => {
        if (next.spatial8D && !prev.spatial8D) recordActivity('audio_fx', '8D Audio');
        if (next.slowedReverb && !prev.slowedReverb) recordActivity('audio_fx', 'Slowed + Reverb');
        if (next.bassBoost && !prev.bassBoost) recordActivity('audio_fx', 'Bass Boost');
        return next;
      });
    },
    [recordActivity],
  );

  const handleResetStudio = useCallback(() => {
    setAudioFx({
      ...DEFAULT_AUDIO_FX,
      eqGains: [...DEFAULT_AUDIO_FX.eqGains] as [number, number, number, number, number],
    });
    setVisualFx({ cometTrail: true, auroraWaves: true });
    setSleepSecondsLeft(null);
  }, []);

  const handleSetSleepTimerMinutes = useCallback((minutes: number | null) => {
    if (minutes === null) {
      setSleepSecondsLeft(null);
    } else {
      setSleepSecondsLeft(minutes * 60);
    }
  }, []);

  const handleCreatePlaylist = useCallback(
    (name: string, plPalette: CosmicPaletteId, planetIdx: number) => {
      const user = firebaseUserRef.current;
      const shareableCurrent =
        currentTrack && currentTrack.url && currentTrack.source !== 'file' ? [currentTrack] : [];
      const newPl: UserPlaylist = {
        id: toSafeDocId(`pl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
        ownerId: user?.uid ?? 'local',
        name: name.trim().slice(0, 60),
        paletteId: plPalette,
        planetIndex: Math.max(0, Math.min(6, planetIdx)),
        tracks: shareableCurrent,
        createdAtMs: Date.now(),
      };
      setPlaylists((prev) => [newPl, ...prev]);
      recordActivity('create_playlist', newPl.name);
      if (user && userProfileRef.current) {
        void saveUserPlaylist(user.uid, newPl).catch((err) => {
          console.error('Failed to save playlist to cloud:', err);
        });
      }
    },
    [currentTrack, recordActivity],
  );

  const handleDeletePlaylist = useCallback((playlistId: string) => {
    setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
    const user = firebaseUserRef.current;
    if (user && userProfileRef.current) {
      void deleteUserPlaylist(user.uid, playlistId).catch((err) => {
        console.error('Failed to delete playlist from cloud:', err);
      });
    }
  }, []);

  const handleAddCurrentToPlaylist = useCallback(
    (playlistId: string) => {
      if (!currentTrack || !currentTrack.url || currentTrack.source === 'file') return;
      let updatedPlaylist: UserPlaylist | null = null;
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id !== playlistId) return pl;
          if (pl.tracks.some((item) => item.id === currentTrack.id)) return pl;
          updatedPlaylist = {
            ...pl,
            tracks: [currentTrack, ...pl.tracks].slice(0, 25),
          };
          return updatedPlaylist;
        }),
      );
      const user = firebaseUserRef.current;
      if (user && userProfileRef.current && updatedPlaylist) {
        void updateUserPlaylistTracks(user.uid, updatedPlaylist).catch((err) => {
          console.error('Failed to update playlist tracks:', err);
        });
      }
    },
    [currentTrack],
  );

  const handlePlayPlaylist = useCallback(
    (playlist: UserPlaylist) => {
      setAutoPalette(false);
      setPaletteId(playlist.paletteId);
      setPlanetFocusIndex(playlist.planetIndex);
      setCameraView('planet');
      if (playlist.tracks.length > 0) {
        setTracks((prev) => {
          const ids = new Set(playlist.tracks.map((item) => item.id));
          const rest = prev.filter((item) => !ids.has(item.id));
          return [...playlist.tracks, ...rest];
        });
        void playSpecificTrack(playlist.tracks[0]);
      }
    },
    [playSpecificTrack],
  );

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    saveHistoryLocal([]);
    const user = firebaseUserRef.current;
    if (user) {
      void clearUserHistoryCloud(user.uid).catch((err) => {
        console.error('Failed to clear cloud history:', err);
      });
    }
  }, []);

  // --- Direct 1-on-1 Username-Based Chat ---
  const activeDirectChat = useMemo(
    () => directChats.find((c) => c.id === activeDirectChatId) ?? null,
    [directChats, activeDirectChatId],
  );

  const unreadChatCount = useMemo(() => {
    if (!firebaseUser) return 0;
    const myUid = firebaseUser.uid;
    let count = 0;
    for (const chat of directChats) {
      const myReadMs = chat.readAtMs[myUid] ?? 0;
      if (
        chat.lastMessageText &&
        chat.lastMessageSenderId &&
        chat.lastMessageSenderId !== myUid &&
        chat.lastMessageAtMs > myReadMs
      ) {
        count += 1;
      }
    }
    return count;
  }, [directChats, firebaseUser]);

  // Subscribe to all direct chats for signed-in user
  useEffect(() => {
    if (!firebaseUser) return;
    const unsub = subscribeMyDirectChats(
      firebaseUser.uid,
      (chats) => {
        setDirectChats(chats);
      },
      (err) => {
        console.error('Direct chats subscription error:', err);
      },
    );
    return () => unsub();
  }, [firebaseUser]);

  // Subscribe to messages of the currently open direct chat
  useEffect(() => {
    if (!activeDirectChatId || !firebaseUser) {
      setDirectMessages([]);
      setPendingDirectMessages([]);
      return;
    }
    const unsub = subscribeDirectChatMessages(
      activeDirectChatId,
      (messages) => {
        setDirectMessages(messages);
        const confirmedIds = new Set(messages.map((m) => m.id));
        setPendingDirectMessages((prev) =>
          prev.filter((p) => p.chatId === activeDirectChatId && !confirmedIds.has(p.id)),
        );
      },
      (err) => {
        console.error('Direct chat messages subscription error:', err);
      },
    );
    return () => unsub();
  }, [activeDirectChatId, firebaseUser]);

  // Automatically mark active chat as read when user views incoming unread messages
  useEffect(() => {
    if (!chatModalOpen || !activeDirectChat || !firebaseUser) return;
    const myUid = firebaseUser.uid;
    const myReadMs = activeDirectChat.readAtMs[myUid] ?? 0;
    const hasUnreadIncoming =
      Boolean(activeDirectChat.lastMessageText) &&
      activeDirectChat.lastMessageSenderId !== myUid &&
      activeDirectChat.lastMessageAtMs > myReadMs;
    if (!hasUnreadIncoming) return;

    const sig = `${activeDirectChat.id}:${activeDirectChat.lastMessageAtMs}`;
    if (sig === lastReadMarkedRef.current) return;
    lastReadMarkedRef.current = sig;
    void markDirectChatRead(activeDirectChat.id, myUid);
  }, [chatModalOpen, activeDirectChat, firebaseUser, directMessages.length]);

  // Merge server messages with any locally sending / failed optimistic messages
  const mergedDirectMessages = useMemo(() => {
    if (!activeDirectChatId) return [];
    const serverIds = new Set(directMessages.map((m) => m.id));
    const extras = pendingDirectMessages.filter(
      (m) => m.chatId === activeDirectChatId && !serverIds.has(m.id),
    );
    return [...directMessages, ...extras].sort((a, b) => a.createdAtMs - b.createdAtMs);
  }, [activeDirectChatId, directMessages, pendingDirectMessages]);

  const handleStartDirectChatWithUser = useCallback(
    async (peer: UsernameDirectoryItem) => {
      const user = firebaseUserRef.current;
      const profile = userProfileRef.current;
      if (!user || !profile) {
        setChatError(tRef.current.chatSignInRequired);
        return;
      }
      setChatError(null);
      try {
        const chat = await openOrCreateDirectChat(profile, peer);
        setDirectChats((prev) => {
          const exists = prev.some((c) => c.id === chat.id);
          return exists ? prev.map((c) => (c.id === chat.id ? chat : c)) : [chat, ...prev];
        });
        setActiveDirectChatId(chat.id);
      } catch (err) {
        console.error('Failed to open direct chat:', err);
        setChatError(tRef.current.errorProfileSaveFailed);
      }
    },
    [],
  );

  const sendOrRetryDirectMessage = useCallback(
    async (text: string, retryId?: string) => {
      const user = firebaseUserRef.current;
      const profile = userProfileRef.current;
      if (!activeDirectChatId || !user || !profile) return;
      const clean = text.trim();
      if (!clean) return;

      const msgId =
        retryId || toSafeDocId(`dm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
      const optimistic: DirectChatMessage = {
        id: msgId,
        chatId: activeDirectChatId,
        senderId: user.uid,
        senderName: profile.displayName,
        senderUsername: profile.username || '',
        avatarAccent: profile.avatarAccent,
        text: clean,
        createdAtMs: Date.now(),
        deliveryStatus: 'sending',
      };

      setPendingDirectMessages((prev) => [
        ...prev.filter((m) => m.id !== msgId),
        optimistic,
      ]);
      setChatSending(true);
      setChatError(null);
      try {
        await sendDirectChatMessage({
          chatId: activeDirectChatId,
          senderId: user.uid,
          senderName: profile.displayName,
          senderUsername: profile.username || '',
          avatarAccent: profile.avatarAccent,
          text: clean,
          messageId: msgId,
        });
      } catch (err) {
        console.error('Failed to send direct chat message:', err);
        setPendingDirectMessages((prev) =>
          prev.map((m) => (m.id === msgId ? { ...m, deliveryStatus: 'failed' } : m)),
        );
      } finally {
        setChatSending(false);
      }
    },
    [activeDirectChatId],
  );

  const handleSendDirectMessage = useCallback(
    async (text: string) => {
      await sendOrRetryDirectMessage(text);
    },
    [sendOrRetryDirectMessage],
  );

  const handleRetryDirectMessage = useCallback(
    (msg: RoomChatMessage) => {
      void sendOrRetryDirectMessage(msg.text, msg.id);
    },
    [sendOrRetryDirectMessage],
  );

  const handleToggleDirectMessageReaction = useCallback(
    (message: RoomChatMessage, emoji: RoomMessageReactionEmoji) => {
      const user = firebaseUserRef.current;
      if (!activeDirectChatId || !user) return;
      void toggleDirectMessageReaction({
        chatId: activeDirectChatId,
        messageId: message.id,
        emoji,
        userId: user.uid,
        currentReactions: message.reactions,
      }).catch((err) => {
        console.error('Failed to toggle direct message reaction:', err);
      });
    },
    [activeDirectChatId],
  );

  const handleChangeChatBg = useCallback((bg: ChatBackgroundId) => {
    setChatBg(bg);
    try {
      localStorage.setItem('koinot_chat_bg', bg);
    } catch {
      // ignore storage errors
    }
  }, []);

  const hasActiveFx = useMemo(
    () =>
      audioFx.spatial8D ||
      audioFx.slowedReverb ||
      audioFx.bassBoost ||
      audioFx.ambientSound !== 'off' ||
      audioFx.eqGains.some((g) => g !== 0),
    [audioFx],
  );

  const sleepDimOpacity = useMemo(() => {
    if (sleepSecondsLeft === null || sleepSecondsLeft > 15) return 0;
    return Math.max(0, Math.min(0.82, (1 - sleepSecondsLeft / 15) * 0.82));
  }, [sleepSecondsLeft]);

  const handleToggleFullscreen = useCallback(async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // Ignore if blocked
      }
      setIsFullscreen(false);
      setDockCollapsed(false);
      return;
    }

    try {
      await document.documentElement.requestFullscreen();
      setIsFullscreen(true);
      setDockCollapsed(true);
    } catch {
      // In restricted iframe contexts fallback cleanly to pure cinema viewport mode
      setIsFullscreen((v) => !v);
      setDockCollapsed((v) => !v);
    }
  }, []);

  const handleAdjustLyricNudge = useCallback((deltaOrReset: number | 'reset') => {
    if (deltaOrReset === 'reset') {
      setUserLyricNudge(0);
      return;
    }
    setUserLyricNudge((prev) => {
      const next = Number((prev + deltaOrReset).toFixed(1));
      return Math.max(-15, Math.min(15, next));
    });
  }, []);

  const isPreviewClip = Boolean(
    currentTrack &&
      currentTrack.source === 'search' &&
      currentTrack.isFullTrack !== true,
  );

  const hasDurationMismatch = Boolean(
    !isPreviewClip &&
      duration > 45 &&
      matchedLyricDuration !== null &&
      matchedLyricDuration > 45 &&
      Math.abs(duration - matchedLyricDuration) > 10,
  );

  const hasLyrics =
    syncedLyrics.length > 0 &&
    !hasDurationMismatch &&
    (!isPreviewClip || lyricsAligned || isAligningLyrics);

  const { activeLyricText, nextLyricText } = useMemo(() => {
    if (!lyricsEnabled || isMicActive || !currentTrack || hasDurationMismatch) {
      return { activeLyricText: null, nextLyricText: null };
    }
    if (isPreviewClip && !lyricsAligned) {
      if (isAligningLyrics && syncedLyrics.length > 0) {
        return { activeLyricText: t.aligningLyrics, nextLyricText: null };
      }
      return { activeLyricText: null, nextLyricText: null };
    }

    if (syncedLyrics.length === 0) {
      return { activeLyricText: null, nextLyricText: null };
    }

    const effectiveTime = Math.max(0, currentTime + lyricOffset + userLyricNudge);

    let idx = -1;
    for (let i = 0; i < syncedLyrics.length; i++) {
      if (syncedLyrics[i].time <= effectiveTime + 0.12) {
        idx = i;
      } else {
        break;
      }
    }
    if (idx === -1) {
      return {
        activeLyricText: '♪ ...',
        nextLyricText: syncedLyrics[0]?.text ?? null,
      };
    }
    return {
      activeLyricText: syncedLyrics[idx]?.text ?? null,
      nextLyricText: syncedLyrics[idx + 1]?.text ?? null,
    };
  }, [
    lyricsEnabled,
    isMicActive,
    currentTrack,
    hasDurationMismatch,
    isPreviewClip,
    lyricsAligned,
    isAligningLyrics,
    lyricOffset,
    userLyricNudge,
    syncedLyrics,
    currentTime,
    t.aligningLyrics,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (adminPanelOpen) {
        if (e.key === 'Escape') {
          setAdminPanelOpen(false);
        }
        return;
      }
      if (studioModalOpen) {
        if (e.key === 'Escape') {
          setStudioModalOpen(false);
        }
        return;
      }
      if (chatModalOpen) {
        if (e.key === 'Escape') {
          setChatModalOpen(false);
        }
        return;
      }
      if (profileModalOpen) {
        if (e.key === 'Escape' && !isOnboardingProfile) {
          setProfileModalOpen(false);
        }
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        void handleTogglePlay();
      } else if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((v) => !v);
      } else if (e.key === 'f' || e.key === 'F') {
        void handleToggleFullscreen();
      } else if (e.key === 'm' || e.key === 'M') {
        handleToggleMute();
      } else if (e.key === '1') {
        setCameraView('galaxy');
      } else if (e.key === '2') {
        handleChangeCameraView('planet');
      } else if (e.key === '3') {
        setCameraView('core');
      } else if (e.key === '4') {
        setCameraView('voyage');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    adminPanelOpen,
    studioModalOpen,
    chatModalOpen,
    profileModalOpen,
    isOnboardingProfile,
    handleChangeCameraView,
    handleToggleFullscreen,
    handleToggleMute,
    handleTogglePlay,
  ]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#04060f]">
      <UniverseViewport
        paletteId={paletteId}
        cameraView={cameraView}
        planetFocusIndex={planetFocusIndex}
        sampleAudio={sampleAudio}
        onDropFiles={handleUploadFiles}
        onPlanetSelected={handlePlanetSelected}
      />

      <CosmicEffectsOverlay
        paletteId={paletteId}
        visualFx={visualFx}
        sleepDimOpacity={sleepDimOpacity}
        reactionBurst={reactionBurst}
        getAudioSnapshot={getAudioSnapshot}
      />

      <ControlDock
        tracks={tracks}
        favorites={favorites}
        playlists={playlists}
        history={history}
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        isMicActive={isMicActive}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        isMuted={isMuted}
        isRepeat={isRepeat}
        isShuffle={isShuffle}
        cameraView={cameraView}
        planetFocusIndex={planetFocusIndex}
        paletteId={paletteId}
        autoPalette={autoPalette}
        lyricsEnabled={lyricsEnabled}
        hasLyrics={hasLyrics}
        activeLyricText={activeLyricText}
        nextLyricText={nextLyricText}
        lyricNudgeSeconds={userLyricNudge}
        onAdjustLyricNudge={handleAdjustLyricNudge}
        isFullscreen={isFullscreen}
        dockCollapsed={dockCollapsed}
        errorMessage={errorMessage}
        language={language}
        t={t}
        userProfile={userProfile}
        isSignedIn={Boolean(firebaseUser)}
        isAdmin={isAdmin}
        hasActiveFx={hasActiveFx}
        sleepSecondsLeft={sleepSecondsLeft}
        unreadChatCount={unreadChatCount}
        chatOpen={chatModalOpen}
        onOpenStudio={() => setStudioModalOpen(true)}
        onOpenChat={() => {
          setChatError(null);
          setChatModalOpen(true);
        }}
        onCreatePlaylist={handleCreatePlaylist}
        onDeletePlaylist={handleDeletePlaylist}
        onAddCurrentToPlaylist={handleAddCurrentToPlaylist}
        onPlayPlaylist={handlePlayPlaylist}
        onClearHistory={handleClearHistory}
        onOpenProfile={() => {
          setAuthError(null);
          setProfileSaveError(null);
          setProfileModalOpen(true);
        }}
        onOpenAdmin={() => setAdminPanelOpen(true)}
        onSearchQuery={handleSearchQuery}
        onTogglePlay={() => void handleTogglePlay()}
        onPrevTrack={handlePrevTrack}
        onNextTrack={handleNextTrack}
        onSelectTrack={handleSelectTrack}
        onRemoveTrack={handleRemoveTrack}
        onToggleFavorite={handleToggleFavorite}
        onPlaySearchResult={handlePlaySearchResult}
        onSeek={handleSeek}
        onVolumeChange={handleVolumeChange}
        onToggleMute={handleToggleMute}
        onToggleRepeat={() => setIsRepeat((v) => !v)}
        onToggleShuffle={() => setIsShuffle((v) => !v)}
        onToggleMic={() => void handleToggleMic()}
        onUploadFiles={handleUploadFiles}
        onAddUrlTrack={handleAddUrlTrack}
        onDownloadTrack={handleDownloadTrack}
        onChangeCameraView={handleChangeCameraView}
        onChangePalette={handleManualPaletteChange}
        onToggleAutoPalette={() => setAutoPalette((v) => !v)}
        onToggleLyrics={() => setLyricsEnabled((v) => !v)}
        onToggleFullscreen={() => void handleToggleFullscreen()}
        onToggleDock={() => setDockCollapsed((v) => !v)}
        onClearError={() => setErrorMessage(null)}
      />

      <AudioStudioModal
        open={studioModalOpen}
        audioFx={audioFx}
        visualFx={visualFx}
        sleepSecondsLeft={sleepSecondsLeft}
        t={t}
        onChangeAudioFx={handleChangeAudioFx}
        onChangeVisualFx={setVisualFx}
        onSetSleepTimerMinutes={handleSetSleepTimerMinutes}
        onResetAll={handleResetStudio}
        onClose={() => setStudioModalOpen(false)}
      />

      <DirectChatModal
        open={chatModalOpen}
        isSignedIn={Boolean(firebaseUser)}
        currentUserId={firebaseUser?.uid ?? null}
        userProfile={userProfile}
        chats={directChats}
        activeChat={activeDirectChat}
        messages={mergedDirectMessages}
        chatSending={chatSending}
        chatError={chatError}
        chatBg={chatBg}
        t={t}
        onSelectChat={(chatId) => setActiveDirectChatId(chatId)}
        onStartChatWithUser={handleStartDirectChatWithUser}
        onSendMessage={handleSendDirectMessage}
        onRetryMessage={handleRetryDirectMessage}
        onToggleMessageReaction={handleToggleDirectMessageReaction}
        onChangeChatBg={handleChangeChatBg}
        onOpenSignIn={() => setProfileModalOpen(true)}
        onClose={() => setChatModalOpen(false)}
      />

      <ProfileModal
        open={profileModalOpen}
        isOnboarding={isOnboardingProfile}
        isSignedIn={Boolean(firebaseUser)}
        isAdmin={isAdmin}
        isSigningIn={isSigningIn}
        isSaving={isSavingProfile}
        authError={authError}
        profileSaveError={profileSaveError}
        userUid={firebaseUser?.uid ?? null}
        userEmail={firebaseUser?.email ?? null}
        userPhotoUrl={firebaseUser?.photoURL ?? null}
        defaultDisplayName={
          firebaseUser?.displayName ||
          firebaseUser?.email?.split('@')[0] ||
          ''
        }
        profile={userProfile}
        language={language}
        favorites={favorites}
        history={history}
        currentTrackId={currentTrackId}
        isPlaying={isPlaying}
        t={t}
        onChangeLanguage={handleChangeLanguage}
        onSignInGoogle={() => void handleSignInGoogle()}
        onSaveProfile={handleSaveProfile}
        onSelectTrack={(track) => {
          handleSelectTrack(track);
        }}
        onToggleFavorite={handleToggleFavorite}
        onClearHistory={handleClearHistory}
        onOpenAdmin={() => setAdminPanelOpen(true)}
        onSignOut={() => void handleSignOut()}
        onClose={() => {
          if (!isOnboardingProfile) setProfileModalOpen(false);
        }}
      />

      {isAdmin && (
        <AdminPanel
          open={adminPanelOpen}
          t={t}
          onClose={() => setAdminPanelOpen(false)}
        />
      )}
    </main>
  );
}
