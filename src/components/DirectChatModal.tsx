import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Copy,
  Loader2,
  LogIn,
  MessageCircle,
  Search,
  User,
  X,
} from 'lucide-react';
import { searchUsersByUsername } from '../firebase/client';
import type { TranslationDictionary } from '../i18n/translations';
import {
  COSMIC_PALETTES,
  type ChatBackgroundId,
  type DirectChat,
  type DirectChatMessage,
  type RoomChatMessage,
  type RoomMessageReactionEmoji,
  type UsernameDirectoryItem,
  type UserProfile,
} from '../types/universe';
import { RoomChatBox } from './RoomChatBox';

interface DirectChatModalProps {
  open: boolean;
  isSignedIn: boolean;
  currentUserId: string | null;
  userProfile: UserProfile | null;
  chats: DirectChat[];
  activeChat: DirectChat | null;
  messages: DirectChatMessage[];
  chatSending: boolean;
  chatError: string | null;
  chatBg: ChatBackgroundId;
  t: TranslationDictionary;
  onSelectChat: (chatId: string | null) => void;
  onStartChatWithUser: (peer: UsernameDirectoryItem) => Promise<void>;
  onSendMessage: (text: string) => Promise<void>;
  onRetryMessage: (msg: RoomChatMessage) => void;
  onToggleMessageReaction: (
    message: RoomChatMessage,
    emoji: RoomMessageReactionEmoji,
  ) => void;
  onChangeChatBg: (bg: ChatBackgroundId) => void;
  onOpenSignIn: () => void;
  onClose: () => void;
}

const ONLINE_THRESHOLD_MS = 5 * 60 * 1000;

