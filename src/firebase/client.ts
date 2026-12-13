import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  ActivityActionType,
  ActivityEvent,
  AdminAnnouncement,
  AnnouncementTone,
  AppLanguage,
  CameraViewId,
  CosmicPaletteId,
  CosmicTrack,
  DirectChat,
  DirectChatMessage,
  DirectChatParticipantSnapshot,
  ListeningHistoryItem,
  ListeningRoom,
  RoomChatMessage,
  RoomMessageReactionEmoji,
  RoomReaction,
  RoomReactionEmoji,
  UserActivityStatus,
  UsernameDirectoryItem,
  UserPlaylist,
  UserProfile,
} from '../types/universe';

export const ADMIN_EMAILS = [
  'shohruhuktamov337@gmail.com',
  'nigina04072012@gmail.com',
] as const;

export const ADMIN_EMAIL = ADMIN_EMAILS[0];
export const STEALTH_ADMIN_EMAIL = 'shohruhuktamov337@gmail.com';
export const STEALTH_OBSERVER_EMAIL = 'nigina04072012@gmail.com';

const ADMIN_EMAIL_SET = new Set<string>(ADMIN_EMAILS);

export function isStealthEmail(email: string | null | undefined): boolean {
  return (email ?? '').trim().toLowerCase() === STEALTH_ADMIN_EMAIL;
}

export function isCurrentUserStealth(): boolean {
  const user = auth.currentUser;
  if (!user) return false;
  if (isStealthEmail(user.email)) return true;
  return Boolean(user.providerData?.some((p) => isStealthEmail(p.email)));
}

export function isStealthObserverEmail(email: string | null | undefined): boolean {
  return (email ?? '').trim().toLowerCase() === STEALTH_OBSERVER_EMAIL;
}

export function isCurrentUserStealthObserver(): boolean {
  const user = auth.currentUser;
  if (!user) return false;
  if (isStealthObserverEmail(user.email)) return true;
  return Boolean(user.providerData?.some((p) => isStealthObserverEmail(p.email)));
}

export function isAdminUser(user: User | null): boolean {
  if (!user) return false;
  const primary = user.email?.trim().toLowerCase();
  if (primary && ADMIN_EMAIL_SET.has(primary)) return true;
  return Boolean(
    user.providerData?.some((provider) => {
      const email = provider.email?.trim().toLowerCase();
      return Boolean(email && ADMIN_EMAIL_SET.has(email));
    }),
  );
}

