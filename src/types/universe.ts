export type TrackSource = 'synth' | 'file' | 'url' | 'search';

export type SynthPresetId = 'nebula-breath' | 'star-rain' | 'galaxy-waltz';

export interface CosmicTrack {
  id: string;
  title: string;
  artist: string;
  source: TrackSource;
  duration: number;
  url?: string;
  artwork?: string;
  isFullTrack?: boolean;
  synthPreset?: SynthPresetId;
}

export interface SearchTrackItem {
  id: string;
  title: string;
  artist: string;
  duration: number;
  artwork?: string;
  streamUrl: string;
  provider: 'jiosaavn' | 'audius' | 'itunes' | 'deezer';
  isFullTrack: boolean;
}

export interface LyricLine {
  time: number;
  text: string;
}

export type AppLanguage = 'uz' | 'ru' | 'en';

export type CameraViewId = 'galaxy' | 'planet' | 'core' | 'voyage';

export type CosmicPaletteId = 'somoni' | 'oltin' | 'aurora' | 'alvon';

export type UserActivityStatus = 'listening' | 'mic' | 'idle';

export type ActivityActionType =
  | 'sign_in'
  | 'play_track'
  | 'search_song'
  | 'toggle_mic'
  | 'add_favorite'
  | 'change_language'
  | 'change_view'
  | 'create_playlist'
  | 'join_room'
  | 'audio_fx';

export type EqPresetId = 'flat' | 'bass' | 'vocal' | 'cosmic' | 'night';

export type AmbientSoundId = 'off' | 'rain' | 'space' | 'lofi';

export interface AudioFxSettings {
  spatial8D: boolean;
  slowedReverb: boolean;
  bassBoost: boolean;
  eqPreset: EqPresetId;
  /** 5-band gain in dB: [60Hz, 250Hz, 1kHz, 4kHz, 12kHz] (-12..+12) */
  eqGains: [number, number, number, number, number];
  ambientSound: AmbientSoundId;
  ambientVolume: number;
}

export interface VisualFxSettings {
  cometTrail: boolean;
  auroraWaves: boolean;
}

export interface UserPlaylist {
  id: string;
  ownerId: string;
  name: string;
  paletteId: CosmicPaletteId;
  planetIndex: number;
  tracks: CosmicTrack[];
  createdAtMs: number;
}

export interface ListeningHistoryItem {
  track: CosmicTrack;
  playedAtMs: number;
}

export type RoomReactionEmoji = '✨' | '🔥' | '💜' | '🪐' | '🎵';

export interface ListeningRoom {
  id: string;
  hostUid: string;
  hostName: string;
  isPlaying: boolean;
  positionSec: number;
  paletteId: CosmicPaletteId;
  trackId: string;
  trackTitle: string;
  trackArtist: string;
  trackUrl: string;
  trackArtwork?: string;
  trackDuration: number;
  trackIsFull: boolean;
  stealth?: boolean;
  updatedAtMs: number;
}

export interface RoomReaction {
  id: string;
  roomId: string;
  userId: string;
  displayName: string;
  emoji: RoomReactionEmoji;
  createdAtMs: number;
}

export type RoomMessageReactionEmoji = '❤️' | '🔥' | '😂' | '👍' | '✨';

export type ChatBackgroundId = 'nebula' | 'starfield' | 'aurora' | 'sunset' | 'glass';

export type MessageDeliveryStatus = 'sending' | 'failed' | 'sent' | 'seen';

export interface RoomChatMessage {
  id: string;
  roomId: string;
  userId: string;
  displayName: string;
  username?: string;
  avatarAccent: CosmicPaletteId;
  text: string;
  stealth?: boolean;
  reactions?: Partial<Record<RoomMessageReactionEmoji, string[]>>;
  createdAtMs: number;
  deliveryStatus?: MessageDeliveryStatus;
  hasPendingWrites?: boolean;
}

export interface UsernameDirectoryItem {
  username: string;
  uid: string;
  displayName: string;
  avatarAccent: CosmicPaletteId;
  photoUrl?: string;
  lastActiveAtMs?: number;
}

export interface DirectChatParticipantSnapshot {
  displayName: string;
  username: string;
  avatarAccent: CosmicPaletteId;
  photoUrl?: string;
}