function formatShortTime(ms: number): string {
  if (!ms || !Number.isFinite(ms)) return '';
  try {
    const d = new Date(ms);
    const now = new Date();
    const sameDay =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();
    if (sameDay) {
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString([], { day: '2-digit', month: '2-digit' });
  } catch {
    return '';
  }
}

export function DirectChatModal({
  open,
  isSignedIn,
  currentUserId,
  userProfile,
  chats,
  activeChat,
  messages,
  chatSending,
  chatError,
  chatBg,
  t,
  onSelectChat,
  onStartChatWithUser,
  onSendMessage,
  onRetryMessage,
  onToggleMessageReaction,
  onChangeChatBg,
  onOpenSignIn,
  onClose,
}: DirectChatModalProps) {
  const [searchText, setSearchText] = useState('');
  const [directoryUsers, setDirectoryUsers] = useState<UsernameDirectoryItem[]>([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [openingPeerUid, setOpeningPeerUid] = useState<string | null>(null);
  const [copiedHandle, setCopiedHandle] = useState(false);

  const loadDirectory = useCallback(
    async (queryStr: string) => {
      if (!isSignedIn || !currentUserId) return;
      setSearchingUsers(true);
      try {
        const list = await searchUsersByUsername(queryStr, currentUserId);
        setDirectoryUsers(list);
      } catch (err) {
        console.error('Failed to search usernames:', err);
      } finally {
        setSearchingUsers(false);
      }
    },
    [isSignedIn, currentUserId],
  );

  useEffect(() => {
    if (!open || !isSignedIn) return;
    const timer = window.setTimeout(() => {
      void loadDirectory(searchText);
    }, searchText.trim() ? 220 : 0);
    return () => window.clearTimeout(timer);
  }, [open, isSignedIn, searchText, loadDirectory]);

  // Quick lookup map from uid -> lastActiveAtMs (from directory directoryUsers)
  const presenceByUid = useMemo(() => {
    const map = new Map<string, number>();
    for (const u of directoryUsers) {
      if (u.lastActiveAtMs) map.set(u.uid, u.lastActiveAtMs);
    }
    return map;
  }, [directoryUsers]);

  // Convert DirectChatMessage[] to RoomChatMessage[] for RoomChatBox
  const adaptedMessages = useMemo<RoomChatMessage[]>(
    () =>
      messages.map((m) => ({
        id: m.id,
        roomId: m.chatId,
        userId: m.senderId,
        displayName: m.senderName,
        username: m.senderUsername || undefined,
        avatarAccent: m.avatarAccent,
        text: m.text,
        stealth: m.stealth,
        reactions: m.reactions,
        createdAtMs: m.createdAtMs,
        deliveryStatus: m.deliveryStatus,
        hasPendingWrites: m.hasPendingWrites,
      })),
    [messages],
  );

  if (!open) return null;

  const nowMs = Date.now();
  const activePeerUid =
    activeChat && currentUserId
      ? activeChat.participantIds.find((id) => id !== currentUserId) ?? null
      : null;
  const activePeerProfile = activePeerUid
    ? activeChat?.participantProfiles[activePeerUid]
    : null;
  const activePeerReadAtMs = activePeerUid
    ? activeChat?.readAtMs[activePeerUid] ?? 0
    : 0;
  const activePeerLastActive = activePeerUid
    ? presenceByUid.get(activePeerUid) ?? 0
    : 0;
  const isActivePeerOnline =
    activePeerLastActive > 0 && nowMs - activePeerLastActive < ONLINE_THRESHOLD_MS;

  const handleOpenPeer = async (peer: UsernameDirectoryItem) => {
    setOpeningPeerUid(peer.uid);
    try {
      await onStartChatWithUser(peer);
      setSearchText('');
    } finally {
      setOpeningPeerUid(null);
    }
  };

  const handleCopyMyUsername = async () => {
    if (!userProfile?.username) return;
    try {
      await navigator.clipboard.writeText(`@${userProfile.username}`);
      setCopiedHandle(true);
      window.setTimeout(() => setCopiedHandle(false), 1600);
    } catch {
      setCopiedHandle(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.chatModalTitle}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#04060f]/75 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#080c18]/98 text-white shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5">
          {activeChat && activePeerProfile ? (
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => onSelectChat(null)}
                aria-label={t.chatBackButton}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-slate-300 transition-colors hover:bg-white/12 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="relative shrink-0">
                <div
                  className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border border-white/15 text-xs font-display font-bold text-white"
                  style={{
                    backgroundColor: `${COSMIC_PALETTES[activePeerProfile.avatarAccent]?.swatch ?? '#9b7cff'}38`,
                  }}
                >
                  {activePeerProfile.photoUrl ? (
                    <img
                      src={activePeerProfile.photoUrl}
                      alt={activePeerProfile.displayName}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span>{activePeerProfile.displayName.slice(0, 1).toUpperCase()}</span>
                  )}
                </div>
                <span
                  className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#080c18] ${
                    isActivePeerOnline ? 'bg-emerald-400' : 'bg-slate-500'
                  }`}
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="truncate font-display text-sm font-semibold text-white">
                    {activePeerProfile.displayName}
                  </h2>
                  {activePeerProfile.username && (
                    <span className="truncate text-[11px] text-emerald-300/90">
                      @{activePeerProfile.username}
                    </span>
                  )}
                </div>
                <p
                  className={`truncate text-[11px] ${
                    isActivePeerOnline ? 'text-emerald-300' : 'text-slate-400'
                  }`}
                >
                  {isActivePeerOnline ? t.chatOnline : t.chatOfflineDeliveryHint}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-300">
                <MessageCircle className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate font-display text-base font-semibold text-white">
                  {t.chatModalTitle}
                </h2>
                <p className="truncate text-[11px] text-slate-400">
                  {t.chatModalSubtitle}
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1 flex-col p-4">
          {chatError && (
            <div
              role="alert"
              className="mb-3 shrink-0 rounded-xl border border-rose-400/35 bg-rose-950/60 px-3 py-2 text-xs text-rose-100"
            >
              {chatError}
            </div>
          )}

          {!isSignedIn ? (
            <div className="my-auto rounded-xl border border-white/10 bg-[#0d1326] p-5 text-center space-y-3">
              <p className="text-xs leading-relaxed text-slate-300">
                {t.chatSignInRequired}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSignIn();
                }}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-white px-4 text-xs font-semibold text-slate-950 hover:bg-slate-200 cursor-pointer"
              >
                <LogIn className="h-4 w-4" />
                <span>{t.profileSignInGoogle}</span>
              </button>
            </div>
          ) : activeChat ? (
            <RoomChatBox
              messages={adaptedMessages}
              currentUserId={currentUserId}
              sending={chatSending}
              chatBg={chatBg}
              t={t}
              otherReadAtMs={activePeerReadAtMs}
              onChangeChatBg={onChangeChatBg}
              onSendMessage={onSendMessage}
              onRetryMessage={onRetryMessage}
              onToggleMessageReaction={onToggleMessageReaction}
              tall
            />
          ) : (
            <div className="flex min-h-0 flex-1 flex-col gap-3">
              {/* My Unique Handle Bar */}
              {userProfile?.username && (
                <div className="flex shrink-0 items-center justify-between gap-2 rounded-xl border border-emerald-400/20 bg-emerald-500/8 px-3 py-2 text-xs">
                  <div className="min-w-0 truncate">
                    <span className="text-slate-400">{t.chatYourUsernameLabel}: </span>
                    <span className="font-mono-tabular font-semibold text-emerald-200">
                      @{userProfile.username}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyMyUsername()}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/12 bg-white/6 px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/12 hover:text-white cursor-pointer"
                  >
                    {copiedHandle ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-300" />
                        <span>{t.roomCopied}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>@{userProfile.username}</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Username Search Bar */}
              <div className="relative shrink-0">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder={t.chatSearchPlaceholder}
                  className="h-10 w-full rounded-xl border border-white/15 bg-[#0d1326] pl-9 pr-9 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400/50 focus:outline-none"
                />
                {searchText && (
                  <button
                    type="button"
                    onClick={() => setSearchText('')}
                    aria-label={t.searchClearAria}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Scrollable Inbox + Directory */}
              <div className="cosmic-scroll flex-1 space-y-4 overflow-y-auto pr-1">
                {/* Search Results (when searching) */}
                {searchText.trim().length > 0 ? (
                  <section className="space-y-2">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      {t.chatSearchResultsLabel}
                    </p>
                    {searchingUsers ? (
                      <div className="flex items-center justify-center py-6 text-slate-400">
                        <Loader2 className="h-4 w-4 animate-spin" />
                      </div>
                    ) : directoryUsers.length === 0 ? (
                      <p className="rounded-xl border border-white/8 bg-[#0d1326]/70 py-6 text-center text-xs text-slate-400">
                        {t.chatNoUsersFound}
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {directoryUsers.map((peer) => {
                          const swatch = COSMIC_PALETTES[peer.avatarAccent]?.swatch ?? '#9b7cff';
                          const isOnline = Boolean(
                            peer.lastActiveAtMs && nowMs - peer.lastActiveAtMs < ONLINE_THRESHOLD_MS,
                          );
                          return (
                            <button
                              key={peer.uid}
                              type="button"
                              disabled={openingPeerUid === peer.uid}
                              onClick={() => void handleOpenPeer(peer)}
                              className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0d1326]/90 px-3 py-2.5 text-left transition-colors hover:border-emerald-400/35 hover:bg-[#111933] cursor-pointer"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                <div className="relative shrink-0">
                                  <div
                                    className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border border-white/15 text-xs font-display font-bold text-white"
                                    style={{ backgroundColor: `${swatch}38` }}
                                  >
                                    {peer.photoUrl ? (
                                      <img
                                        src={peer.photoUrl}
                                        alt={peer.displayName}
                                        referrerPolicy="no-referrer"
                                        className="h-full w-full object-cover"
                                      />
                                    ) : (
                                      <span>{peer.displayName.slice(0, 1).toUpperCase()}</span>
                                    )}
                                  </div>
                                  <span
                                    className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0d1326] ${
                                      isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                                    }`}
                                  />
                                </div>
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-semibold text-white">
                                    {peer.displayName}
                                  </p>
                                  <p className="truncate text-[11px] text-emerald-300/90">
                                    @{peer.username}
                                    <span className="text-slate-500"> · </span>
                                    <span className={isOnline ? 'text-emerald-300' : 'text-slate-400'}>
                                      {isOnline ? t.chatOnline : t.chatOffline}
                                    </span>
                                  </p>
                                </div>
                              </div>
                              <span className="inline-flex h-7 shrink-0 items-center rounded-lg bg-white px-2.5 text-[11px] font-semibold text-slate-950">
                                {openingPeerUid === peer.uid ? (
                                  <Loader2 className="h-3 w-3 animate-spin" />
                                ) : (
                                  t.chatWriteButton
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </section>
                ) : (
                  <>
                    {/* Existing Conversations */}
                    <section className="space-y-2">
                      <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                        {t.chatConversationsLabel}
                      </p>
                      {chats.length === 0 ? (
                        <p className="rounded-xl border border-white/8 bg-[#0d1326]/65 px-3 py-5 text-center text-xs text-slate-400">
                          {t.chatNoConversations}
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {chats.map((chat) => {
                            const peerUid =
                              chat.participantIds.find((id) => id !== currentUserId) ?? '';
                            const peer = chat.participantProfiles[peerUid];
                            const peerName = peer?.displayName || 'Foydalanuvchi';
                            const peerUsername = peer?.username || '';
                            const swatch =
                              COSMIC_PALETTES[peer?.avatarAccent ?? 'somoni']?.swatch ?? '#9b7cff';
                            const myReadMs = currentUserId ? chat.readAtMs[currentUserId] ?? 0 : 0;
                            const peerReadMs = peerUid ? chat.readAtMs[peerUid] ?? 0 : 0;
                            const isFromMe = Boolean(
                              currentUserId && chat.lastMessageSenderId === currentUserId,
                            );
                            const isUnread =
                              Boolean(chat.lastMessageText) &&
                              !isFromMe &&
                              chat.lastMessageAtMs > myReadMs;
                            const isLastSeenByPeer =
                              isFromMe &&
                              chat.lastMessageAtMs > 0 &&
                              peerReadMs >= chat.lastMessageAtMs - 1500;
                            const peerActiveMs = presenceByUid.get(peerUid) ?? 0;
                            const isOnline =
                              peerActiveMs > 0 && nowMs - peerActiveMs < ONLINE_THRESHOLD_MS;

                            return (
                              <button
                                key={chat.id}
                                type="button"
                                onClick={() => onSelectChat(chat.id)}
                                className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                                  isUnread
                                    ? 'border-emerald-400/35 bg-emerald-500/10 hover:bg-emerald-500/16'
                                    : 'border-white/10 bg-[#0d1326]/90 hover:border-white/25 hover:bg-[#111933]'
                                }`}
                              >
                                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                  <div className="relative shrink-0">
                                    <div
                                      className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-white/15 text-xs font-display font-bold text-white"
                                      style={{ backgroundColor: `${swatch}38` }}
                                    >
                                      {peer?.photoUrl ? (
                                        <img
                                          src={peer.photoUrl}
                                          alt={peerName}
                                          referrerPolicy="no-referrer"
                                          className="h-full w-full object-cover"
                                        />
                                      ) : (
                                        <span>{peerName.slice(0, 1).toUpperCase()}</span>
                                      )}
                                    </div>
                                    <span
                                      className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#0d1326] ${
                                        isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                                      }`}
                                    />
                                  </div>

                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex min-w-0 items-center gap-1.5">
                                        <p className="truncate text-xs font-semibold text-white">
                                          {peerName}
                                        </p>
                                        {peerUsername && (
                                          <span className="truncate text-[10px] text-slate-400">
                                            @{peerUsername}
                                          </span>
                                        )}
                                      </div>
                                      <span className="font-mono-tabular text-[10px] text-slate-400 shrink-0">
                                        {formatShortTime(chat.lastMessageAtMs || chat.updatedAtMs)}
                                      </span>
                                    </div>

                                    <div className="mt-0.5 flex items-center justify-between gap-2">
                                      <p
                                        className={`truncate text-[11px] ${
                                          isUnread ? 'font-medium text-white' : 'text-slate-400'
                                        }`}
                                      >
                                        {chat.lastMessageText || t.roomChatEmpty}
                                      </p>
                                      <div className="flex shrink-0 items-center gap-1">
                                        {isFromMe && chat.lastMessageText && (
                                          isLastSeenByPeer ? (
                                            <CheckCheck className="h-3.5 w-3.5 text-cyan-300" />
                                          ) : (
                                            <Check className="h-3 w-3 text-slate-400" />
                                          )
                                        )}
                                        {isUnread && (
                                          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </section>

                    {/* Registered Users Directory (quick start chatting even if offline) */}
                    {directoryUsers.length > 0 && (
                      <section className="space-y-2">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                          {t.chatSuggestedUsersLabel}
                        </p>
                        <div className="space-y-1.5">
                          {directoryUsers.slice(0, 12).map((peer) => {
                            const swatch = COSMIC_PALETTES[peer.avatarAccent]?.swatch ?? '#9b7cff';
                            const isOnline = Boolean(
                              peer.lastActiveAtMs && nowMs - peer.lastActiveAtMs < ONLINE_THRESHOLD_MS,
                            );
                            return (
                              <button
                                key={peer.uid}
                                type="button"
                                disabled={openingPeerUid === peer.uid}
                                onClick={() => void handleOpenPeer(peer)}
                                className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/8 bg-[#0d1326]/70 px-3 py-2 text-left transition-colors hover:border-white/20 hover:bg-[#111933] cursor-pointer"
                              >
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <div className="relative shrink-0">
                                    <div
                                      className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg border border-white/15 text-xs font-display font-bold text-white"
                                      style={{ backgroundColor: `${swatch}33` }}
                                    >
                                      {peer.photoUrl ? (
                                        <img
                                          src={peer.photoUrl}
                                          alt={peer.displayName}
                                          referrerPolicy="no-referrer"
                                          className="h-full w-full object-cover"
                                        />
                                      ) : (
                                        <User className="h-3.5 w-3.5 text-slate-200" />
                                      )}
                                    </div>
                                    <span
                                      className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border border-[#0d1326] ${
                                        isOnline ? 'bg-emerald-400' : 'bg-slate-500'
                                      }`}
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-medium text-white">
                                      {peer.displayName}
                                    </p>
                                    <p className="truncate text-[11px] text-slate-400">
                                      @{peer.username}
                                      <span className="text-slate-600"> · </span>
                                      <span className={isOnline ? 'text-emerald-300' : 'text-slate-500'}>
                                        {isOnline ? t.chatOnline : t.chatOffline}
                                      </span>
                                    </p>
                                  </div>
                                </div>
                                <span className="text-[11px] font-medium text-emerald-300 shrink-0">
                                  {openingPeerUid === peer.uid ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    t.chatWriteButton
                                  )}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
