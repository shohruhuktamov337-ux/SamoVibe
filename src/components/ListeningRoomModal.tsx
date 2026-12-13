import { useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Loader2,
  LogOut,
  MessageCircle,
  Radio,
  Users,
  X,
} from 'lucide-react';
import type { TranslationDictionary } from '../i18n/translations';
import type {
  ChatBackgroundId,
  ListeningRoom,
  RoomChatMessage,
  RoomMessageReactionEmoji,
  RoomReactionEmoji,
} from '../types/universe';
import { RoomChatBox } from './RoomChatBox';

interface ListeningRoomModalProps {
  open: boolean;
  isSignedIn: boolean;
  currentUserId: string | null;
  activeRoom: ListeningRoom | null;
  isHost: boolean;
  busy: boolean;
  error: string | null;
  messages: RoomChatMessage[];
  chatSending: boolean;
  chatBg: ChatBackgroundId;
  t: TranslationDictionary;
  onCreateRoom: () => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onSendReaction: (emoji: RoomReactionEmoji) => void;
  onSendMessage: (text: string) => Promise<void> | void;
  onToggleMessageReaction: (
    message: RoomChatMessage,
    emoji: RoomMessageReactionEmoji,
  ) => void;
  onChangeChatBg: (bg: ChatBackgroundId) => void;
  onOpenSignIn: () => void;
  onClose: () => void;
}

const REACTION_EMOJIS: RoomReactionEmoji[] = ['✨', '🔥', '💜', '🪐', '🎵'];

export function ListeningRoomModal({
  open,
  isSignedIn,
  currentUserId,
  activeRoom,
  isHost,
  busy,
  error,
  messages,
  chatSending,
  chatBg,
  t,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSendReaction,
  onSendMessage,
  onToggleMessageReaction,
  onChangeChatBg,
  onOpenSignIn,
  onClose,
}: ListeningRoomModalProps) {
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleJoinSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = joinCode.trim().toUpperCase();
    if (!trimmed) return;
    onJoinRoom(trimmed);
  };

  const handleCopyInvite = async () => {
    if (!activeRoom) return;
    const url = new URL(window.location.href);
    url.searchParams.set('room', activeRoom.id);
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.roomModalTitle}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#04060f]/70 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#080c18]/98 text-white shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-200">
              <Users className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-semibold text-white">
                {t.roomModalTitle}
              </h2>
              <p className="truncate text-xs text-slate-400">{t.roomModalSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="cosmic-scroll overflow-y-auto p-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-400/35 bg-rose-950/60 px-3.5 py-2.5 text-xs text-rose-100"
            >
              {error}
            </div>
          )}

          {!isSignedIn ? (
            <div className="rounded-xl border border-white/10 bg-[#0d1326] p-4 text-center space-y-3">
              <p className="text-xs text-slate-300">{t.roomSignInRequired}</p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSignIn();
                }}
                className="inline-flex h-9 items-center justify-center rounded-xl bg-white px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-slate-200 cursor-pointer"
              >
                {t.profileSignInGoogle}
              </button>
            </div>
          ) : activeRoom ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-400/30 bg-[#0d1626] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[11px] text-slate-400">{t.roomActiveLabel}</p>
                    <p className="mt-0.5 font-mono-tabular text-lg font-bold tracking-wider text-white">
                      {activeRoom.id}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                    <Radio className="h-3.5 w-3.5" />
                    <span>{isHost ? t.roomHostBadge : t.roomListenerBadge}</span>
                  </span>
                </div>

                {activeRoom.trackTitle && (
                  <div className="border-t border-white/10 pt-2.5 text-xs">
                    <p className="truncate font-medium text-white">{activeRoom.trackTitle}</p>
                    <p className="truncate text-slate-400">{activeRoom.trackArtist}</p>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleCopyInvite()}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-3 text-xs font-semibold text-slate-950 transition-colors hover:bg-slate-200 cursor-pointer whitespace-nowrap"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>{t.roomCopied}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>{t.roomCopyInvite}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onLeaveRoom}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3 text-xs font-medium text-rose-200 transition-colors hover:bg-rose-500/25 cursor-pointer whitespace-nowrap"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>{t.roomLeave}</span>
                  </button>
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-400">{t.roomReactionsLabel}</p>
                <div className="mt-2 grid grid-cols-5 gap-2">
                  {REACTION_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => onSendReaction(emoji)}
                      className="flex h-10 items-center justify-center rounded-xl border border-white/12 bg-[#0d1326] text-lg transition-transform hover:scale-105 hover:border-white/30 hover:bg-white/10 active:scale-95 cursor-pointer"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Room Chat */}
              <div className="rounded-xl border border-white/12 bg-[#0b1020] p-3.5">
                <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-300" />
                    <span>{t.roomChatTitle}</span>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-slate-400">
                    {messages.length}
                  </span>
                </div>
                <RoomChatBox
                  messages={messages}
                  currentUserId={currentUserId}
                  sending={chatSending}
                  chatBg={chatBg}
                  t={t}
                  onChangeChatBg={onChangeChatBg}
                  onSendMessage={onSendMessage}
                  onToggleMessageReaction={onToggleMessageReaction}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Create Room */}
              <div className="rounded-xl border border-white/10 bg-[#0d1326] p-4">
                <h3 className="text-sm font-semibold text-white">{t.roomCreateTitle}</h3>
                <p className="mt-1 text-xs text-slate-400">{t.roomCreateDesc}</p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={onCreateRoom}
                  className="mt-3 inline-flex h-9 w-full items-center justify-center gap-2 rounded-xl bg-white px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-slate-200 disabled:opacity-50 cursor-pointer"
                >
                  {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{t.roomCreateButton}</span>
                </button>
              </div>

              {/* Join Room */}
              <form
                onSubmit={handleJoinSubmit}
                className="rounded-xl border border-white/10 bg-[#0d1326] p-4 space-y-2.5"
              >
                <h3 className="text-sm font-semibold text-white">{t.roomJoinTitle}</h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder={t.roomCodePlaceholder}
                    maxLength={24}
                    className="h-9 min-w-0 flex-1 rounded-xl border border-white/15 bg-[#070a14] px-3 font-mono-tabular text-xs uppercase text-white placeholder:text-slate-500 focus:border-white/40 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busy || !joinCode.trim()}
                    className="inline-flex h-9 items-center justify-center rounded-xl border border-white/15 bg-white/12 px-4 text-xs font-semibold text-white transition-colors hover:bg-white/20 disabled:opacity-45 cursor-pointer whitespace-nowrap"
                  >
                    {t.roomJoinButton}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