export interface DirectChat {
  id: string;
  participantIds: [string, string];
  participantProfiles: Record<string, DirectChatParticipantSnapshot>;
  lastMessageText: string;
  lastMessageSenderId: string;
  lastMessageAtMs: number;
  readAtMs: Record<string, number>;
  stealth?: boolean;
  updatedAtMs: number;
}

export interface DirectChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderUsername: string;
  avatarAccent: CosmicPaletteId;
  text: string;
  stealth?: boolean;
  reactions?: Partial<Record<RoomMessageReactionEmoji, string[]>>;
  createdAtMs: number;
  deliveryStatus?: MessageDeliveryStatus;
  hasPendingWrites?: boolean;
}

export type AnnouncementTone = 'info' | 'highlight' | 'alert';

export interface AdminAnnouncement {
  id: string;
  title: string;
  message: string;
  tone: AnnouncementTone;
  active: boolean;
  authorEmail: string;
  createdAtMs: number;
}

export interface UserProfile {
  uid: string;
  email?: string;
  displayName: string;
  username?: string;
  language: AppLanguage;
  avatarAccent: CosmicPaletteId;
  photoUrl?: string;
  paletteId: CosmicPaletteId;
  cameraView: CameraViewId;
  autoPalette: boolean;
  lyricsEnabled: boolean;
  volume: number;
  activityStatus?: UserActivityStatus;
  currentTrackTitle?: string;
  currentTrackArtist?: string;
  lastAction?: string;
  favoritesCount?: number;
  lastActiveAtMs?: number;
  createdAtMs?: number;
}

export interface ActivityEvent {
  id: string;
  userId: string;
  userEmail: string;
  displayName: string;
  actionType: ActivityActionType;
  detail: string;
  language: AppLanguage;
  createdAtMs: number;
}

export interface CosmicPalette {
  id: CosmicPaletteId;
  label: string;
  swatch: string;
  coreColor: string;
  innerArmColor: string;
  outerArmColor: string;
  nebulaAccent: string;
  planetPrimary: string;
  planetSecondary: string;
  atmosphereColor: string;
  ringColor: string;
  backgroundHex: string;
}

export const COSMIC_PALETTES: Record<CosmicPaletteId, CosmicPalette> = {
  somoni: {
    id: 'somoni',
    label: 'Somoni',
    swatch: '#9b7cff',
    coreColor: '#ffdfb0',
    innerArmColor: '#7c6cff',
    outerArmColor: '#2c5ce0',
    nebulaAccent: '#e26ea6',
    planetPrimary: '#4d65b8',
    planetSecondary: '#b38aff',
    atmosphereColor: '#7ca7ff',
    ringColor: '#d9c8ff',
    backgroundHex: '#04060f',
  },
  oltin: {
    id: 'oltin',
    label: 'Oltin',
    swatch: '#f5b855',
    coreColor: '#fff2cc',
    innerArmColor: '#f59f3d',
    outerArmColor: '#8c3b1e',
    nebulaAccent: '#ffca7a',
    planetPrimary: '#c48342',
    planetSecondary: '#f2cb8a',
    atmosphereColor: '#ffd48a',
    ringColor: '#ffe7ba',
    backgroundHex: '#080604',
  },
  aurora: {
    id: 'aurora',
    label: 'Aurora',
    swatch: '#3be0b8',
    coreColor: '#e0fff9',
    innerArmColor: '#2ed9b2',
    outerArmColor: '#1f64b8',
    nebulaAccent: '#70e8ff',
    planetPrimary: '#247f8c',
    planetSecondary: '#73eedc',
    atmosphereColor: '#66f2df',
    ringColor: '#bffaf1',
    backgroundHex: '#03090c',
  },
  alvon: {
    id: 'alvon',
    label: 'Alvon',
    swatch: '#f26688',
    coreColor: '#ffe5dc',
    innerArmColor: '#eb577a',
    outerArmColor: '#5b216b',
    nebulaAccent: '#ff9671',
    planetPrimary: '#94355a',
    planetSecondary: '#f28599',
    atmosphereColor: '#ff8da1',
    ringColor: '#ffd1d9',
    backgroundHex: '#0a0408',
  },
};

export interface AudioAnalysisData {
  bass: number;
  lowMid: number;
  mid: number;
  treble: number;
  energy: number;
  beat: number;
  bins: Float32Array;
  isActive: boolean;
}
