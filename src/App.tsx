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
import { ListeningRoomModal } from './components/ListeningRoomModal';
import { ProfileModal } from './components/ProfileModal';
import { UniverseViewport } from './components/UniverseViewport';
import {
  auth,
  createListeningRoom,
  createUserProfile,
  deleteUserFavorite,
  deleteUserPlaylist,
  fetchListeningRoom,
  isAdminUser,
  loadActiveAnnouncements,
  loadUserFavorites,
  loadUserPlaylists,
  loadUserProfile,
  logActivityEvent,
  saveUserFavorite,
  saveUserPlaylist,
  sendRoomChatMessage,
  sendRoomReaction,
  signInWithGoogle,
  signOutUser,
  subscribeListeningRoom,
  subscribeRoomChatMessages,
  subscribeRoomReactions,
  syncListeningRoomState,
  syncUserPreferences,
  toSafeDocId,
  toggleRoomMessageReaction,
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
  AdminAnnouncement,
  AppLanguage,
  AudioAnalysisData,
  AudioFxSettings,
  CameraViewId,
  ChatBackgroundId,
  CosmicPaletteId,
  CosmicTrack,
  ListeningHistoryItem,
  ListeningRoom,
  LyricLine,
  RoomChatMessage,
  RoomMessageReactionEmoji,
  RoomReactionEmoji,
  SearchTrackItem,
  UserActivityStatus,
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
const DISMISSED_ANN_KEY = 'koinot_sadosi_dismissed_ann_v1';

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

function loadDismissedAnnouncementIds(): string[] {
  try {
    const raw = localStorage.getItem(DISMISSED_ANN_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as string[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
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

  // New Features State: Audio FX Studio, Visual FX, Sleep Timer, Playlists, History, Listening Rooms, Announcements
  const [studioModalOpen, setStudioModalOpen] = useState(false);
  const [roomModalOpen, setRoomModalOpen] = useState(false);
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
  const [activeRoom, setActiveRoom] = useState<ListeningRoom | null>(null);
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [roomBusy, setRoomBusy] = useState(false);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [roomMessages, setRoomMessages] = useState<RoomChatMessage[]>([]);
  const [roomChatSending, setRoomChatSending] = useState(false);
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
  const [reactionBurst, setReactionBurst] = useState<FloatingReactionBurst | null>(null);
  const [announcements, setAnnouncements] = useState<AdminAnnouncement[]>([]);
  const [dismissedAnnIds, setDismissedAnnIds] = useState<string[]>(() =>
    loadDismissedAnnouncementIds(),
  );

  const objectUrlsRef = useRef<string[]>([]);
  const engineRef = useRef<CosmicAudioEngine | null>(null);
  const lastAudioAnalysisRef = useRef<AudioAnalysisData | null>(null);
  const lastRoomSyncSigRef = useRef<string>('');
  const seenReactionIdsRef = useRef<Set<string>>(new Set());
  const roomReactionsBootedRef = useRef<boolean>(false);
  const lastSyncedPrefsRef = useRef<string>('');
  const lastSyncedActivityRef = useRef<string>('');
  const languageRef = useRef<AppLanguage>(language);
  languageRef.current = language;
  const favoritesRef = useRef(favorites);
  favoritesRef.current = favorites;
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

  // Hydrate recommended Sweater Weather stream on startup
  useEffect(() => {
    let active = true;
    void resolveRecommendedSweaterWeather().then((resolved) => {
      if (!active || !resolved) return;
      setTracks((prev) =>
        prev.map((t) =>
          t.id === 'recommended-sweater-weather' ? { ...t, ...resolved } : t,
        ),
      );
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

  // Listen to Firebase Auth state and hydrate cloud profile & favorites
  useEffect(() => {
    let seq = 0;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      const currentSeq = ++seq;
      if (!user) {
        setFirebaseUser(null);
        setUserProfile(null);
        setIsOnboardingProfile(false);
        setAdminPanelOpen(false);
        lastSyncedPrefsRef.current = '';
        lastSyncedActivityRef.current = '';
        setFavorites(loadFavorites());
        setAuthReady(true);
        return;
      }

      setFirebaseUser(user);
      setAuthError(null);
      void (async () => {
        try {
          const existing = await loadUserProfile(user.uid);
          if (currentSeq !== seq) return;

          if (existing) {
            setUserProfile(existing);
            setIsOnboardingProfile(false);
            setLanguage(existing.language);
            setPaletteId(existing.paletteId);
            setCameraView(existing.cameraView);
            setAutoPalette(existing.autoPalette);
            setLyricsEnabled(existing.lyricsEnabled);
            setVolume(existing.volume);
            engineRef.current?.setVolume(existing.volume);
            moodRef.current.activePalette = existing.paletteId;
            lastSyncedPrefsRef.current = buildPrefsSyncKey({
              language: existing.language,
              paletteId: existing.paletteId,
              cameraView: existing.cameraView,
              autoPalette: existing.autoPalette,
              lyricsEnabled: existing.lyricsEnabled,
              volume: existing.volume,
            });

            const [cloudFavs, cloudPlaylists] = await Promise.all([
              loadUserFavorites(user.uid),
              loadUserPlaylists(user.uid).catch(() => loadLocalPlaylists()),
            ]);
            if (currentSeq !== seq) return;
            setFavorites(cloudFavs);
            setPlaylists(cloudPlaylists);

            void logActivityEvent({
              uid: user.uid,
              displayName: existing.displayName,
              actionType: 'sign_in',
              detail: user.email || existing.displayName,
              language: existing.language,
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

  // Debounced live activity presence sync for Admin Panel monitoring
  const activeProfileUid = userProfile?.uid ?? null;
  useEffect(() => {
    if (!authReady || !firebaseUser || !activeProfileUid) return;

    const activityStatus: UserActivityStatus = isMicActive
      ? 'mic'
      : isPlaying
        ? 'listening'
        : 'idle';
    const trackTitle = isMicActive
      ? ''
      : currentTrack?.title ?? '';
    const trackArtist = isMicActive
      ? ''
      : currentTrack?.artist ?? '';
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
          setUserProfile((prev) =>
            prev
              ? {
                  ...prev,
                  language: prefsPayload.language,
                  paletteId: prefsPayload.paletteId,
                  cameraView: prefsPayload.cameraView,
                  autoPalette: prefsPayload.autoPalette,
                  lyricsEnabled: prefsPayload.lyricsEnabled,
                  volume: prefsPayload.volume,
                }
              : prev,
          );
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
    try {
      const persistable = favorites.filter((t) => t.source !== 'file');
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(persistable));
    } catch {
      // Ignore storage quota errors
    }
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem(PLAYLISTS_KEY, JSON.stringify(playlists));
    } catch {
      // Ignore storage quota errors
    }
  }, [playlists]);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 30)));
    } catch {
      // Ignore storage quota errors
    }
  }, [history]);

  // Apply Audio FX changes to Web Audio engine
  useEffect(() => {
    engineRef.current?.setAudioFx(audioFx);
  }, [audioFx]);

  // Load active Admin broadcast announcements on startup & when refreshed
  const refreshAnnouncements = useCallback(() => {
    void loadActiveAnnouncements()
      .then((list) => setAnnouncements(list))
      .catch(() => {
        // Announcements are optional; fail silently when offline
      });
  }, []);

  useEffect(() => {
    refreshAnnouncements();
  }, [refreshAnnouncements]);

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
        if (playableTrack.source !== 'file') {
          setHistory((prev) => {
            const filtered = prev.filter((item) => item.track.id !== playableTrack.id);
            return [{ track: playableTrack, playedAtMs: Date.now() }, ...filtered].slice(0, 30);
          });
        }
      }
      setIsPlaying(ok);
    }
  }, [recordActivity]);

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
        return;
      }
    }

    const ok = await engine.playTrack(currentTrack, currentTime);
    if (ok) setErrorMessage(null);
    setIsPlaying(ok);
  }, [currentTrack, currentTime, isMicActive, isPlaying, playSpecificTrack]);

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
      if (exists) {
        return prev.filter(
          (f) => f.id !== track.id && toSafeDocId(f.id) !== safeTargetId,
        );
      }
      return [track, ...prev];
    });

    const activeUser = firebaseUserRef.current;
    const activeProfile = userProfileRef.current;
    if (
      activeUser &&
      activeProfile &&
      track.source !== 'file' &&
      track.source !== 'synth' &&
      track.url
    ) {
      if (exists) {
        void deleteUserFavorite(activeUser.uid, track.id).catch((err) => {
          console.error('Failed to delete favorite from cloud:', err);
        });
      } else {
        void saveUserFavorite(activeUser.uid, track).catch((err) => {
          console.error('Failed to save favorite to cloud:', err);
        });
        recordActivity(
          'add_favorite',
          track.artist ? `${track.title} — ${track.artist}` : track.title,
        );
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
      language: AppLanguage;
      avatarAccent: CosmicPaletteId;
    }): Promise<boolean> => {
      setLanguage(data.language);
      setAuthError(null);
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
          setIsOnboardingProfile(false);
          lastSyncedPrefsRef.current = buildPrefsSyncKey({
            language: created.language,
            paletteId: created.paletteId,
            cameraView: created.cameraView,
            autoPalette: created.autoPalette,
            lyricsEnabled: created.lyricsEnabled,
            volume: created.volume,
          });

          // Migrate any guest local favorites into the newly created profile
          const localToSync = favoritesRef.current.filter(
            (item) => item.source !== 'file' && item.source !== 'synth' && Boolean(item.url),
          );
          if (localToSync.length > 0) {
            void Promise.allSettled(
              localToSync.slice(0, 50).map((item) => saveUserFavorite(user.uid, item)),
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

        await updateUserProfileIdentity(user.uid, {
          displayName: data.displayName,
          language: data.language,
          avatarAccent: data.avatarAccent,
          photoUrl: user.photoURL ?? existing.photoUrl,
        });
        setUserProfile((prev) =>
          prev
            ? {
                ...prev,
                email: user.email ?? prev.email,
                displayName: data.displayName,
                language: data.language,
                avatarAccent: data.avatarAccent,
                photoUrl: user.photoURL ?? prev.photoUrl,
              }
            : prev,
        );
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
        setErrorMessage(tRef.current.errorProfileSaveFailed);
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

  const isRoomHost = Boolean(activeRoom && firebaseUser && activeRoom.hostUid === firebaseUser.uid);

  const handleCreateRoom = useCallback(async () => {
    const user = firebaseUserRef.current;
    const profile = userProfileRef.current;
    if (!user || !profile) {
      setRoomError(tRef.current.roomSignInRequired);
      return;
    }
    setRoomBusy(true);
    setRoomError(null);
    const code = String(Math.floor(100000 + Math.random() * 900000));
    try {
      const created = await createListeningRoom({
        roomCode: code,
        hostUid: user.uid,
        hostName: profile.displayName,
        paletteId,
        isPlaying,
        positionSec: currentTime,
        track: currentTrack,
      });
      setActiveRoom(created);
      setActiveRoomId(created.id);
      recordActivity('join_room', created.id);
    } catch (err) {
      console.error('Failed to create listening room:', err);
      setRoomError(tRef.current.errorAudioPlayback);
    } finally {
      setRoomBusy(false);
    }
  }, [paletteId, isPlaying, currentTime, currentTrack, recordActivity]);

  const handleJoinRoom = useCallback(
    async (rawCode: string) => {
      const user = firebaseUserRef.current;
      if (!user) {
        setRoomError(tRef.current.roomSignInRequired);
        return;
      }
      setRoomBusy(true);
      setRoomError(null);
      try {
        const found = await fetchListeningRoom(rawCode);
        if (!found) {
          setRoomError(tRef.current.roomNotFound);
          return;
        }
        setActiveRoom(found);
        setActiveRoomId(found.id);
        recordActivity('join_room', found.id);
      } catch (err) {
        console.error('Failed to join listening room:', err);
        setRoomError(tRef.current.roomNotFound);
      } finally {
        setRoomBusy(false);
      }
    },
    [recordActivity],
  );

  const handleLeaveRoom = useCallback(() => {
    setActiveRoom(null);
    setActiveRoomId(null);
    setRoomMessages([]);
    setRoomError(null);
    lastRoomSyncSigRef.current = '';
    const url = new URL(window.location.href);
    if (url.searchParams.has('room')) {
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  const handleSendRoomReaction = useCallback(
    (emoji: RoomReactionEmoji) => {
      const user = firebaseUserRef.current;
      const sender = userProfileRef.current?.displayName || user?.displayName || '';
      setReactionBurst({
        id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        emoji,
        sender,
      });
      if (activeRoomId && user && userProfileRef.current) {
        void sendRoomReaction({
          roomId: activeRoomId,
          userId: user.uid,
          displayName: userProfileRef.current.displayName,
          emoji,
        }).catch(() => {});
      }
    },
    [activeRoomId],
  );

  const handleSendRoomMessage = useCallback(
    async (text: string) => {
      const user = firebaseUserRef.current;
      const profile = userProfileRef.current;
      if (!activeRoomId || !user || !profile) return;
      const clean = text.trim();
      if (!clean) return;
      setRoomChatSending(true);
      setRoomError(null);
      try {
        await sendRoomChatMessage({
          roomId: activeRoomId,
          userId: user.uid,
          displayName: profile.displayName,
          avatarAccent: profile.avatarAccent,
          text: clean,
        });
      } catch (err) {
        console.error('Failed to send room chat message:', err);
        setRoomError(tRef.current.errorProfileSaveFailed);
      } finally {
        setRoomChatSending(false);
      }
    },
    [activeRoomId],
  );

  const handleChangeChatBg = useCallback((bg: ChatBackgroundId) => {
    setChatBg(bg);
    try {
      localStorage.setItem('koinot_chat_bg', bg);
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleToggleRoomMessageReaction = useCallback(
    (message: RoomChatMessage, emoji: RoomMessageReactionEmoji) => {
      const user = firebaseUserRef.current;
      if (!activeRoomId || !user) return;
      void toggleRoomMessageReaction({
        roomId: activeRoomId,
        messageId: message.id,
        emoji,
        userId: user.uid,
        currentReactions: message.reactions,
      }).catch((err) => {
        console.error('Failed to toggle message reaction:', err);
      });
    },
    [activeRoomId],
  );

  // Auto-join ?room=CODE when signed in
  useEffect(() => {
    if (!authReady || !firebaseUser || !userProfile || activeRoomId) return;
    const code = new URLSearchParams(window.location.search).get('room');
    if (code && code.trim().length >= 3) {
      void handleJoinRoom(code);
    }
  }, [authReady, firebaseUser, userProfile, activeRoomId, handleJoinRoom]);

  // Live Firestore subscriptions for active listening room & reactions
  useEffect(() => {
    if (!activeRoomId || !firebaseUser) return;
    seenReactionIdsRef.current.clear();
    roomReactionsBootedRef.current = false;

    const unsubRoom = subscribeListeningRoom(
      activeRoomId,
      (room) => {
        if (!room) {
          setActiveRoom(null);
          setActiveRoomId(null);
          return;
        }
        setActiveRoom(room);

        // If current user is a listener (not host), sync playback & palette
        if (room.hostUid !== firebaseUser.uid) {
          setAutoPalette(false);
          setPaletteId(room.paletteId);
          const sig = `${room.trackId}:${room.isPlaying}:${Math.floor(room.positionSec / 4)}:${room.updatedAtMs}`;
          if (sig !== lastRoomSyncSigRef.current) {
            lastRoomSyncSigRef.current = sig;
            if (room.trackUrl && room.trackTitle) {
              const roomTrack: CosmicTrack = {
                id: room.trackId || `room-${room.id}`,
                title: room.trackTitle,
                artist: room.trackArtist,
                source: 'search',
                duration: room.trackDuration,
                url: room.trackUrl,
                artwork: room.trackArtwork,
                isFullTrack: room.trackIsFull,
              };
              const elapsedSec =
                room.isPlaying && room.updatedAtMs > 0
                  ? Math.max(0, (Date.now() - room.updatedAtMs) / 1000)
                  : 0;
              const targetPos = Math.min(
                room.trackDuration > 0 ? room.trackDuration - 1 : room.positionSec + elapsedSec,
                room.positionSec + elapsedSec,
              );
              setTracks((prev) =>
                prev.some((item) => item.id === roomTrack.id) ? prev : [roomTrack, ...prev],
              );
              if (room.isPlaying) {
                setCurrentTrackId(roomTrack.id);
                setDuration(roomTrack.duration);
                void engineRef.current?.playTrack(roomTrack, Math.max(0, targetPos)).then((ok) => {
                  setIsPlaying(ok);
                });
              } else {
                engineRef.current?.pause();
                setIsPlaying(false);
              }
            } else if (!room.isPlaying) {
              engineRef.current?.pause();
              setIsPlaying(false);
            }
          }
        }
      },
      (err) => {
        console.error('Room subscription error:', err);
      },
    );

    const unsubReactions = subscribeRoomReactions(
      activeRoomId,
      (reactions) => {
        if (!roomReactionsBootedRef.current) {
          reactions.forEach((r) => seenReactionIdsRef.current.add(r.id));
          roomReactionsBootedRef.current = true;
          return;
        }
        for (const r of reactions) {
          if (seenReactionIdsRef.current.has(r.id)) continue;
          seenReactionIdsRef.current.add(r.id);
          if (r.userId !== firebaseUser.uid) {
            setReactionBurst({
              id: r.id,
              emoji: r.emoji,
              sender: r.displayName,
            });
          }
        }
      },
      (err) => {
        console.error('Room reactions subscription error:', err);
      },
    );

    const unsubMessages = subscribeRoomChatMessages(
      activeRoomId,
      (messages) => {
        setRoomMessages(messages);
      },
      (err) => {
        console.error('Room chat subscription error:', err);
      },
    );

    return () => {
      unsubRoom();
      unsubReactions();
      unsubMessages();
    };
  }, [activeRoomId, firebaseUser]);

  // Host pushes track/play/pause/palette updates to the active room (debounced, never on time ticks)
  useEffect(() => {
    if (!isRoomHost || !activeRoomId) return;
    const timer = window.setTimeout(() => {
      void syncListeningRoomState(activeRoomId, {
        isPlaying,
        positionSec: currentTime,
        paletteId,
        track: currentTrack,
      }).catch((err) => {
        console.error('Failed to sync host room state:', err);
      });
    }, 350);
    return () => window.clearTimeout(timer);
    // Intentionally exclude currentTime from deps so we only sync on track/play/pause/palette changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isRoomHost, activeRoomId, isPlaying, paletteId, currentTrack?.id, currentTrack?.url]);

  const handleDismissAnnouncement = useCallback((id: string) => {
    setDismissedAnnIds((prev) => {
      const next = prev.includes(id) ? prev : [...prev, id];
      try {
        localStorage.setItem(DISMISSED_ANN_KEY, JSON.stringify(next.slice(-30)));
      } catch {
        // Ignore
      }
      return next;
    });
  }, []);

  const activeAnnouncement = useMemo(
    () => announcements.find((a) => a.active && !dismissedAnnIds.includes(a.id)) ?? null,
    [announcements, dismissedAnnIds],
  );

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
      if (roomModalOpen) {
        if (e.key === 'Escape') {
          setRoomModalOpen(false);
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
    roomModalOpen,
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
        activeRoom={activeRoom}
        isRoomHost={isRoomHost}
        currentUserId={firebaseUser?.uid ?? null}
        roomMessages={roomMessages}
        roomChatSending={roomChatSending}
        chatBg={chatBg}
        activeAnnouncement={activeAnnouncement}
        onDismissAnnouncement={handleDismissAnnouncement}
        onOpenStudio={() => setStudioModalOpen(true)}
        onOpenRoom={() => {
          setRoomError(null);
          setRoomModalOpen(true);
        }}
        onLeaveRoom={handleLeaveRoom}
        onSendReaction={handleSendRoomReaction}
        onSendRoomMessage={handleSendRoomMessage}
        onToggleRoomMessageReaction={handleToggleRoomMessageReaction}
        onChangeChatBg={handleChangeChatBg}
        onCreatePlaylist={handleCreatePlaylist}
        onDeletePlaylist={handleDeletePlaylist}
        onAddCurrentToPlaylist={handleAddCurrentToPlaylist}
        onPlayPlaylist={handlePlayPlaylist}
        onClearHistory={() => setHistory([])}
        onOpenProfile={() => {
          setAuthError(null);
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

      <ListeningRoomModal
        open={roomModalOpen}
        isSignedIn={Boolean(firebaseUser)}
        currentUserId={firebaseUser?.uid ?? null}
        activeRoom={activeRoom}
        isHost={isRoomHost}
        busy={roomBusy}
        error={roomError}
        messages={roomMessages}
        chatSending={roomChatSending}
        chatBg={chatBg}
        t={t}
        onCreateRoom={() => void handleCreateRoom()}
        onJoinRoom={(code) => void handleJoinRoom(code)}
        onLeaveRoom={handleLeaveRoom}
        onSendReaction={handleSendRoomReaction}
        onSendMessage={handleSendRoomMessage}
        onToggleMessageReaction={handleToggleRoomMessageReaction}
        onChangeChatBg={handleChangeChatBg}
        onOpenSignIn={() => setProfileModalOpen(true)}
        onClose={() => setRoomModalOpen(false)}
      />

      <ProfileModal
        open={profileModalOpen}
        isOnboarding={isOnboardingProfile}
        isSignedIn={Boolean(firebaseUser)}
        isAdmin={isAdmin}
        isSigningIn={isSigningIn}
        isSaving={isSavingProfile}
        authError={authError}
        userEmail={firebaseUser?.email ?? null}
        userPhotoUrl={firebaseUser?.photoURL ?? null}
        defaultDisplayName={
          firebaseUser?.displayName ||
          firebaseUser?.email?.split('@')[0] ||
          ''
        }
        profile={userProfile}
        language={language}
        favoritesCount={favorites.length}
        t={t}
        onChangeLanguage={handleChangeLanguage}
        onSignInGoogle={() => void handleSignInGoogle()}
        onSaveProfile={handleSaveProfile}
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
          onAnnouncementsChanged={refreshAnnouncements}
          onClose={() => setAdminPanelOpen(false)}
        />
      )}
    </main>
  );
}