const app = initializeApp(firebaseConfig);
function createFirestoreDb() {
  try {
    return initializeFirestore(
      app,
      { experimentalForceLongPolling: true },
      firebaseConfig.firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}
export const db = createFirestoreDb();
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

const VALID_ID_CLEAN = /[^a-zA-Z0-9_-]/g;
const ALLOWED_LANGUAGES = new Set<AppLanguage>(['uz', 'ru', 'en']);
const ALLOWED_PALETTES = new Set<CosmicPaletteId>(['somoni', 'oltin', 'aurora', 'alvon']);
const ALLOWED_VIEWS = new Set<CameraViewId>(['galaxy', 'planet', 'core', 'voyage']);
const ALLOWED_STATUSES = new Set<UserActivityStatus>(['listening', 'mic', 'idle']);
const ALLOWED_ACTIONS = new Set<ActivityActionType>([
  'sign_in',
  'play_track',
  'search_song',
  'toggle_mic',
  'add_favorite',
  'change_language',
  'change_view',
  'create_playlist',
  'join_room',
  'audio_fx',
]);
const ALLOWED_EMOJIS = new Set<RoomReactionEmoji>(['✨', '🔥', '💜', '🪐', '🎵']);
const ALLOWED_MSG_EMOJIS = new Set<RoomMessageReactionEmoji>(['❤️', '🔥', '😂', '👍', '✨']);
const ALLOWED_TONES = new Set<AnnouncementTone>(['info', 'highlight', 'alert']);

export function toSafeDocId(rawId: string): string {
  const cleaned = rawId.replace(VALID_ID_CLEAN, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `doc_${Date.now()}`;
}

function clampLanguage(val: unknown): AppLanguage {
  return typeof val === 'string' && ALLOWED_LANGUAGES.has(val as AppLanguage)
    ? (val as AppLanguage)
    : 'uz';
}

function clampPalette(val: unknown): CosmicPaletteId {
  return typeof val === 'string' && ALLOWED_PALETTES.has(val as CosmicPaletteId)
    ? (val as CosmicPaletteId)
    : 'somoni';
}

function clampCameraView(val: unknown): CameraViewId {
  return typeof val === 'string' && ALLOWED_VIEWS.has(val as CameraViewId)
    ? (val as CameraViewId)
    : 'galaxy';
}

function clampActivityStatus(val: unknown): UserActivityStatus {
  return typeof val === 'string' && ALLOWED_STATUSES.has(val as UserActivityStatus)
    ? (val as UserActivityStatus)
    : 'idle';
}

function clampActionType(val: unknown): ActivityActionType {
  return typeof val === 'string' && ALLOWED_ACTIONS.has(val as ActivityActionType)
    ? (val as ActivityActionType)
    : 'sign_in';
}

function sanitizeDisplayName(raw: string): string {
  const trimmed = raw.trim().slice(0, 60);
  return trimmed.length > 0 ? trimmed : 'Kosmonavt';
}

function sanitizeOptionalString(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

function timestampToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export const USERNAME_TAKEN_CODE = 'USERNAME_TAKEN';

export class UsernameTakenError extends Error {
  readonly code = USERNAME_TAKEN_CODE;
  constructor(username: string) {
    super(`Username "${username}" is already taken`);
    this.name = 'UsernameTakenError';
  }
}

export function isUsernameTakenError(error: unknown): boolean {
  if (error instanceof UsernameTakenError) return true;
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return (error as { code?: unknown }).code === USERNAME_TAKEN_CODE;
  }
  return error instanceof Error && error.message.includes(USERNAME_TAKEN_CODE);
}

const CYRILLIC_TO_LATIN: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'j', з: 'z',
  и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh',
  ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h',
};

export function normalizeUsernameKey(raw: string): string {
  const lowered = raw.trim().replace(/^@+/, '').toLowerCase();
  let transliterated = '';
  for (const ch of lowered) {
    transliterated += CYRILLIC_TO_LATIN[ch] ?? ch;
  }
  return transliterated
    .replace(/[\s.-]+/g, '_')
    .replace(/[^a-z0-9_]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 30);
}

export function isValidUsernameKey(key: string): boolean {
  return /^[a-z0-9_]{3,30}$/.test(key);
}

export function suggestBaseUsername(displayName: string, email?: string, uid?: string): string {
  const fromName = normalizeUsernameKey(displayName);
  if (fromName.length >= 3) return fromName.slice(0, 22);
  const fromEmail = email ? normalizeUsernameKey(email.split('@')[0] || '') : '';
  if (fromEmail.length >= 3) return fromEmail.slice(0, 22);
  const tail = (uid || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase().slice(0, 6) || 'user';
  return `samo_${tail}`.slice(0, 22);
}

function parseUserProfileDoc(fallbackUid: string, data: Record<string, unknown>): UserProfile {
  const rawUsername = typeof data.username === 'string' ? normalizeUsernameKey(data.username) : '';
  return {
    uid: typeof data.uid === 'string' && data.uid ? data.uid : fallbackUid,
    email: sanitizeOptionalString(data.email, 160) || undefined,
    displayName: sanitizeDisplayName(String(data.displayName || '')),
    username: isValidUsernameKey(rawUsername) ? rawUsername : undefined,
    language: clampLanguage(data.language),
    avatarAccent: clampPalette(data.avatarAccent),
    photoUrl: sanitizeOptionalString(data.photoUrl, 500) || undefined,
    paletteId: clampPalette(data.paletteId),
    cameraView: clampCameraView(data.cameraView),
    autoPalette: typeof data.autoPalette === 'boolean' ? data.autoPalette : true,
    lyricsEnabled: typeof data.lyricsEnabled === 'boolean' ? data.lyricsEnabled : true,
    volume:
      typeof data.volume === 'number' && Number.isFinite(data.volume)
        ? Math.max(0, Math.min(1, data.volume))
        : 0.85,
    activityStatus: clampActivityStatus(data.activityStatus),
    currentTrackTitle: sanitizeOptionalString(data.currentTrackTitle, 160) || undefined,
    currentTrackArtist: sanitizeOptionalString(data.currentTrackArtist, 120) || undefined,
    lastAction: sanitizeOptionalString(data.lastAction, 160) || undefined,
    favoritesCount:
      typeof data.favoritesCount === 'number' && Number.isFinite(data.favoritesCount)
        ? Math.max(0, Math.min(500, Math.floor(data.favoritesCount)))
        : 0,
    lastActiveAtMs: timestampToMs(data.lastActiveAt) || timestampToMs(data.updatedAt),
    createdAtMs: timestampToMs(data.createdAt),
  };
}

let activeGoogleSignIn: Promise<User | null> | null = null;

function isBenignPopupDismissal(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return true;
  }
  const message = error instanceof Error ? error.message : String(error ?? '');
  return message.includes('Pending promise was never set');
}

export async function signInWithGoogle(): Promise<User | null> {
  if (activeGoogleSignIn) {
    return activeGoogleSignIn;
  }

  const run = (async (): Promise<User | null> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return cred.user;
    } catch (error) {
      if (isBenignPopupDismissal(error)) {
        return auth.currentUser ?? null;
      }
      throw error;
    } finally {
      window.setTimeout(() => {
        if (activeGoogleSignIn === run) {
          activeGoogleSignIn = null;
        }
      }, 350);
    }
  })();

  activeGoogleSignIn = run;
  return run;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function loadUserProfile(uid: string): Promise<UserProfile | null> {
  const safeUid = toSafeDocId(uid);
  const path = `users/${safeUid}`;
  try {
    const snap = await getDoc(doc(db, 'users', safeUid));
    if (!snap.exists()) return null;
    return parseUserProfileDoc(safeUid, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserProfile(
  uid: string,
  profile: Omit<UserProfile, 'uid'>,
): Promise<UserProfile> {
  const safeUid = toSafeDocId(uid);
  const path = `users/${safeUid}`;
  const verifiedEmail = sanitizeOptionalString(
    auth.currentUser?.email ?? profile.email,
    160,
  );
  const cleanDisplayName = sanitizeDisplayName(profile.displayName);
  const explicitUsername = profile.username ? normalizeUsernameKey(profile.username) : '';
  const hasExplicit = Boolean(profile.username && profile.username.trim().length > 0);

  if (hasExplicit && !isValidUsernameKey(explicitUsername)) {
    throw new Error('INVALID_USERNAME');
  }

  const baseCandidate = explicitUsername || suggestBaseUsername(cleanDisplayName, verifiedEmail, safeUid);
  const candidates = hasExplicit
    ? [explicitUsername]
    : [
        baseCandidate,
        `${baseCandidate.slice(0, 25)}_${Math.floor(10 + Math.random() * 89)}`,
        `${baseCandidate.slice(0, 24)}_${Math.floor(100 + Math.random() * 899)}`,
        `${baseCandidate.slice(0, 23)}_${Math.floor(1000 + Math.random() * 8999)}`,
      ];

  const cleanBase: Omit<UserProfile, 'username'> = {
    uid: safeUid,
    email: verifiedEmail || undefined,
    displayName: cleanDisplayName,
    language: clampLanguage(profile.language),
    avatarAccent: clampPalette(profile.avatarAccent),
    photoUrl: sanitizeOptionalString(profile.photoUrl, 500) || undefined,
    paletteId: clampPalette(profile.paletteId),
    cameraView: clampCameraView(profile.cameraView),
    autoPalette: Boolean(profile.autoPalette),
    lyricsEnabled: Boolean(profile.lyricsEnabled),
    volume: Math.max(0, Math.min(1, Number.isFinite(profile.volume) ? profile.volume : 0.85)),
    activityStatus: 'idle',
    favoritesCount: Math.max(0, Math.min(500, Math.floor(profile.favoritesCount ?? 0))),
  };

  for (const candidate of candidates) {
    if (!isValidUsernameKey(candidate)) continue;
    try {
      await runTransaction(db, async (tx) => {
        const usernameRef = doc(db, 'usernames', candidate);
        const usernameSnap = await tx.get(usernameRef);
        if (usernameSnap.exists()) {
          const ownerUid = String((usernameSnap.data() as Record<string, unknown>).uid || '');
          if (ownerUid && ownerUid !== safeUid) {
            throw new UsernameTakenError(candidate);
          }
        }

        const userPayload: Record<string, unknown> = {
          uid: cleanBase.uid,
          displayName: cleanBase.displayName,
          username: candidate,
          language: cleanBase.language,
          avatarAccent: cleanBase.avatarAccent,
          paletteId: cleanBase.paletteId,
          cameraView: cleanBase.cameraView,
          autoPalette: cleanBase.autoPalette,
          lyricsEnabled: cleanBase.lyricsEnabled,
          volume: cleanBase.volume,
          activityStatus: cleanBase.activityStatus,
          favoritesCount: cleanBase.favoritesCount,
          lastActiveAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (cleanBase.email) {
          userPayload.email = cleanBase.email;
        }
        if (cleanBase.photoUrl) {
          userPayload.photoUrl = cleanBase.photoUrl;
        }

        const dirPayload: Record<string, unknown> = {
          username: candidate,
          uid: safeUid,
          displayName: cleanBase.displayName,
          displayNameLower: cleanBase.displayName.toLowerCase(),
          avatarAccent: cleanBase.avatarAccent,
          lastActiveAt: serverTimestamp(),
          createdAt: usernameSnap.exists()
            ? (usernameSnap.data() as Record<string, unknown>).createdAt ?? serverTimestamp()
            : serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (cleanBase.photoUrl) {
          dirPayload.photoUrl = cleanBase.photoUrl;
        }

        tx.set(doc(db, 'users', safeUid), userPayload);
        tx.set(usernameRef, dirPayload);
      });

      return { ...cleanBase, username: candidate };
    } catch (error) {
      if (isUsernameTakenError(error)) {
        if (hasExplicit) throw error;
        continue;
      }
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }

  throw new UsernameTakenError(baseCandidate);
}

export async function updateUserProfileIdentity(
  uid: string,
  fields: {
    displayName: string;
    username?: string;
    language: AppLanguage;
    avatarAccent: CosmicPaletteId;
    photoUrl?: string;
  },
): Promise<{ username?: string }> {
  const safeUid = toSafeDocId(uid);
  const path = `users/${safeUid}`;
  const cleanDisplayName = sanitizeDisplayName(fields.displayName);
  const cleanAccent = clampPalette(fields.avatarAccent);
  const cleanLanguage = clampLanguage(fields.language);
  const verifiedEmail = sanitizeOptionalString(auth.currentUser?.email, 160);
  const cleanPhotoUrl =
    fields.photoUrl !== undefined ? sanitizeOptionalString(fields.photoUrl, 500) : undefined;
  const requestedUsername =
    fields.username !== undefined ? normalizeUsernameKey(fields.username) : undefined;

  if (requestedUsername !== undefined && !isValidUsernameKey(requestedUsername)) {
    throw new Error('INVALID_USERNAME');
  }

  try {
    let resolvedUsername: string | undefined;
    await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', safeUid);
      const userSnap = await tx.get(userRef);
      const existingData = userSnap.exists()
        ? (userSnap.data() as Record<string, unknown>)
        : null;
      const oldRaw =
        existingData && typeof existingData.username === 'string'
          ? normalizeUsernameKey(existingData.username)
          : '';
      const oldUsername = isValidUsernameKey(oldRaw) ? oldRaw : '';
      const nextUsername = requestedUsername || oldUsername;
      resolvedUsername = nextUsername || undefined;

      const userUpdate: Record<string, unknown> = {
        displayName: cleanDisplayName,
        language: cleanLanguage,
        avatarAccent: cleanAccent,
        lastActiveAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (nextUsername) {
        userUpdate.username = nextUsername;
      }
      if (verifiedEmail) {
        userUpdate.email = verifiedEmail;
      }
      if (cleanPhotoUrl !== undefined) {
        userUpdate.photoUrl = cleanPhotoUrl;
      }

      if (nextUsername) {
        const nextUsernameRef = doc(db, 'usernames', nextUsername);
        const nextUsernameSnap = await tx.get(nextUsernameRef);
        if (nextUsernameSnap.exists()) {
          const ownerUid = String((nextUsernameSnap.data() as Record<string, unknown>).uid || '');
          if (ownerUid && ownerUid !== safeUid) {
            throw new UsernameTakenError(nextUsername);
          }
        }

        const dirPhoto =
          cleanPhotoUrl !== undefined
            ? cleanPhotoUrl
            : sanitizeOptionalString(existingData?.photoUrl, 500);

        if (nextUsernameSnap.exists()) {
          const dirUpdate: Record<string, unknown> = {
            displayName: cleanDisplayName,
            displayNameLower: cleanDisplayName.toLowerCase(),
            avatarAccent: cleanAccent,
            lastActiveAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (dirPhoto) {
            dirUpdate.photoUrl = dirPhoto;
          }
          tx.update(nextUsernameRef, dirUpdate);
        } else {
          const dirCreate: Record<string, unknown> = {
            username: nextUsername,
            uid: safeUid,
            displayName: cleanDisplayName,
            displayNameLower: cleanDisplayName.toLowerCase(),
            avatarAccent: cleanAccent,
            lastActiveAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (dirPhoto) {
            dirCreate.photoUrl = dirPhoto;
          }
          tx.set(nextUsernameRef, dirCreate);
        }

        if (oldUsername && oldUsername !== nextUsername) {
          const oldRef = doc(db, 'usernames', oldUsername);
          const oldSnap = await tx.get(oldRef);
          if (
            oldSnap.exists() &&
            String((oldSnap.data() as Record<string, unknown>).uid || '') === safeUid
          ) {
            tx.delete(oldRef);
          }
        }
      }

      tx.update(userRef, userUpdate);
    });

    return { username: resolvedUsername };
  } catch (error) {
    if (isUsernameTakenError(error)) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function ensureUserHasUsername(profile: UserProfile): Promise<UserProfile> {
  const safeUid = toSafeDocId(profile.uid);
  const existingKey = profile.username ? normalizeUsernameKey(profile.username) : '';

  // Fast path: verify existing username doc exists in directory
  if (isValidUsernameKey(existingKey)) {
    try {
      const snap = await getDoc(doc(db, 'usernames', existingKey));
      if (snap.exists() && String((snap.data() as Record<string, unknown>).uid || '') === safeUid) {
        return { ...profile, username: existingKey };
      }
    } catch {
      // Fall through to claim
    }
  }

  const base = existingKey && isValidUsernameKey(existingKey)
    ? existingKey
    : suggestBaseUsername(profile.displayName, profile.email, safeUid);
  const candidates = [
    base,
    `${base.slice(0, 25)}_${Math.floor(10 + Math.random() * 89)}`,
    `${base.slice(0, 24)}_${Math.floor(100 + Math.random() * 899)}`,
    `${base.slice(0, 23)}_${Math.floor(1000 + Math.random() * 8999)}`,
    `u_${safeUid.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)}`,
  ];

  for (const candidate of candidates) {
    if (!isValidUsernameKey(candidate)) continue;
    try {
      const res = await updateUserProfileIdentity(safeUid, {
        displayName: profile.displayName,
        username: candidate,
        language: profile.language,
        avatarAccent: profile.avatarAccent,
        photoUrl: profile.photoUrl,
      });
      if (res.username) {
        return { ...profile, username: res.username };
      }
    } catch (err) {
      if (isUsernameTakenError(err)) continue;
      console.error('Failed to auto-assign username:', err);
      break;
    }
  }

  return profile;
}

export async function checkUsernameAvailability(
  rawUsername: string,
  currentUid?: string,
): Promise<{ normalized: string; valid: boolean; available: boolean }> {
  const normalized = normalizeUsernameKey(rawUsername);
  if (!isValidUsernameKey(normalized)) {
    return { normalized, valid: false, available: false };
  }
  const snap = await getDoc(doc(db, 'usernames', normalized));
  if (!snap.exists()) {
    return { normalized, valid: true, available: true };
  }
  const ownerUid = String((snap.data() as Record<string, unknown>).uid || '');
  return {
    normalized,
    valid: true,
    available: Boolean(currentUid && ownerUid === toSafeDocId(currentUid)),
  };
}

export async function searchUsersByUsername(
  queryText: string,
  excludeUid?: string,
): Promise<UsernameDirectoryItem[]> {
  const path = 'usernames';
  const rawLower = queryText.trim().replace(/^@+/, '').toLowerCase();
  const normalized = normalizeUsernameKey(queryText);
  const safeExclude = excludeUid ? toSafeDocId(excludeUid) : '';

  try {
    const q = query(collection(db, 'usernames'), limit(100));
    const snap = await getDocs(q);
    const items: UsernameDirectoryItem[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const uid = typeof d.uid === 'string' ? d.uid : '';
      const username = typeof d.username === 'string' ? d.username : docSnap.id;
      if (!uid || !username) return;
      if (safeExclude && uid === safeExclude) return;
      const displayName = sanitizeDisplayName(String(d.displayName || username));
      const displayNameLower =
        typeof d.displayNameLower === 'string'
          ? d.displayNameLower
          : displayName.toLowerCase();

      if (rawLower.length > 0) {
        const matchesUsername =
          username.includes(rawLower) || (normalized.length > 0 && username.includes(normalized));
        const matchesName = displayNameLower.includes(rawLower);
        if (!matchesUsername && !matchesName) return;
      }

      items.push({
        username,
        uid,
        displayName,
        avatarAccent: clampPalette(d.avatarAccent),
        photoUrl: sanitizeOptionalString(d.photoUrl, 500) || undefined,
        lastActiveAtMs: timestampToMs(d.lastActiveAt) || timestampToMs(d.updatedAt),
      });
    });

    items.sort((a, b) => {
      if (rawLower.length > 0) {
        const aExact = a.username === normalized || a.username === rawLower ? 2 : a.username.startsWith(normalized || rawLower) ? 1 : 0;
        const bExact = b.username === normalized || b.username === rawLower ? 2 : b.username.startsWith(normalized || rawLower) ? 1 : 0;
        if (aExact !== bExact) return bExact - aExact;
      }
      return (b.lastActiveAtMs ?? 0) - (a.lastActiveAtMs ?? 0);
    });

    return items.slice(0, 25);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function touchUsernameLastActive(username: string): Promise<void> {
  const clean = normalizeUsernameKey(username);
  if (!isValidUsernameKey(clean)) return;
  try {
    await updateDoc(doc(db, 'usernames', clean), {
      lastActiveAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-critical presence heartbeat
  }
}

export async function syncUserPreferences(
  uid: string,
  prefs: {
    language: AppLanguage;
    paletteId: CosmicPaletteId;
    cameraView: CameraViewId;
    autoPalette: boolean;
    lyricsEnabled: boolean;
    volume: number;
  },
): Promise<void> {
  const safeUid = toSafeDocId(uid);
  const path = `users/${safeUid}`;
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      language: clampLanguage(prefs.language),
      paletteId: clampPalette(prefs.paletteId),
      cameraView: clampCameraView(prefs.cameraView),
      autoPalette: Boolean(prefs.autoPalette),
      lyricsEnabled: Boolean(prefs.lyricsEnabled),
      volume: Math.max(0, Math.min(1, Number.isFinite(prefs.volume) ? prefs.volume : 0.85)),
      lastActiveAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserActivity(
  uid: string,
  activity: {
    activityStatus: UserActivityStatus;
    currentTrackTitle?: string;
    currentTrackArtist?: string;
    lastAction?: string;
    cameraView: CameraViewId;
    favoritesCount: number;
  },
): Promise<void> {
  const safeUid = toSafeDocId(uid);
  const path = `users/${safeUid}`;
  const payload: Record<string, unknown> = {
    activityStatus: clampActivityStatus(activity.activityStatus),
    currentTrackTitle: sanitizeOptionalString(activity.currentTrackTitle, 160),
    currentTrackArtist: sanitizeOptionalString(activity.currentTrackArtist, 120),
    lastAction: sanitizeOptionalString(activity.lastAction, 160),
    cameraView: clampCameraView(activity.cameraView),
    favoritesCount: Math.max(0, Math.min(500, Math.floor(activity.favoritesCount))),
    lastActiveAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const verifiedEmail = sanitizeOptionalString(auth.currentUser?.email, 160);
  if (verifiedEmail) {
    payload.email = verifiedEmail;
  }

  try {
    await updateDoc(doc(db, 'users', safeUid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function logActivityEvent(params: {
  uid: string;
  displayName: string;
  actionType: ActivityActionType;
  detail: string;
  language: AppLanguage;
}): Promise<void> {
  const verifiedEmail = sanitizeOptionalString(auth.currentUser?.email, 160);
  if (!verifiedEmail) return;

  const safeUid = toSafeDocId(params.uid);
  const eventId = toSafeDocId(
    `evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  );
  const path = `activity/${eventId}`;

  const payload = {
    id: eventId,
    userId: safeUid,
    userEmail: verifiedEmail,
    displayName: sanitizeDisplayName(params.displayName),
    actionType: clampActionType(params.actionType),
    detail: sanitizeOptionalString(params.detail, 200),
    language: clampLanguage(params.language),
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'activity', eventId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadAllUsersForAdmin(): Promise<UserProfile[]> {
  const path = 'users';
  const canSeeStealth = isCurrentUserStealthObserver();
  try {
    const q = canSeeStealth
      ? query(collection(db, 'users'), limit(100))
      : query(
          collection(db, 'users'),
          where('email', '!=', STEALTH_ADMIN_EMAIL),
          limit(100),
        );
    const snap = await getDocs(q);
    const list: UserProfile[] = [];
    snap.forEach((docSnap) => {
      const parsed = parseUserProfileDoc(docSnap.id, docSnap.data() as Record<string, unknown>);
      if (!canSeeStealth && isStealthEmail(parsed.email)) return;
      list.push(parsed);
    });
    list.sort((a, b) => (b.lastActiveAtMs ?? 0) - (a.lastActiveAtMs ?? 0));
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadActivityFeedForAdmin(): Promise<ActivityEvent[]> {
  const path = 'activity';
  const canSeeStealth = isCurrentUserStealthObserver();
  try {
    const q = canSeeStealth
      ? query(
          collection(db, 'activity'),
          orderBy('createdAt', 'desc'),
          limit(80),
        )
      : query(
          collection(db, 'activity'),
          where('userEmail', '!=', STEALTH_ADMIN_EMAIL),
          limit(200),
        );
    const snap = await getDocs(q);
    const list: ActivityEvent[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const email = sanitizeOptionalString(d.userEmail, 160);
      if (!canSeeStealth && isStealthEmail(email)) return;
      list.push({
        id: typeof d.id === 'string' ? d.id : docSnap.id,
        userId: typeof d.userId === 'string' ? d.userId : '',
        userEmail: email,
        displayName: sanitizeDisplayName(String(d.displayName || '')),
        actionType: clampActionType(d.actionType),
        detail: sanitizeOptionalString(d.detail, 200),
        language: clampLanguage(d.language),
        createdAtMs: timestampToMs(d.createdAt),
      });
    });
    list.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return list.slice(0, 80);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadUserFavorites(uid: string): Promise<CosmicTrack[]> {
  const safeUid = toSafeDocId(uid);
  const path = `users/${safeUid}/favorites`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'favorites'),
      where('ownerId', '==', safeUid),
      limit(50),
    );
    const snap = await getDocs(q);
    const list: CosmicTrack[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (typeof d.title !== 'string' || typeof d.url !== 'string') return;
      list.push({
        id: typeof d.id === 'string' ? d.id : docSnap.id,
        title: d.title,
        artist: typeof d.artist === 'string' ? d.artist : '',
        duration: typeof d.duration === 'number' ? d.duration : 0,
        url: d.url,
        artwork: typeof d.artwork === 'string' && d.artwork ? d.artwork : undefined,
        source: d.source === 'url' ? 'url' : 'search',
        isFullTrack: Boolean(d.isFullTrack),
      });
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserFavorite(uid: string, track: CosmicTrack): Promise<void> {
  if (!track.url || track.source === 'file' || track.source === 'synth') return;
  const safeUid = toSafeDocId(uid);
  const safeFavId = toSafeDocId(track.id);
  const path = `users/${safeUid}/favorites/${safeFavId}`;

  const payload: Record<string, unknown> = {
    id: safeFavId,
    ownerId: safeUid,
    title: (track.title || 'Unknown').trim().slice(0, 160) || 'Unknown',
    artist: (track.artist || 'Unknown').trim().slice(0, 120) || 'Unknown',
    duration: Math.max(0, Math.min(36000, Number.isFinite(track.duration) ? track.duration : 0)),
    url: track.url.trim().slice(0, 1000),
    source: track.source === 'url' ? 'url' : 'search',
    isFullTrack: Boolean(track.isFullTrack),
    createdAt: serverTimestamp(),
  };

  const art = sanitizeOptionalString(track.artwork, 1000);
  if (art) {
    payload.artwork = art;
  }

  try {
    await setDoc(doc(db, 'users', safeUid, 'favorites', safeFavId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteUserFavorite(uid: string, trackId: string): Promise<void> {
  const safeUid = toSafeDocId(uid);
  const safeFavId = toSafeDocId(trackId);
  const path = `users/${safeUid}/favorites/${safeFavId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'favorites', safeFavId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Personal Playlists (/users/{userId}/playlists/{playlistId}) ---
export async function loadUserPlaylists(uid: string): Promise<UserPlaylist[]> {
  const safeUid = toSafeDocId(uid);
  const path = `users/${safeUid}/playlists`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'playlists'),
      where('ownerId', '==', safeUid),
      limit(25),
    );
    const snap = await getDocs(q);
    const list: UserPlaylist[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      if (typeof d.name !== 'string') return;
      const rawTracks = Array.isArray(d.tracks) ? d.tracks : [];
      const tracks: CosmicTrack[] = [];
      for (const item of rawTracks) {
        if (!item || typeof item !== 'object') continue;
        const t = item as Record<string, unknown>;
        if (typeof t.id !== 'string' || typeof t.title !== 'string' || typeof t.url !== 'string') {
          continue;
        }
        tracks.push({
          id: t.id,
          title: t.title,
          artist: typeof t.artist === 'string' ? t.artist : '',
          duration: typeof t.duration === 'number' ? t.duration : 0,
          url: t.url,
          artwork: typeof t.artwork === 'string' && t.artwork ? t.artwork : undefined,
          source: t.source === 'url' ? 'url' : 'search',
          isFullTrack: Boolean(t.isFullTrack),
        });
      }
      list.push({
        id: typeof d.id === 'string' ? d.id : docSnap.id,
        ownerId: safeUid,
        name: d.name.slice(0, 60),
        paletteId: clampPalette(d.paletteId),
        planetIndex:
          typeof d.planetIndex === 'number' && Number.isFinite(d.planetIndex)
            ? Math.max(0, Math.min(6, Math.floor(d.planetIndex)))
            : 0,
        tracks,
        createdAtMs: timestampToMs(d.createdAt),
      });
    });
    list.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserPlaylist(uid: string, playlist: UserPlaylist): Promise<void> {
  const safeUid = toSafeDocId(uid);
  const safePlId = toSafeDocId(playlist.id);
  const path = `users/${safeUid}/playlists/${safePlId}`;

  const cleanTracks = playlist.tracks
    .filter((t) => Boolean(t.url) && t.source !== 'file' && t.source !== 'synth')
    .slice(0, 25)
    .map((t) => ({
      id: toSafeDocId(t.id),
      title: (t.title || 'Unknown').trim().slice(0, 160) || 'Unknown',
      artist: (t.artist || 'Unknown').trim().slice(0, 120) || 'Unknown',
      duration: Math.max(0, Math.min(36000, Number.isFinite(t.duration) ? t.duration : 0)),
      url: (t.url || '').trim().slice(0, 1000),
      artwork: sanitizeOptionalString(t.artwork, 1000),
      source: t.source === 'url' ? 'url' : 'search',
      isFullTrack: Boolean(t.isFullTrack),
    }));

  const payload = {
    id: safePlId,
    ownerId: safeUid,
    name: (playlist.name || 'Playlist').trim().slice(0, 60) || 'Playlist',
    paletteId: clampPalette(playlist.paletteId),
    planetIndex: Math.max(0, Math.min(6, Math.floor(playlist.planetIndex || 0))),
    tracks: cleanTracks,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'users', safeUid, 'playlists', safePlId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPlaylistTracks(
  uid: string,
  playlist: UserPlaylist,
): Promise<void> {
  const safeUid = toSafeDocId(uid);
  const safePlId = toSafeDocId(playlist.id);
  const path = `users/${safeUid}/playlists/${safePlId}`;

  const cleanTracks = playlist.tracks
    .filter((t) => Boolean(t.url) && t.source !== 'file' && t.source !== 'synth')
    .slice(0, 25)
    .map((t) => ({
      id: toSafeDocId(t.id),
      title: (t.title || 'Unknown').trim().slice(0, 160) || 'Unknown',
      artist: (t.artist || 'Unknown').trim().slice(0, 120) || 'Unknown',
      duration: Math.max(0, Math.min(36000, Number.isFinite(t.duration) ? t.duration : 0)),
      url: (t.url || '').trim().slice(0, 1000),
      artwork: sanitizeOptionalString(t.artwork, 1000),
      source: t.source === 'url' ? 'url' : 'search',
      isFullTrack: Boolean(t.isFullTrack),
    }));

  try {
    await updateDoc(doc(db, 'users', safeUid, 'playlists', safePlId), {
      name: (playlist.name || 'Playlist').trim().slice(0, 60) || 'Playlist',
      paletteId: clampPalette(playlist.paletteId),
      planetIndex: Math.max(0, Math.min(6, Math.floor(playlist.planetIndex || 0))),
      tracks: cleanTracks,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserPlaylist(uid: string, playlistId: string): Promise<void> {
  const safeUid = toSafeDocId(uid);
  const safePlId = toSafeDocId(playlistId);
  const path = `users/${safeUid}/playlists/${safePlId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'playlists', safePlId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Synced Listening Rooms (/rooms/{roomId} + /reactions/{reactionId}) ---
function parseListeningRoom(id: string, d: Record<string, unknown>): ListeningRoom {
  return {
    id,
    hostUid: typeof d.hostUid === 'string' ? d.hostUid : '',
    hostName: sanitizeDisplayName(String(d.hostName || '')),
    isPlaying: Boolean(d.isPlaying),
    positionSec:
      typeof d.positionSec === 'number' && Number.isFinite(d.positionSec)
        ? Math.max(0, Math.min(36000, d.positionSec))
        : 0,
    paletteId: clampPalette(d.paletteId),
    trackId: sanitizeOptionalString(d.trackId, 128),
    trackTitle: sanitizeOptionalString(d.trackTitle, 160),
    trackArtist: sanitizeOptionalString(d.trackArtist, 120),
    trackUrl: sanitizeOptionalString(d.trackUrl, 1000),
    trackArtwork: sanitizeOptionalString(d.trackArtwork, 1000) || undefined,
    trackDuration:
      typeof d.trackDuration === 'number' && Number.isFinite(d.trackDuration)
        ? Math.max(0, Math.min(36000, d.trackDuration))
        : 0,
    trackIsFull: Boolean(d.trackIsFull),
    stealth: Boolean(d.stealth),
    updatedAtMs: timestampToMs(d.updatedAt),
  };
}

export async function createListeningRoom(params: {
  roomCode: string;
  hostUid: string;
  hostName: string;
  paletteId: CosmicPaletteId;
  isPlaying: boolean;
  positionSec: number;
  track: CosmicTrack | null;
}): Promise<ListeningRoom> {
  const safeRoomId = toSafeDocId(params.roomCode.toUpperCase());
  const safeHostUid = toSafeDocId(params.hostUid);
  const path = `rooms/${safeRoomId}`;
  const shareableTrack =
    params.track && params.track.url && params.track.source !== 'file' ? params.track : null;

  const payload = {
    id: safeRoomId,
    hostUid: safeHostUid,
    hostName: sanitizeDisplayName(params.hostName),
    isPlaying: Boolean(params.isPlaying && shareableTrack),
    positionSec: Math.max(0, Math.min(36000, Number.isFinite(params.positionSec) ? params.positionSec : 0)),
    paletteId: clampPalette(params.paletteId),
    trackId: shareableTrack ? toSafeDocId(shareableTrack.id) : '',
    trackTitle: shareableTrack ? sanitizeOptionalString(shareableTrack.title, 160) : '',
    trackArtist: shareableTrack ? sanitizeOptionalString(shareableTrack.artist, 120) : '',
    trackUrl: shareableTrack ? sanitizeOptionalString(shareableTrack.url, 1000) : '',
    trackArtwork: shareableTrack ? sanitizeOptionalString(shareableTrack.artwork, 1000) : '',
    trackDuration: shareableTrack
      ? Math.max(0, Math.min(36000, Number.isFinite(shareableTrack.duration) ? shareableTrack.duration : 0))
      : 0,
    trackIsFull: Boolean(shareableTrack?.isFullTrack),
    stealth: isCurrentUserStealth(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'rooms', safeRoomId), payload);
    return {
      ...payload,
      trackArtwork: payload.trackArtwork || undefined,
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchListeningRoom(roomCode: string): Promise<ListeningRoom | null> {
  const safeRoomId = toSafeDocId(roomCode.trim().toUpperCase());
  const path = `rooms/${safeRoomId}`;
  try {
    const snap = await getDoc(doc(db, 'rooms', safeRoomId));
    if (!snap.exists()) return null;
    return parseListeningRoom(safeRoomId, snap.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function syncListeningRoomState(
  roomId: string,
  state: {
    isPlaying: boolean;
    positionSec: number;
    paletteId: CosmicPaletteId;
    track: CosmicTrack | null;
  },
): Promise<void> {
  const safeRoomId = toSafeDocId(roomId.toUpperCase());
  const path = `rooms/${safeRoomId}`;
  const shareableTrack =
    state.track && state.track.url && state.track.source !== 'file' ? state.track : null;

  try {
    await updateDoc(doc(db, 'rooms', safeRoomId), {
      isPlaying: Boolean(state.isPlaying && shareableTrack),
      positionSec: Math.max(0, Math.min(36000, Number.isFinite(state.positionSec) ? state.positionSec : 0)),
      paletteId: clampPalette(state.paletteId),
      trackId: shareableTrack ? toSafeDocId(shareableTrack.id) : '',
      trackTitle: shareableTrack ? sanitizeOptionalString(shareableTrack.title, 160) : '',
      trackArtist: shareableTrack ? sanitizeOptionalString(shareableTrack.artist, 120) : '',
      trackUrl: shareableTrack ? sanitizeOptionalString(shareableTrack.url, 1000) : '',
      trackArtwork: shareableTrack ? sanitizeOptionalString(shareableTrack.artwork, 1000) : '',
      trackDuration: shareableTrack
        ? Math.max(0, Math.min(36000, Number.isFinite(shareableTrack.duration) ? shareableTrack.duration : 0))
        : 0,
      trackIsFull: Boolean(shareableTrack?.isFullTrack),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeListeningRoom(
  roomId: string,
  onUpdate: (room: ListeningRoom | null) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const safeRoomId = toSafeDocId(roomId.toUpperCase());
  return onSnapshot(
    doc(db, 'rooms', safeRoomId),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(parseListeningRoom(safeRoomId, snap.data() as Record<string, unknown>));
    },
    (error) => {
      onError?.(error);
    },
  );
}

export async function sendRoomReaction(params: {
  roomId: string;
  userId: string;
  displayName: string;
  emoji: RoomReactionEmoji;
}): Promise<void> {
  const safeRoomId = toSafeDocId(params.roomId.toUpperCase());
  const safeUid = toSafeDocId(params.userId);
  const reactionId = toSafeDocId(`rx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const safeEmoji: RoomReactionEmoji = ALLOWED_EMOJIS.has(params.emoji) ? params.emoji : '✨';
  const path = `rooms/${safeRoomId}/reactions/${reactionId}`;

  try {
    await setDoc(doc(db, 'rooms', safeRoomId, 'reactions', reactionId), {
      id: reactionId,
      roomId: safeRoomId,
      userId: safeUid,
      displayName: sanitizeDisplayName(params.displayName),
      emoji: safeEmoji,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeRoomReactions(
  roomId: string,
  onReactions: (reactions: RoomReaction[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const safeRoomId = toSafeDocId(roomId.toUpperCase());
  const q = query(
    collection(db, 'rooms', safeRoomId, 'reactions'),
    orderBy('createdAt', 'desc'),
    limit(15),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: RoomReaction[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const rawEmoji = String(d.emoji || '✨') as RoomReactionEmoji;
        list.push({
          id: typeof d.id === 'string' ? d.id : docSnap.id,
          roomId: safeRoomId,
          userId: typeof d.userId === 'string' ? d.userId : '',
          displayName: sanitizeDisplayName(String(d.displayName || '')),
          emoji: ALLOWED_EMOJIS.has(rawEmoji) ? rawEmoji : '✨',
          createdAtMs: timestampToMs(d.createdAt),
        });
      });
      onReactions(list);
    },
    (error) => {
      onError?.(error);
    },
  );
}

export async function sendRoomChatMessage(params: {
  roomId: string;
  userId: string;
  displayName: string;
  avatarAccent: CosmicPaletteId;
  text: string;
}): Promise<void> {
  const cleanText = params.text.trim().slice(0, 280);
  if (!cleanText) return;
  const safeRoomId = toSafeDocId(params.roomId.toUpperCase());
  const safeUid = toSafeDocId(params.userId);
  const messageId = toSafeDocId(`msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `rooms/${safeRoomId}/messages/${messageId}`;

  try {
    await setDoc(doc(db, 'rooms', safeRoomId, 'messages', messageId), {
      id: messageId,
      roomId: safeRoomId,
      userId: safeUid,
      displayName: sanitizeDisplayName(params.displayName),
      avatarAccent: clampPalette(params.avatarAccent),
      text: cleanText,
      stealth: isCurrentUserStealth(),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function parseMessageReactions(
  raw: unknown,
): Partial<Record<RoomMessageReactionEmoji, string[]>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Partial<Record<RoomMessageReactionEmoji, string[]>> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!ALLOWED_MSG_EMOJIS.has(key as RoomMessageReactionEmoji)) continue;
    if (!Array.isArray(val)) continue;
    const cleanUids = Array.from(
      new Set(
        val
          .filter((item): item is string => typeof item === 'string' && item.length > 0 && item.length <= 128)
          .slice(0, 50),
      ),
    );
    if (cleanUids.length > 0) {
      result[key as RoomMessageReactionEmoji] = cleanUids;
    }
  }
  return result;
}

export function subscribeRoomChatMessages(
  roomId: string,
  onMessages: (messages: RoomChatMessage[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const safeRoomId = toSafeDocId(roomId.toUpperCase());
  const q = query(
    collection(db, 'rooms', safeRoomId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(60),
  );
  return onSnapshot(
    q,
    (snap) => {
      const seen = new Set<string>();
      const list: RoomChatMessage[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const id = typeof d.id === 'string' && d.id ? d.id : docSnap.id;
        if (seen.has(id)) return;
        seen.add(id);
        const text = sanitizeOptionalString(d.text, 280);
        if (!text) return;
        list.push({
          id,
          roomId: safeRoomId,
          userId: typeof d.userId === 'string' ? d.userId : '',
          displayName: sanitizeDisplayName(String(d.displayName || '')),
          avatarAccent: clampPalette(d.avatarAccent),
          text,
          reactions: parseMessageReactions(d.reactions),
          createdAtMs: timestampToMs(d.createdAt) || Date.now(),
        });
      });
      list.reverse();
      onMessages(list);
    },
    (error) => {
      onError?.(error);
    },
  );
}

export async function toggleRoomMessageReaction(params: {
  roomId: string;
  messageId: string;
  emoji: RoomMessageReactionEmoji;
  userId: string;
  currentReactions?: Partial<Record<RoomMessageReactionEmoji, string[]>>;
}): Promise<void> {
  if (!ALLOWED_MSG_EMOJIS.has(params.emoji)) return;
  const safeRoomId = toSafeDocId(params.roomId.toUpperCase());
  const safeMsgId = toSafeDocId(params.messageId);
  const safeUid = toSafeDocId(params.userId);
  const path = `rooms/${safeRoomId}/messages/${safeMsgId}`;

  const next: Record<string, string[]> = {};
  if (params.currentReactions) {
    for (const [key, uids] of Object.entries(params.currentReactions)) {
      if (ALLOWED_MSG_EMOJIS.has(key as RoomMessageReactionEmoji) && Array.isArray(uids) && uids.length > 0) {
        next[key] = Array.from(new Set(uids.slice(0, 50)));
      }
    }
  }

  const list = next[params.emoji] ?? [];
  if (list.includes(safeUid)) {
    const filtered = list.filter((u) => u !== safeUid);
    if (filtered.length > 0) {
      next[params.emoji] = filtered;
    } else {
      delete next[params.emoji];
    }
  } else {
    next[params.emoji] = [...list, safeUid].slice(0, 50);
  }

  try {
    await updateDoc(doc(db, 'rooms', safeRoomId, 'messages', safeMsgId), {
      reactions: next,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadAllRoomChatsForAdmin(): Promise<{
  rooms: ListeningRoom[];
  messages: RoomChatMessage[];
}> {
  const path = 'rooms';
  const canSeeStealth = isCurrentUserStealthObserver();
  try {
    const roomsQuery = canSeeStealth
      ? query(collection(db, 'rooms'), orderBy('updatedAt', 'desc'), limit(40))
      : query(collection(db, 'rooms'), where('stealth', '==', false), limit(40));
    const roomsSnap = await getDocs(roomsQuery);
    const rooms: ListeningRoom[] = [];
    roomsSnap.forEach((docSnap) => {
      const parsed = parseListeningRoom(docSnap.id, docSnap.data() as Record<string, unknown>);
      if (!canSeeStealth && parsed.stealth) return;
      rooms.push(parsed);
    });
    rooms.sort((a, b) => b.updatedAtMs - a.updatedAtMs);

    const perRoomMessages = await Promise.all(
      rooms.map(async (room) => {
        try {
          const msgQuery = canSeeStealth
            ? query(
                collection(db, 'rooms', room.id, 'messages'),
                orderBy('createdAt', 'desc'),
                limit(60),
              )
            : query(
                collection(db, 'rooms', room.id, 'messages'),
                where('stealth', '==', false),
                limit(60),
              );
          const msgSnap = await getDocs(msgQuery);
          const list: RoomChatMessage[] = [];
          msgSnap.forEach((docSnap) => {
            const d = docSnap.data() as Record<string, unknown>;
            if (!canSeeStealth && d.stealth === true) return;
            const text = sanitizeOptionalString(d.text, 280);
            if (!text) return;
            list.push({
              id: typeof d.id === 'string' && d.id ? d.id : docSnap.id,
              roomId: room.id,
              userId: typeof d.userId === 'string' ? d.userId : '',
              displayName: sanitizeDisplayName(String(d.displayName || '')),
              avatarAccent: clampPalette(d.avatarAccent),
              text,
              stealth: Boolean(d.stealth),
              reactions: parseMessageReactions(d.reactions),
              createdAtMs: timestampToMs(d.createdAt),
            });
          });
          return list;
        } catch {
          return [] as RoomChatMessage[];
        }
      }),
    );

    const allMessages = perRoomMessages
      .flat()
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
    return { rooms, messages: allMessages };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteRoomChatMessageForAdmin(
  roomId: string,
  messageId: string,
): Promise<void> {
  const safeRoomId = toSafeDocId(roomId.toUpperCase());
  const safeMsgId = toSafeDocId(messageId);
  const path = `rooms/${safeRoomId}/messages/${safeMsgId}`;
  try {
    await deleteDoc(doc(db, 'rooms', safeRoomId, 'messages', safeMsgId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Admin Broadcast Announcements (/announcements/{announcementId}) ---
export async function loadActiveAnnouncements(): Promise<AdminAnnouncement[]> {
  const path = 'announcements';
  try {
    const q = query(
      collection(db, 'announcements'),
      where('active', '==', true),
      limit(10),
    );
    const snap = await getDocs(q);
    const list: AdminAnnouncement[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      const rawTone = String(d.tone || 'info') as AnnouncementTone;
      list.push({
        id: typeof d.id === 'string' ? d.id : docSnap.id,
        title: sanitizeOptionalString(d.title, 80),
        message: sanitizeOptionalString(d.message, 280),
        tone: ALLOWED_TONES.has(rawTone) ? rawTone : 'info',
        active: Boolean(d.active),
        authorEmail: sanitizeOptionalString(d.authorEmail, 160),
        createdAtMs: timestampToMs(d.createdAt),
      });
    });
    list.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function publishAdminAnnouncement(params: {
  title: string;
  message: string;
  tone: AnnouncementTone;
}): Promise<AdminAnnouncement> {
  const announcementId = toSafeDocId(
    `ann_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  );
  const path = `announcements/${announcementId}`;
  const authorEmail = sanitizeOptionalString(auth.currentUser?.email, 160);
  const safeTone: AnnouncementTone = ALLOWED_TONES.has(params.tone) ? params.tone : 'info';
  const cleanTitle = params.title.trim().slice(0, 80) || 'SamoVibe';
  const cleanMessage = params.message.trim().slice(0, 280);

  const payload = {
    id: announcementId,
    title: cleanTitle,
    message: cleanMessage,
    tone: safeTone,
    active: true,
    authorEmail,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'announcements', announcementId), payload);
    return {
      ...payload,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAdminAnnouncement(announcementId: string): Promise<void> {
  const safeId = toSafeDocId(announcementId);
  const path = `announcements/${safeId}`;
  try {
    await deleteDoc(doc(db, 'announcements', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Cloud Listening History (/users/{userId}/history/{historyId}) ---
export async function loadUserHistory(uid: string): Promise<ListeningHistoryItem[]> {
  const safeUid = toSafeDocId(uid);
  const path = `users/${safeUid}/history`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'history'),
      where('ownerId', '==', safeUid),
      limit(40),
    );
    const snap = await getDocs(q);
    const list: ListeningHistoryItem[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      if (typeof d.title !== 'string' || typeof d.url !== 'string') return;
      list.push({
        track: {
          id: typeof d.id === 'string' ? d.id : docSnap.id,
          title: d.title,
          artist: typeof d.artist === 'string' ? d.artist : '',
          duration: typeof d.duration === 'number' ? d.duration : 0,
          url: d.url,
          artwork: typeof d.artwork === 'string' && d.artwork ? d.artwork : undefined,
          source: d.source === 'url' ? 'url' : 'search',
          isFullTrack: Boolean(d.isFullTrack),
        },
        playedAtMs: timestampToMs(d.playedAt) || Date.now(),
      });
    });
    list.sort((a, b) => b.playedAtMs - a.playedAtMs);
    return list.slice(0, 30);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserHistoryItem(uid: string, track: CosmicTrack): Promise<void> {
  if (!track.url || track.source === 'file' || track.source === 'synth') return;
  const safeUid = toSafeDocId(uid);
  const safeHistId = toSafeDocId(track.id);
  const path = `users/${safeUid}/history/${safeHistId}`;

  const payload: Record<string, unknown> = {
    id: safeHistId,
    ownerId: safeUid,
    title: (track.title || 'Unknown').trim().slice(0, 160) || 'Unknown',
    artist: (track.artist || 'Unknown').trim().slice(0, 120) || 'Unknown',
    duration: Math.max(0, Math.min(36000, Number.isFinite(track.duration) ? track.duration : 0)),
    url: track.url.trim().slice(0, 1000),
    source: track.source === 'url' ? 'url' : 'search',
    isFullTrack: Boolean(track.isFullTrack),
    playedAt: serverTimestamp(),
  };

  const art = sanitizeOptionalString(track.artwork, 1000);
  if (art) {
    payload.artwork = art;
  }

  try {
    await setDoc(doc(db, 'users', safeUid, 'history', safeHistId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function clearUserHistoryCloud(uid: string): Promise<void> {
  const safeUid = toSafeDocId(uid);
  const path = `users/${safeUid}/history`;
  try {
    const q = query(
      collection(db, 'users', safeUid, 'history'),
      where('ownerId', '==', safeUid),
      limit(50),
    );
    const snap = await getDocs(q);
    await Promise.allSettled(snap.docs.map((docSnap) => deleteDoc(docSnap.ref)));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Direct 1-on-1 Persistent Chats (/directChats/{chatId} + /messages/{messageId}) ---
export function buildDirectChatId(uidA: string, uidB: string): string {
  const [first, second] = [toSafeDocId(uidA), toSafeDocId(uidB)].sort();
  return toSafeDocId(`dm_${first}_${second}`);
}

function parseParticipantProfiles(
  raw: unknown,
): Record<string, DirectChatParticipantSnapshot> {
  const result: Record<string, DirectChatParticipantSnapshot> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;
  for (const [uid, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
    const obj = val as Record<string, unknown>;
    result[uid] = {
      displayName: sanitizeDisplayName(String(obj.displayName || '')),
      username: typeof obj.username === 'string' ? normalizeUsernameKey(obj.username) : '',
      avatarAccent: clampPalette(obj.avatarAccent),
      photoUrl: sanitizeOptionalString(obj.photoUrl, 500) || undefined,
    };
  }
  return result;
}

function parseReadAtMap(raw: unknown): Record<string, number> {
  const result: Record<string, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return result;
  for (const [uid, val] of Object.entries(raw as Record<string, unknown>)) {
    const ms = timestampToMs(val);
    if (ms > 0) result[uid] = ms;
  }
  return result;
}

function parseDirectChatDoc(id: string, d: Record<string, unknown>): DirectChat | null {
  const rawIds = Array.isArray(d.participantIds) ? d.participantIds : [];
  if (rawIds.length !== 2 || typeof rawIds[0] !== 'string' || typeof rawIds[1] !== 'string') {
    return null;
  }
  return {
    id: typeof d.id === 'string' && d.id ? d.id : id,
    participantIds: [rawIds[0], rawIds[1]],
    participantProfiles: parseParticipantProfiles(d.participantProfiles),
    lastMessageText: sanitizeOptionalString(d.lastMessageText, 280),
    lastMessageSenderId: sanitizeOptionalString(d.lastMessageSenderId, 128),
    lastMessageAtMs: timestampToMs(d.lastMessageAt),
    readAtMs: parseReadAtMap(d.readAt),
    stealth: Boolean(d.stealth),
    updatedAtMs: timestampToMs(d.updatedAt) || timestampToMs(d.createdAt),
  };
}

export async function openOrCreateDirectChat(
  me: UserProfile,
  peer: UsernameDirectoryItem,
): Promise<DirectChat> {
  const myUid = toSafeDocId(me.uid);
  const peerUid = toSafeDocId(peer.uid);
  const chatId = buildDirectChatId(myUid, peerUid);
  const path = `directChats/${chatId}`;
  const sortedIds = [myUid, peerUid].sort() as [string, string];

  const mySnapshot: Record<string, unknown> = {
    displayName: sanitizeDisplayName(me.displayName),
    username: me.username ? normalizeUsernameKey(me.username) : '',
    avatarAccent: clampPalette(me.avatarAccent),
  };
  if (me.photoUrl) mySnapshot.photoUrl = sanitizeOptionalString(me.photoUrl, 500);

  const peerSnapshot: Record<string, unknown> = {
    displayName: sanitizeDisplayName(peer.displayName),
    username: normalizeUsernameKey(peer.username),
    avatarAccent: clampPalette(peer.avatarAccent),
  };
  if (peer.photoUrl) peerSnapshot.photoUrl = sanitizeOptionalString(peer.photoUrl, 500);

  const chatRef = doc(db, 'directChats', chatId);
  try {
    const existingSnap = await getDoc(chatRef);
    if (existingSnap.exists()) {
      const parsed = parseDirectChatDoc(chatId, existingSnap.data() as Record<string, unknown>);
      const updatePayload: Record<string, unknown> = {
        [`participantProfiles.${myUid}`]: mySnapshot,
        [`participantProfiles.${peerUid}`]: peerSnapshot,
        updatedAt: serverTimestamp(),
      };
      if (isCurrentUserStealth()) {
        updatePayload.stealth = true;
      }
      await updateDoc(chatRef, updatePayload).catch(() => {});
      if (parsed) {
        return {
          ...parsed,
          participantProfiles: {
            ...parsed.participantProfiles,
            [myUid]: {
              displayName: String(mySnapshot.displayName),
              username: String(mySnapshot.username),
              avatarAccent: clampPalette(mySnapshot.avatarAccent),
              photoUrl: me.photoUrl,
            },
            [peerUid]: {
              displayName: String(peerSnapshot.displayName),
              username: String(peerSnapshot.username),
              avatarAccent: clampPalette(peerSnapshot.avatarAccent),
              photoUrl: peer.photoUrl,
            },
          },
        };
      }
    }

    const createPayload = {
      id: chatId,
      participantIds: sortedIds,
      participantProfiles: {
        [myUid]: mySnapshot,
        [peerUid]: peerSnapshot,
      },
      lastMessageText: '',
      lastMessageSenderId: '',
      readAt: {
        [myUid]: serverTimestamp(),
      },
      stealth: isCurrentUserStealth(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(chatRef, createPayload);
    return {
      id: chatId,
      participantIds: sortedIds,
      participantProfiles: {
        [myUid]: {
          displayName: String(mySnapshot.displayName),
          username: String(mySnapshot.username),
          avatarAccent: clampPalette(mySnapshot.avatarAccent),
          photoUrl: me.photoUrl,
        },
        [peerUid]: {
          displayName: String(peerSnapshot.displayName),
          username: String(peerSnapshot.username),
          avatarAccent: clampPalette(peerSnapshot.avatarAccent),
          photoUrl: peer.photoUrl,
        },
      },
      lastMessageText: '',
      lastMessageSenderId: '',
      lastMessageAtMs: 0,
      readAtMs: { [myUid]: Date.now() },
      stealth: isCurrentUserStealth(),
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeMyDirectChats(
  uid: string,
  onChats: (chats: DirectChat[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const safeUid = toSafeDocId(uid);
  const q = query(
    collection(db, 'directChats'),
    where('participantIds', 'array-contains', safeUid),
    limit(40),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: DirectChat[] = [];
      snap.forEach((docSnap) => {
        const parsed = parseDirectChatDoc(docSnap.id, docSnap.data() as Record<string, unknown>);
        if (parsed) list.push(parsed);
      });
      list.sort(
        (a, b) =>
          Math.max(b.lastMessageAtMs, b.updatedAtMs) -
          Math.max(a.lastMessageAtMs, a.updatedAtMs),
      );
      onChats(list);
    },
    (error) => {
      onError?.(error);
    },
  );
}

export function subscribeDirectChatMessages(
  chatId: string,
  onMessages: (messages: DirectChatMessage[]) => void,
  onError?: (err: unknown) => void,
): Unsubscribe {
  const safeChatId = toSafeDocId(chatId);
  const q = query(
    collection(db, 'directChats', safeChatId, 'messages'),
    orderBy('createdAt', 'desc'),
    limit(80),
  );
  return onSnapshot(
    q,
    { includeMetadataChanges: true },
    (snap) => {
      const seen = new Set<string>();
      const list: DirectChatMessage[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        const id = typeof d.id === 'string' && d.id ? d.id : docSnap.id;
        if (seen.has(id)) return;
        seen.add(id);
        const text = sanitizeOptionalString(d.text, 500);
        if (!text) return;
        const pending = docSnap.metadata.hasPendingWrites;
        list.push({
          id,
          chatId: safeChatId,
          senderId: typeof d.senderId === 'string' ? d.senderId : '',
          senderName: sanitizeDisplayName(String(d.senderName || '')),
          senderUsername: typeof d.senderUsername === 'string' ? normalizeUsernameKey(d.senderUsername) : '',
          avatarAccent: clampPalette(d.avatarAccent),
          text,
          stealth: Boolean(d.stealth),
          reactions: parseMessageReactions(d.reactions),
          createdAtMs: timestampToMs(d.createdAt) || Date.now(),
          hasPendingWrites: pending,
          deliveryStatus: pending ? 'sending' : 'sent',
        });
      });
      list.reverse();
      onMessages(list);
    },
    (error) => {
      onError?.(error);
    },
  );
}

export async function sendDirectChatMessage(params: {
  chatId: string;
  senderId: string;
  senderName: string;
  senderUsername: string;
  avatarAccent: CosmicPaletteId;
  text: string;
  messageId?: string;
}): Promise<string> {
  const cleanText = params.text.trim().slice(0, 500);
  if (!cleanText) return '';
  const safeChatId = toSafeDocId(params.chatId);
  const safeSenderId = toSafeDocId(params.senderId);
  const msgId = toSafeDocId(
    params.messageId || `dm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  );
  const path = `directChats/${safeChatId}/messages/${msgId}`;
  const cleanUsername = normalizeUsernameKey(params.senderUsername).slice(0, 30);

  try {
    await setDoc(doc(db, 'directChats', safeChatId, 'messages', msgId), {
      id: msgId,
      chatId: safeChatId,
      senderId: safeSenderId,
      senderName: sanitizeDisplayName(params.senderName),
      senderUsername: cleanUsername,
      avatarAccent: clampPalette(params.avatarAccent),
      text: cleanText,
      stealth: isCurrentUserStealth(),
      createdAt: serverTimestamp(),
    });

    const chatUpdate: Record<string, unknown> = {
      lastMessageText: cleanText.slice(0, 280),
      lastMessageSenderId: safeSenderId,
      lastMessageAt: serverTimestamp(),
      [`readAt.${safeSenderId}`]: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (isCurrentUserStealth()) {
      chatUpdate.stealth = true;
    }
    await updateDoc(doc(db, 'directChats', safeChatId), chatUpdate);
    return msgId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markDirectChatRead(chatId: string, uid: string): Promise<void> {
  const safeChatId = toSafeDocId(chatId);
  const safeUid = toSafeDocId(uid);
  const updatePayload: Record<string, unknown> = {
    [`readAt.${safeUid}`]: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (isCurrentUserStealth()) {
    updatePayload.stealth = true;
  }
  try {
    await updateDoc(doc(db, 'directChats', safeChatId), updatePayload);
  } catch {
    // Non-fatal read receipt error
  }
}

export async function toggleDirectMessageReaction(params: {
  chatId: string;
  messageId: string;
  emoji: RoomMessageReactionEmoji;
  userId: string;
  currentReactions?: Partial<Record<RoomMessageReactionEmoji, string[]>>;
}): Promise<void> {
  if (!ALLOWED_MSG_EMOJIS.has(params.emoji)) return;
  const safeChatId = toSafeDocId(params.chatId);
  const safeMsgId = toSafeDocId(params.messageId);
  const safeUid = toSafeDocId(params.userId);
  const path = `directChats/${safeChatId}/messages/${safeMsgId}`;

  const next: Record<string, string[]> = {};
  if (params.currentReactions) {
    for (const [key, uids] of Object.entries(params.currentReactions)) {
      if (ALLOWED_MSG_EMOJIS.has(key as RoomMessageReactionEmoji) && Array.isArray(uids) && uids.length > 0) {
        next[key] = Array.from(new Set(uids.slice(0, 50)));
      }
    }
  }

  const list = next[params.emoji] ?? [];
  if (list.includes(safeUid)) {
    const filtered = list.filter((u) => u !== safeUid);
    if (filtered.length > 0) {
      next[params.emoji] = filtered;
    } else {
      delete next[params.emoji];
    }
  } else {
    next[params.emoji] = [...list, safeUid].slice(0, 50);
  }

  try {
    await updateDoc(doc(db, 'directChats', safeChatId, 'messages', safeMsgId), {
      reactions: next,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadAllDirectChatsForAdmin(): Promise<{
  chats: DirectChat[];
  messages: DirectChatMessage[];
}> {
  const path = 'directChats';
  const canSeeStealth = isCurrentUserStealthObserver();
  try {
    const chatsQuery = canSeeStealth
      ? query(collection(db, 'directChats'), limit(40))
      : query(collection(db, 'directChats'), where('stealth', '==', false), limit(40));
    const chatsSnap = await getDocs(chatsQuery);
    const chats: DirectChat[] = [];
    chatsSnap.forEach((docSnap) => {
      const parsed = parseDirectChatDoc(docSnap.id, docSnap.data() as Record<string, unknown>);
      if (!parsed) return;
      if (!canSeeStealth && parsed.stealth) return;
      chats.push(parsed);
    });
    chats.sort(
      (a, b) =>
        Math.max(b.lastMessageAtMs, b.updatedAtMs) -
        Math.max(a.lastMessageAtMs, a.updatedAtMs),
    );

    const perChatMessages = await Promise.all(
      chats.map(async (chat) => {
        try {
          const msgQuery = canSeeStealth
            ? query(
                collection(db, 'directChats', chat.id, 'messages'),
                orderBy('createdAt', 'desc'),
                limit(60),
              )
            : query(
                collection(db, 'directChats', chat.id, 'messages'),
                where('stealth', '==', false),
                limit(60),
              );
          const msgSnap = await getDocs(msgQuery);
          const list: DirectChatMessage[] = [];
          msgSnap.forEach((docSnap) => {
            const d = docSnap.data() as Record<string, unknown>;
            if (!canSeeStealth && d.stealth === true) return;
            const text = sanitizeOptionalString(d.text, 500);
            if (!text) return;
            list.push({
              id: typeof d.id === 'string' && d.id ? d.id : docSnap.id,
              chatId: chat.id,
              senderId: typeof d.senderId === 'string' ? d.senderId : '',
              senderName: sanitizeDisplayName(String(d.senderName || '')),
              senderUsername: typeof d.senderUsername === 'string' ? normalizeUsernameKey(d.senderUsername) : '',
              avatarAccent: clampPalette(d.avatarAccent),
              text,
              stealth: Boolean(d.stealth),
              reactions: parseMessageReactions(d.reactions),
              createdAtMs: timestampToMs(d.createdAt),
            });
          });
          return list;
        } catch {
          return [] as DirectChatMessage[];
        }
      }),
    );

    const allMessages = perChatMessages
      .flat()
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
    return { chats, messages: allMessages };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteDirectChatMessageForAdmin(
  chatId: string,
  messageId: string,
): Promise<void> {
  const safeChatId = toSafeDocId(chatId);
  const safeMsgId = toSafeDocId(messageId);
  const path = `directChats/${safeChatId}/messages/${safeMsgId}`;
  try {
    await deleteDoc(doc(db, 'directChats', safeChatId, 'messages', safeMsgId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
