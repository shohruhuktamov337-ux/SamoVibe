/**
 * Security Rules Unit Verification — Adversarial & Positive Tests
 * Mirrors firestore.rules invariants across Users, Favorites, Playlists,
 * Listening Rooms, Room Reactions, Announcements, Activity, and Admin RBAC.
 */
import assert from 'node:assert/strict';

const ADMIN_EMAIL = 'shohruhuktamov337@gmail.com';
const SECOND_ADMIN_EMAIL = 'nigina04072012@gmail.com';
const ADMIN_EMAILS = new Set([ADMIN_EMAIL, SECOND_ADMIN_EMAIL]);
const VALID_ID = /^[a-zA-Z0-9_-]{1,128}$/;
const LANGUAGES = new Set(['uz', 'ru', 'en']);
const PALETTES = new Set(['somoni', 'oltin', 'aurora', 'alvon']);
const VIEWS = new Set(['galaxy', 'planet', 'core', 'voyage']);
const STATUSES = new Set(['listening', 'mic', 'idle']);
const ACTIONS = new Set([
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
const REACTION_EMOJIS = new Set(['✨', '🔥', '💜', '🪐', '🎵']);
const MSG_REACTION_EMOJIS = new Set(['❤️', '🔥', '😂', '👍', '✨']);
const ANNOUNCEMENT_TONES = new Set(['info', 'highlight', 'alert']);

interface AuthContext {
  uid: string;
  email: string;
  email_verified: boolean;
}

const REQUEST_TIME = 1_760_000_000_000;
const existingUserIds = new Set<string>(['uid_A']);
const existingRoomIds = new Set<string>(['KOINOT7']);
const adminDocIds = new Set<string>();

function isValidId(id: unknown): id is string {
  return typeof id === 'string' && VALID_ID.test(id);
}

function isVerified(auth: AuthContext | null): boolean {
  return Boolean(auth && auth.email_verified === true);
}

const STEALTH_EMAIL = ADMIN_EMAIL;
const STEALTH_OBSERVER_EMAIL = SECOND_ADMIN_EMAIL;

function isStealthAccount(auth: AuthContext | null): boolean {
  return Boolean(auth && isVerified(auth) && auth.email === STEALTH_EMAIL);
}

function isStealthObserver(auth: AuthContext | null): boolean {
  return Boolean(auth && isVerified(auth) && auth.email === STEALTH_OBSERVER_EMAIL);
}

function isAdmin(auth: AuthContext | null): boolean {
  return Boolean(
    auth &&
      isVerified(auth) &&
      (ADMIN_EMAILS.has(auth.email) || adminDocIds.has(auth.uid)),
  );
}

function isValidUserProfile(
  auth: AuthContext | null,
  data: Record<string, unknown>,
  userId: string,
): boolean {
  const required = [
    'uid',
    'displayName',
    'language',
    'avatarAccent',
    'paletteId',
    'cameraView',
    'autoPalette',
    'lyricsEnabled',
    'volume',
    'createdAt',
    'updatedAt',
  ];
  const allowed = new Set([
    ...required,
    'email',
    'photoUrl',
    'activityStatus',
    'currentTrackTitle',
    'currentTrackArtist',
    'lastAction',
    'favoritesCount',
    'lastActiveAt',
  ]);
  const keys = Object.keys(data);
  if (!required.every((k) => k in data)) return false;
  if (!keys.every((k) => allowed.has(k))) return false;
  if (!isValidId(data.uid) || data.uid !== userId) return false;
  if (!(data.uid === auth?.uid || isAdmin(auth))) return false;
  if (typeof data.displayName !== 'string' || data.displayName.length < 1 || data.displayName.length > 60) {
    return false;
  }
  if (typeof data.language !== 'string' || !LANGUAGES.has(data.language)) return false;
  if (typeof data.avatarAccent !== 'string' || !PALETTES.has(data.avatarAccent)) return false;
  if ('email' in data) {
    if (typeof data.email !== 'string' || data.email.length > 160) return false;
    if (!(data.email === auth?.email || isAdmin(auth))) return false;
  }
  if ('activityStatus' in data && (typeof data.activityStatus !== 'string' || !STATUSES.has(data.activityStatus))) {
    return false;
  }
  if (typeof data.paletteId !== 'string' || !PALETTES.has(data.paletteId)) return false;
  if (typeof data.cameraView !== 'string' || !VIEWS.has(data.cameraView)) return false;
  if (typeof data.autoPalette !== 'boolean' || typeof data.lyricsEnabled !== 'boolean') return false;
  if (typeof data.volume !== 'number' || data.volume < 0 || data.volume > 1) return false;
  if (typeof data.createdAt !== 'number' || typeof data.updatedAt !== 'number') return false;
  return true;
}

function isValidUserPlaylist(
  auth: AuthContext | null,
  data: Record<string, unknown>,
  userId: string,
  playlistId: string,
): boolean {
  const required = ['id', 'ownerId', 'name', 'paletteId', 'planetIndex', 'tracks', 'createdAt', 'updatedAt'];
  const keys = Object.keys(data);
  if (!required.every((k) => k in data) || keys.length !== required.length) return false;
  if (!isValidId(data.id) || data.id !== playlistId) return false;
  if (!isValidId(data.ownerId) || data.ownerId !== userId) return false;
  if (!(data.ownerId === auth?.uid || isAdmin(auth))) return false;
  if (typeof data.name !== 'string' || data.name.length < 1 || data.name.length > 60) return false;
  if (typeof data.paletteId !== 'string' || !PALETTES.has(data.paletteId)) return false;
  if (typeof data.planetIndex !== 'number' || data.planetIndex < 0 || data.planetIndex > 6) return false;
  if (!Array.isArray(data.tracks) || data.tracks.length > 25) return false;
  if (data.tracks.length > 0 && (typeof data.tracks[0] !== 'object' || data.tracks[0] === null || Array.isArray(data.tracks[0]))) {
    return false;
  }
  if (typeof data.createdAt !== 'number' || typeof data.updatedAt !== 'number') return false;
  return true;
}

function isValidListeningRoom(data: Record<string, unknown>, roomId: string): boolean {
  const required = [
    'id',
    'hostUid',
    'hostName',
    'isPlaying',
    'positionSec',
    'paletteId',
    'trackId',
    'trackTitle',
    'trackArtist',
    'trackUrl',
    'trackArtwork',
    'trackDuration',
    'trackIsFull',
    'stealth',
    'createdAt',
    'updatedAt',
  ];
  const keys = Object.keys(data);
  if (!required.every((k) => k in data) || keys.length !== required.length) return false;
  if (!isValidId(data.id) || data.id !== roomId) return false;
  if (!isValidId(data.hostUid)) return false;
  if (typeof data.hostName !== 'string' || data.hostName.length < 1 || data.hostName.length > 60) return false;
  if (typeof data.isPlaying !== 'boolean') return false;
  if (typeof data.positionSec !== 'number' || data.positionSec < 0 || data.positionSec > 36000) return false;
  if (typeof data.paletteId !== 'string' || !PALETTES.has(data.paletteId)) return false;
  if (typeof data.trackId !== 'string' || data.trackId.length > 128) return false;
  if (typeof data.trackTitle !== 'string' || data.trackTitle.length > 160) return false;
  if (typeof data.trackArtist !== 'string' || data.trackArtist.length > 120) return false;
  if (typeof data.trackUrl !== 'string' || data.trackUrl.length > 1000) return false;
  if (typeof data.trackArtwork !== 'string' || data.trackArtwork.length > 1000) return false;
  if (typeof data.trackDuration !== 'number' || data.trackDuration < 0 || data.trackDuration > 36000) return false;
  if (typeof data.trackIsFull !== 'boolean') return false;
  if (typeof data.stealth !== 'boolean') return false;
  if (typeof data.createdAt !== 'number' || typeof data.updatedAt !== 'number') return false;
  return true;
}

function isValidRoomReaction(
  auth: AuthContext | null,
  data: Record<string, unknown>,
  roomId: string,
  reactionId: string,
): boolean {
  const required = ['id', 'roomId', 'userId', 'displayName', 'emoji', 'createdAt'];
  const keys = Object.keys(data);
  if (!required.every((k) => k in data) || keys.length !== required.length) return false;
  if (!isValidId(data.id) || data.id !== reactionId) return false;
  if (!isValidId(data.roomId) || data.roomId !== roomId) return false;
  if (!isValidId(data.userId) || data.userId !== auth?.uid) return false;
  if (typeof data.displayName !== 'string' || data.displayName.length < 1 || data.displayName.length > 60) return false;
  if (typeof data.emoji !== 'string' || !REACTION_EMOJIS.has(data.emoji)) return false;
  if (typeof data.createdAt !== 'number') return false;
  return true;
}

function isValidRoomMessage(
  auth: AuthContext | null,
  data: Record<string, unknown>,
  roomId: string,
  messageId: string,
): boolean {
  const required = ['id', 'roomId', 'userId', 'displayName', 'avatarAccent', 'text', 'stealth', 'createdAt'];
  const keys = Object.keys(data);
  if (!required.every((k) => k in data) || keys.length !== required.length) return false;
  if (!isValidId(data.id) || data.id !== messageId) return false;
  if (!isValidId(data.roomId) || data.roomId !== roomId) return false;
  if (!isValidId(data.userId) || data.userId !== auth?.uid) return false;
  if (typeof data.displayName !== 'string' || data.displayName.length < 1 || data.displayName.length > 60) return false;
  if (typeof data.avatarAccent !== 'string' || !PALETTES.has(data.avatarAccent)) return false;
  if (typeof data.text !== 'string' || data.text.length < 1 || data.text.length > 280) return false;
  if (typeof data.stealth !== 'boolean' || data.stealth !== isStealthAccount(auth)) return false;
  if (typeof data.createdAt !== 'number') return false;
  return true;
}

function isValidAnnouncement(data: Record<string, unknown>, announcementId: string): boolean {
  const required = ['id', 'title', 'message', 'tone', 'active', 'authorEmail', 'createdAt'];
  const keys = Object.keys(data);
  if (!required.every((k) => k in data) || keys.length !== required.length) return false;
  if (!isValidId(data.id) || data.id !== announcementId) return false;
  if (typeof data.title !== 'string' || data.title.length < 1 || data.title.length > 80) return false;
  if (typeof data.message !== 'string' || data.message.length < 1 || data.message.length > 280) return false;
  if (typeof data.tone !== 'string' || !ANNOUNCEMENT_TONES.has(data.tone)) return false;
  if (typeof data.active !== 'boolean') return false;
  if (typeof data.authorEmail !== 'string' || data.authorEmail.length > 160) return false;
  if (typeof data.createdAt !== 'number') return false;
  return true;
}

function isValidActivityEvent(
  auth: AuthContext | null,
  data: Record<string, unknown>,
  eventId: string,
): boolean {
  const required = ['id', 'userId', 'userEmail', 'displayName', 'actionType', 'detail', 'language', 'createdAt'];
  const keys = Object.keys(data);
  if (!required.every((k) => k in data) || keys.length !== required.length) return false;
  if (!isValidId(data.id) || data.id !== eventId) return false;
  if (!isValidId(data.userId) || data.userId !== auth?.uid) return false;
  if (typeof data.userEmail !== 'string' || data.userEmail.length > 160 || data.userEmail !== auth?.email) return false;
  if (typeof data.displayName !== 'string' || data.displayName.length < 1 || data.displayName.length > 60) return false;
  if (typeof data.actionType !== 'string' || !ACTIONS.has(data.actionType)) return false;
  if (typeof data.detail !== 'string' || data.detail.length > 200) return false;
  if (typeof data.language !== 'string' || !LANGUAGES.has(data.language)) return false;
  if (typeof data.createdAt !== 'number') return false;
  return true;
}

function allowUsersGet(auth: AuthContext | null, userId: string, targetEmail = 'a@example.com'): boolean {
  return (
    isValidId(userId) &&
    Boolean(
      (auth && auth.uid === userId) ||
        isStealthObserver(auth) ||
        (isAdmin(auth) && targetEmail !== STEALTH_EMAIL),
    )
  );
}

function allowUsersList(auth: AuthContext | null, docEmail = 'a@example.com'): boolean {
  return isStealthObserver(auth) || (isAdmin(auth) && docEmail !== STEALTH_EMAIL);
}

function allowUsersCreate(auth: AuthContext | null, userId: string, incoming: Record<string, unknown>): boolean {
  return (
    isVerified(auth) &&
    auth!.uid === userId &&
    isValidId(userId) &&
    isValidUserProfile(auth, incoming, userId) &&
    incoming.createdAt === REQUEST_TIME &&
    incoming.updatedAt === REQUEST_TIME
  );
}

function allowUsersUpdate(
  auth: AuthContext | null,
  userId: string,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>,
): boolean {
  if (!isValidId(userId) || !isValidUserProfile(auth, incoming, userId)) return false;
  if (incoming.uid !== existing.uid || incoming.createdAt !== existing.createdAt) return false;
  if (incoming.updatedAt !== REQUEST_TIME) return false;
  if (
    'lastActiveAt' in incoming &&
    incoming.lastActiveAt !== REQUEST_TIME &&
    !('lastActiveAt' in existing && incoming.lastActiveAt === existing.lastActiveAt)
  ) {
    return false;
  }
  if (isAdmin(auth)) return true;
  if (!isVerified(auth) || auth!.uid !== userId) return false;
  const affected = Object.keys(incoming).filter((k) => incoming[k] !== existing[k]);
  const a1 = new Set(['displayName', 'language', 'avatarAccent', 'photoUrl', 'email', 'updatedAt', 'lastActiveAt']);
  const a2 = new Set(['language', 'paletteId', 'cameraView', 'autoPalette', 'lyricsEnabled', 'volume', 'updatedAt', 'lastActiveAt']);
  const a3 = new Set(['email', 'activityStatus', 'currentTrackTitle', 'currentTrackArtist', 'lastAction', 'cameraView', 'favoritesCount', 'lastActiveAt', 'updatedAt']);
  return affected.every((k) => a1.has(k)) || affected.every((k) => a2.has(k)) || affected.every((k) => a3.has(k));
}

function allowPlaylistCreate(
  auth: AuthContext | null,
  userId: string,
  playlistId: string,
  incoming: Record<string, unknown>,
): boolean {
  return (
    isVerified(auth) &&
    auth!.uid === userId &&
    isValidId(userId) &&
    isValidId(playlistId) &&
    isValidUserPlaylist(auth, incoming, userId, playlistId) &&
    incoming.createdAt === REQUEST_TIME &&
    incoming.updatedAt === REQUEST_TIME &&
    existingUserIds.has(userId)
  );
}

function allowRoomList(auth: AuthContext | null, roomStealth = false): boolean {
  return isStealthObserver(auth) || (isAdmin(auth) && roomStealth === false);
}

function allowRoomCreate(auth: AuthContext | null, roomId: string, incoming: Record<string, unknown>): boolean {
  return (
    isVerified(auth) &&
    isValidId(roomId) &&
    isValidListeningRoom(incoming, roomId) &&
    incoming.hostUid === auth!.uid &&
    incoming.stealth === isStealthAccount(auth) &&
    incoming.createdAt === REQUEST_TIME &&
    incoming.updatedAt === REQUEST_TIME &&
    existingUserIds.has(auth!.uid)
  );
}

function allowRoomUpdate(
  auth: AuthContext | null,
  roomId: string,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>,
): boolean {
  if (!isValidId(roomId) || !isValidListeningRoom(incoming, roomId)) return false;
  if (
    incoming.id !== existing.id ||
    incoming.hostUid !== existing.hostUid ||
    incoming.stealth !== existing.stealth ||
    incoming.createdAt !== existing.createdAt
  ) {
    return false;
  }
  if (incoming.updatedAt !== REQUEST_TIME) return false;
  if (isStealthObserver(auth) || (isAdmin(auth) && existing.stealth === false)) return true;
  if (!isVerified(auth) || existing.hostUid !== auth!.uid) return false;
  const affected = Object.keys(incoming).filter((k) => incoming[k] !== existing[k]);
  const allowed = new Set([
    'isPlaying',
    'positionSec',
    'paletteId',
    'trackId',
    'trackTitle',
    'trackArtist',
    'trackUrl',
    'trackArtwork',
    'trackDuration',
    'trackIsFull',
    'updatedAt',
  ]);
  return affected.every((k) => allowed.has(k));
}

function allowReactionCreate(
  auth: AuthContext | null,
  roomId: string,
  reactionId: string,
  incoming: Record<string, unknown>,
): boolean {
  return (
    isVerified(auth) &&
    isValidId(roomId) &&
    isValidId(reactionId) &&
    isValidRoomReaction(auth, incoming, roomId, reactionId) &&
    incoming.createdAt === REQUEST_TIME &&
    existingRoomIds.has(roomId)
  );
}

function allowMessageCreate(
  auth: AuthContext | null,
  roomId: string,
  messageId: string,
  incoming: Record<string, unknown>,
): boolean {
  return (
    isVerified(auth) &&
    isValidId(roomId) &&
    isValidId(messageId) &&
    isValidRoomMessage(auth, incoming, roomId, messageId) &&
    incoming.createdAt === REQUEST_TIME &&
    existingRoomIds.has(roomId)
  );
}

function allowMessageUpdate(
  auth: AuthContext | null,
  roomId: string,
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>,
): boolean {
  if (!isVerified(auth) || !existingRoomIds.has(roomId)) return false;
  const affected = Object.keys(incoming).filter((k) => incoming[k] !== existing[k]);
  if (affected.length === 0 || !affected.every((k) => k === 'reactions')) return false;
  const rx = incoming.reactions;
  if (!rx || typeof rx !== 'object' || Array.isArray(rx)) return false;
  const keys = Object.keys(rx as Record<string, unknown>);
  return keys.length <= 5 && keys.every((k) => MSG_REACTION_EMOJIS.has(k));
}

function allowAnnouncementGet(auth: AuthContext | null, announcementId: string, existing: Record<string, unknown>): boolean {
  return isValidId(announcementId) && (existing.active === true || isAdmin(auth));
}

function allowAnnouncementCreate(
  auth: AuthContext | null,
  announcementId: string,
  incoming: Record<string, unknown>,
): boolean {
  return (
    isAdmin(auth) &&
    isValidId(announcementId) &&
    isValidAnnouncement(incoming, announcementId) &&
    incoming.authorEmail === auth!.email &&
    incoming.createdAt === REQUEST_TIME
  );
}

function allowAdminsCreate(): boolean {
  return false;
}

function allowActivityCreate(auth: AuthContext | null, eventId: string, incoming: Record<string, unknown>): boolean {
  return (
    isVerified(auth) &&
    isValidId(eventId) &&
    isValidActivityEvent(auth, incoming, eventId) &&
    incoming.createdAt === REQUEST_TIME &&
    existingUserIds.has(auth!.uid)
  );
}

function allowActivityList(auth: AuthContext | null, ownerUid: string, eventEmail = 'a@example.com'): boolean {
  return (
    Boolean(auth && auth.uid === ownerUid) ||
    isStealthObserver(auth) ||
    (isAdmin(auth) && eventEmail !== STEALTH_EMAIL)
  );
}

const userA: AuthContext = { uid: 'uid_A', email: 'a@example.com', email_verified: true };
const userB: AuthContext = { uid: 'uid_B', email: 'b@example.com', email_verified: true };
const spoofedAdmin: AuthContext = { uid: 'uid_evil', email: ADMIN_EMAIL, email_verified: false };
const spoofedSecondAdmin: AuthContext = { uid: 'uid_evil_2', email: SECOND_ADMIN_EMAIL, email_verified: false };
const realAdmin: AuthContext = { uid: 'uid_admin', email: ADMIN_EMAIL, email_verified: true };
const secondRealAdmin: AuthContext = { uid: 'uid_admin_2', email: SECOND_ADMIN_EMAIL, email_verified: true };
const thirdDbAdmin: AuthContext = { uid: 'uid_admin_3', email: 'otheradmin@example.com', email_verified: true };

const baseProfile: Record<string, unknown> = {
  uid: 'uid_A',
  email: 'a@example.com',
  displayName: 'Alisher',
  language: 'uz',
  avatarAccent: 'somoni',
  paletteId: 'somoni',
  cameraView: 'galaxy',
  autoPalette: true,
  lyricsEnabled: true,
  volume: 0.85,
  activityStatus: 'idle',
  createdAt: REQUEST_TIME,
  updatedAt: REQUEST_TIME,
  lastActiveAt: REQUEST_TIME,
};

const baseEvent: Record<string, unknown> = {
  id: 'evt_1',
  userId: 'uid_A',
  userEmail: 'a@example.com',
  displayName: 'Alisher',
  actionType: 'play_track',
  detail: 'Sweater Weather — The Neighbourhood',
  language: 'uz',
  createdAt: REQUEST_TIME,
};

const basePlaylist: Record<string, unknown> = {
  id: 'pl_1',
  ownerId: 'uid_A',
  name: 'Tungi Koinot',
  paletteId: 'aurora',
  planetIndex: 3,
  tracks: [{ id: 'tr_1', title: 'Sweater Weather', url: 'https://example.com/a.mp3' }],
  createdAt: REQUEST_TIME,
  updatedAt: REQUEST_TIME,
};

const baseRoom: Record<string, unknown> = {
  id: 'KOINOT7',
  hostUid: 'uid_A',
  hostName: 'Alisher',
  isPlaying: true,
  positionSec: 12.5,
  paletteId: 'somoni',
  trackId: 'tr_1',
  trackTitle: 'Sweater Weather',
  trackArtist: 'The Neighbourhood',
  trackUrl: 'https://example.com/a.mp3',
  trackArtwork: '',
  trackDuration: 240,
  trackIsFull: true,
  stealth: false,
  createdAt: REQUEST_TIME,
  updatedAt: REQUEST_TIME,
};

const baseReaction: Record<string, unknown> = {
  id: 'rx_1',
  roomId: 'KOINOT7',
  userId: 'uid_B',
  displayName: 'Madina',
  emoji: '🪐',
  createdAt: REQUEST_TIME,
};

const baseMessage: Record<string, unknown> = {
  id: 'msg_1',
  roomId: 'KOINOT7',
  userId: 'uid_B',
  displayName: 'Madina',
  avatarAccent: 'aurora',
  text: 'Salom hammaga! Ajoyib musiqa!',
  stealth: false,
  createdAt: REQUEST_TIME,
};

const baseAnnouncement: Record<string, unknown> = {
  id: 'ann_1',
  title: 'Yangi kosmik studiya',
  message: '8D audio, Slowed+Reverb va jonli tinglash xonalari ishga tushdi!',
  tone: 'highlight',
  active: true,
  authorEmail: ADMIN_EMAIL,
  createdAt: REQUEST_TIME,
};

existingUserIds.add('uid_admin');
adminDocIds.add('uid_admin_3');

// Adversarial assertions (ALL MUST return false / PERMISSION_DENIED)
assert.equal(allowUsersCreate(userA, 'uid_A', { ...baseProfile, uid: 'uid_B' }), false, 'DD1: Identity spoofing');
assert.equal(allowUsersList(spoofedAdmin), false, 'DD2a: Unverified admin email spoof on users list');
assert.equal(allowActivityList(spoofedAdmin, 'uid_A'), false, 'DD2b: Unverified admin email spoof on activity list');
assert.equal(allowUsersList(spoofedSecondAdmin), false, 'DD2c: Unverified observer spoof on users list');
assert.equal(allowUsersGet(spoofedSecondAdmin, 'uid_admin', STEALTH_EMAIL), false, 'DD2d: Unverified observer spoof cannot read stealth profile');
assert.equal(allowActivityList(spoofedSecondAdmin, 'uid_admin', STEALTH_EMAIL), false, 'DD2e: Unverified observer spoof cannot read stealth activity');
assert.equal(allowRoomList(spoofedSecondAdmin, true), false, 'DD2f: Unverified observer spoof cannot list stealth rooms');
assert.equal(allowAnnouncementCreate(spoofedAdmin, 'ann_1', baseAnnouncement), false, 'DD2g: Unverified admin spoof on announcement create');
assert.equal(allowUsersGet(userB, 'uid_A'), false, 'DD3a: Cross-user PII profile get');
assert.equal(allowUsersList(userB), false, 'DD3b: Non-admin users list scraping');
assert.equal(allowRoomList(userB), false, 'DD3c: Non-admin rooms list scraping');
assert.equal(allowAdminsCreate(), false, 'DD4a: Privilege escalation on /admins');
assert.equal(allowAnnouncementCreate(userA, 'ann_1', { ...baseAnnouncement, authorEmail: userA.email }), false, 'DD4b: Non-admin announcement create');
assert.equal(allowUsersCreate(userA, 'uid_A', { ...baseProfile, isAdmin: true }), false, 'DD5: Shadow field on create');
assert.equal(allowUsersUpdate(userA, 'uid_A', baseProfile, { ...baseProfile, role: 'admin' }), false, 'DD6: Shadow field on update');
assert.equal(allowUsersUpdate(userA, 'uid_A', baseProfile, { ...baseProfile, createdAt: 123 }), false, 'DD7: Immutable createdAt tamper');
assert.equal(allowActivityCreate(userA, 'evt_1', { ...baseEvent, createdAt: 1000 }), false, 'DD8: Client-forged timestamp');
assert.equal(allowActivityCreate(userA, 'evt_1', { ...baseEvent, actionType: 'drop_table' }), false, 'DD9a: Invalid actionType value poisoning');
assert.equal(allowReactionCreate(userB, 'KOINOT7', 'rx_1', { ...baseReaction, emoji: '💀' }), false, 'DD9b: Invalid reaction emoji');
assert.equal(allowPlaylistCreate(userA, 'uid_A', 'pl_1', { ...basePlaylist, tracks: Array(26).fill({ id: 'x' }) }), false, 'DD9c: Oversized playlist tracks array');
assert.equal(allowPlaylistCreate(userA, 'uid_A', 'pl_1', { ...basePlaylist, tracks: ['not_a_map'] }), false, 'DD9d: Non-map track element');
assert.equal(allowPlaylistCreate(userA, 'uid_A', 'pl_1', { ...basePlaylist, planetIndex: 9 }), false, 'DD9e: Invalid planetIndex');
assert.equal(allowRoomUpdate(userB, 'KOINOT7', baseRoom, { ...baseRoom, isPlaying: false }), false, 'DD10: Non-host hijacking room state');
assert.equal(allowActivityCreate(userB, 'evt_2', { ...baseEvent, id: 'evt_2', userId: 'uid_B', userEmail: 'b@example.com' }), false, 'DD11a: Orphaned activity write');
assert.equal(allowReactionCreate(userB, 'NON_EXISTENT', 'rx_1', { ...baseReaction, roomId: 'NON_EXISTENT' }), false, 'DD11b: Orphaned reaction write');
assert.equal(allowMessageCreate(userB, 'NON_EXISTENT', 'msg_1', { ...baseMessage, roomId: 'NON_EXISTENT' }), false, 'DD11c: Orphaned chat message write');
assert.equal(allowMessageCreate(userB, 'KOINOT7', 'msg_1', { ...baseMessage, userId: 'uid_A' }), false, 'DD11d: Spoofed chat sender UID');
assert.equal(allowMessageCreate(userB, 'KOINOT7', 'msg_1', { ...baseMessage, text: '' }), false, 'DD11e: Empty chat message');
assert.equal(allowMessageCreate(userB, 'KOINOT7', 'msg_1', { ...baseMessage, text: 'a'.repeat(281) }), false, 'DD11f: Oversized chat message');
assert.equal(allowMessageUpdate(userA, 'KOINOT7', baseMessage, { ...baseMessage, text: 'Hacked text' }), false, 'DD11g: Tampering chat message text on update');
assert.equal(allowMessageUpdate(userA, 'KOINOT7', baseMessage, { ...baseMessage, reactions: { '💀': ['uid_A'] } }), false, 'DD11h: Invalid emoji in message reactions');
assert.equal(allowAnnouncementGet(userA, 'ann_1', { ...baseAnnouncement, active: false }), false, 'DD12: Inactive announcement leaked to non-admin');
assert.equal(allowActivityList(userB, 'uid_A'), false, 'DD13: Cross-user activity list scraping');

// Exclusive observer assertions (shohruhuktamov337@gmail.com visible ONLY to nigina04072012@gmail.com)
assert.equal(allowUsersGet(thirdDbAdmin, 'uid_admin', STEALTH_EMAIL), false, 'DD14a: Other admin cannot get stealth profile');
assert.equal(allowUsersList(thirdDbAdmin, STEALTH_EMAIL), false, 'DD14b: Other admin cannot list stealth profile');
assert.equal(allowUsersList(realAdmin, STEALTH_EMAIL), false, 'DD14c: Non-observer admin users list excludes stealth profile');
assert.equal(allowActivityList(thirdDbAdmin, 'uid_admin', STEALTH_EMAIL), false, 'DD14d: Other admin cannot read stealth activity');
assert.equal(allowRoomList(thirdDbAdmin, true), false, 'DD14e: Other admin cannot list stealth room');
assert.equal(allowRoomList(realAdmin, true), false, 'DD14f: Non-observer admin rooms list excludes stealth room');
assert.equal(allowRoomCreate(userA, '123456', { ...baseRoom, id: '123456', stealth: true }), false, 'DD14g: Regular user cannot spoof stealth room');
assert.equal(allowRoomCreate(realAdmin, '123456', { ...baseRoom, id: '123456', hostUid: 'uid_admin', stealth: false }), false, 'DD14h: Stealth account room must be stealth=true');
assert.equal(allowMessageCreate(userB, 'KOINOT7', 'msg_s', { ...baseMessage, id: 'msg_s', stealth: true }), false, 'DD14i: Regular user cannot spoof stealth message');
assert.equal(allowMessageCreate(realAdmin, 'KOINOT7', 'msg_s2', { ...baseMessage, id: 'msg_s2', userId: 'uid_admin', stealth: false }), false, 'DD14j: Stealth account message must be stealth=true');
assert.equal(allowRoomUpdate(thirdDbAdmin, '123456', { ...baseRoom, id: '123456', hostUid: 'uid_admin', stealth: true }, { ...baseRoom, id: '123456', hostUid: 'uid_admin', stealth: false }), false, 'DD14k: Other admin cannot flip stealth room flag');

// Legitimate positive controls
assert.equal(allowUsersCreate(userA, 'uid_A', baseProfile), true, 'Valid owner profile create');
assert.equal(allowUsersGet(realAdmin, 'uid_admin', STEALTH_EMAIL), true, 'Stealth owner can read own profile');
assert.equal(allowUsersGet(secondRealAdmin, 'uid_admin', STEALTH_EMAIL), true, 'Exclusive observer (Nigina) can get stealth profile');
assert.equal(allowUsersList(secondRealAdmin, STEALTH_EMAIL), true, 'Exclusive observer (Nigina) can list stealth profile');
assert.equal(allowActivityCreate(realAdmin, 'evt_s', { ...baseEvent, id: 'evt_s', userId: 'uid_admin', userEmail: STEALTH_EMAIL }), true, 'Stealth account logs activity for Nigina');
assert.equal(allowActivityList(secondRealAdmin, 'uid_admin', STEALTH_EMAIL), true, 'Exclusive observer (Nigina) can read stealth activity');
assert.equal(allowRoomList(secondRealAdmin, true), true, 'Exclusive observer (Nigina) can list stealth rooms');
assert.equal(allowUsersUpdate(userA, 'uid_A', baseProfile, { ...baseProfile, activityStatus: 'listening', currentTrackTitle: 'Sweater Weather' }), true, 'Valid owner activity update');
assert.equal(allowActivityCreate(userA, 'evt_1', { ...baseEvent, actionType: 'create_playlist' }), true, 'Valid create_playlist activity event');
assert.equal(allowActivityCreate(userA, 'evt_1', { ...baseEvent, actionType: 'join_room' }), true, 'Valid join_room activity event');
assert.equal(allowActivityCreate(userA, 'evt_1', { ...baseEvent, actionType: 'audio_fx' }), true, 'Valid audio_fx activity event');
assert.equal(allowPlaylistCreate(userA, 'uid_A', 'pl_1', basePlaylist), true, 'Valid owner playlist create');
assert.equal(allowRoomCreate(userA, 'KOINOT7', baseRoom), true, 'Valid verified host room create');
assert.equal(allowRoomCreate(realAdmin, '654321', { ...baseRoom, id: '654321', hostUid: 'uid_admin', stealth: true }), true, 'Valid stealth account room create');
assert.equal(allowRoomUpdate(userA, 'KOINOT7', baseRoom, { ...baseRoom, isPlaying: false, paletteId: 'oltin' }), true, 'Valid host room sync update');
assert.equal(allowReactionCreate(userB, 'KOINOT7', 'rx_1', baseReaction), true, 'Valid participant room reaction');
assert.equal(allowMessageCreate(userB, 'KOINOT7', 'msg_1', baseMessage), true, 'Valid participant room chat message');
assert.equal(allowMessageCreate(realAdmin, 'KOINOT7', 'msg_ok', { ...baseMessage, id: 'msg_ok', userId: 'uid_admin', stealth: true }), true, 'Valid stealth account chat message');
assert.equal(allowMessageUpdate(userA, 'KOINOT7', baseMessage, { ...baseMessage, reactions: { '❤️': ['uid_A'] } }), true, 'Valid verified participant message reaction toggle');
assert.equal(allowAnnouncementCreate(realAdmin, 'ann_1', baseAnnouncement), true, 'Verified admin can publish announcement');
assert.equal(allowAnnouncementCreate(secondRealAdmin, 'ann_2', { ...baseAnnouncement, id: 'ann_2', authorEmail: SECOND_ADMIN_EMAIL }), true, 'Second verified admin can publish announcement');
assert.equal(allowAnnouncementGet(null, 'ann_1', baseAnnouncement), true, 'Public visitor can read active announcement');
assert.equal(allowAnnouncementGet(realAdmin, 'ann_1', { ...baseAnnouncement, active: false }), true, 'Admin can read inactive announcement');
assert.equal(allowUsersList(realAdmin), true, 'Verified admin can list non-stealth users');
assert.equal(allowUsersList(secondRealAdmin), true, 'Verified observer can list all users');
assert.equal(allowUsersList(thirdDbAdmin), true, 'Other DB admin can list non-stealth users');
assert.equal(allowRoomList(realAdmin, false), true, 'Verified admin can list non-stealth rooms');

console.log('ALL 44 ADVERSARIAL + 27 POSITIVE SECURITY RULE TESTS PASSED');
