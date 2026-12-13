import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Loader2, MessageCircle, Palette, Send, SmilePlus } from 'lucide-react';
import type { TranslationDictionary } from '../i18n/translations';
import {
  COSMIC_PALETTES,
  type ChatBackgroundId,
  type RoomChatMessage,
  type RoomMessageReactionEmoji,
} from '../types/universe';

interface RoomChatBoxProps {
  messages: RoomChatMessage[];
  currentUserId: string | null;
  sending: boolean;
  chatBg: ChatBackgroundId;
  t: TranslationDictionary;
  onChangeChatBg: (bg: ChatBackgroundId) => void;
  onSendMessage: (text: string) => Promise<void> | void;
  onToggleMessageReaction: (
    message: RoomChatMessage,
    emoji: RoomMessageReactionEmoji,
  ) => void;
  compact?: boolean;
}

const MSG_REACTION_EMOJIS: RoomMessageReactionEmoji[] = ['❤️', '🔥', '😂', '👍', '✨'];

interface ChatBgConfig {
  id: ChatBackgroundId;
  swatch: string;
  areaClass: string;
}

const CHAT_BACKGROUNDS: ChatBgConfig[] = [
  {
    id: 'nebula',
    swatch: 'linear-gradient(135deg, #2d1b69 0%, #0b1024 60%, #0d3a3a 100%)',
    areaClass:
      'bg-[radial-gradient(circle_at_15%_15%,rgba(124,108,255,0.28),transparent_52%),radial-gradient(circle_at_85%_85%,rgba(46,217,178,0.2),transparent_50%),linear-gradient(180deg,#090d1f_0%,#060914_100%)]',
  },
  {
    id: 'starfield',
    swatch: 'linear-gradient(135deg, #05070e 0%, #1c243b 100%)',
    areaClass:
      'bg-[#04060d] bg-[radial-gradient(rgba(255,255,255,0.28)_1px,transparent_1px),radial-gradient(rgba(147,197,253,0.22)_1px,transparent_1px)] bg-[length:26px_26px,42px_42px] bg-[position:0_0,13px_17px]',
  },
  {
    id: 'aurora',
    swatch: 'linear-gradient(135deg, #0b4f4a 0%, #0b1930 60%, #165e7a 100%)',
    areaClass:
      'bg-[radial-gradient(ellipse_at_top_left,rgba(59,224,184,0.3),transparent_58%),radial-gradient(ellipse_at_bottom_right,rgba(56,189,248,0.22),transparent_56%),linear-gradient(180deg,#05141a_0%,#050b16_100%)]',
  },
  {
    id: 'sunset',
    swatch: 'linear-gradient(135deg, #7c2448 0%, #1a0b1d 55%, #b45309 100%)',
    areaClass:
      'bg-[radial-gradient(circle_at_18%_18%,rgba(244,114,182,0.26),transparent_54%),radial-gradient(circle_at_85%_85%,rgba(245,158,11,0.24),transparent_54%),linear-gradient(180deg,#160916_0%,#0c0711_100%)]',
  },
  {
    id: 'glass',
    swatch: 'linear-gradient(135deg, rgba(255,255,255,0.22) 0%, rgba(15,23,42,0.5) 100%)',
    areaClass: 'bg-[#060914]/35 backdrop-blur-md',
  },
];

function formatMessageTime(ms: number): string {
  if (!ms || !Number.isFinite(ms)) return '';
  try {
    return new Date(ms).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function RoomChatBox({
  messages,
  currentUserId,
  sending,
  chatBg,
  t,
  onChangeChatBg,
  onSendMessage,
  onToggleMessageReaction,
  compact = false,
}: RoomChatBoxProps) {
  const [draft, setDraft] = useState('');
  const [bgPickerOpen, setBgPickerOpen] = useState(false);
  const [pickerMsgId, setPickerMsgId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const activeBg =
    CHAT_BACKGROUNDS.find((item) => item.id === chatBg) ?? CHAT_BACKGROUNDS[0];

  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    setDraft('');
    setPickerMsgId(null);
    await onSendMessage(trimmed);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Compact Background Theme Strip */}
      <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setBgPickerOpen((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
            bgPickerOpen
              ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
              : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
          }`}
        >
          <Palette className="h-3 w-3" />
          <span>{t.roomChatBgLabel}:</span>
          <span className="text-white">{t.roomChatBgs[activeBg.id]}</span>
        </button>

        {bgPickerOpen && (
          <div className="flex items-center gap-1.5">
            {CHAT_BACKGROUNDS.map((bg) => {
              const selected = bg.id === activeBg.id;
              return (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => {
                    onChangeChatBg(bg.id);
                    setBgPickerOpen(false);
                  }}
                  title={t.roomChatBgs[bg.id]}
                  aria-label={t.roomChatBgs[bg.id]}
                  className={`h-5 w-5 rounded-full border transition-transform hover:scale-110 cursor-pointer ${
                    selected
                      ? 'border-white ring-2 ring-emerald-400/70 scale-105'
                      : 'border-white/25'
                  }`}
                  style={{ background: bg.swatch }}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Scrollable Messages Viewport with Customizable Cosmic Background */}
      <div
        ref={listRef}
        onClick={() => {
          if (pickerMsgId) setPickerMsgId(null);
        }}
        className={`cosmic-scroll flex-1 overflow-y-auto rounded-xl border border-white/10 p-2.5 space-y-2.5 transition-colors duration-300 ${
          compact ? 'min-h-[168px] max-h-[38vh]' : 'h-52'
        } ${activeBg.areaClass}`}
      >
        {messages.length === 0 ? (
          <div className="flex h-full min-h-[140px] flex-col items-center justify-center gap-2 px-4 text-center text-slate-300/80">
            <MessageCircle className="h-5 w-5 opacity-65" />
            <p className="text-xs leading-relaxed">{t.roomChatEmpty}</p>
          </div>
        ) : (
          messages.map((msg) => {
            const isOwn = Boolean(currentUserId && msg.userId === currentUserId);
            const accentColor =
              COSMIC_PALETTES[msg.avatarAccent]?.swatch ?? '#9b7cff';
            const timeLabel = formatMessageTime(msg.createdAtMs);
            const reactionEntries = Object.entries(msg.reactions ?? {}).filter(
              ([, uids]) => Array.isArray(uids) && uids.length > 0,
            ) as Array<[RoomMessageReactionEmoji, string[]]>;
            const pickerVisible = pickerMsgId === msg.id;

            return (
              <div
                key={msg.id}
                className={`group flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
              >
                <div className="mb-0.5 flex items-center gap-1.5 px-1 text-[10px] text-slate-300/80">
                  {!isOwn && (
                    <span
                      className="h-1.5 w-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: accentColor }}
                    />
                  )}
                  <span className="max-w-[140px] truncate font-medium text-slate-200">
                    {isOwn ? t.roomChatYou : msg.displayName}
                  </span>
                  {timeLabel && (
                    <span className="font-mono-tabular text-[10px] text-slate-400">
                      {timeLabel}
                    </span>
                  )}
                </div>

                <div
                  className={`flex items-center gap-1.5 max-w-[92%] ${
                    isOwn ? 'flex-row-reverse' : 'flex-row'
                  }`}
                >
                  <div
                    className={`break-words rounded-2xl px-3 py-1.5 text-xs leading-relaxed shadow-sm ${
                      isOwn
                        ? 'rounded-tr-sm border border-emerald-400/35 bg-emerald-500/25 text-emerald-50 backdrop-blur-sm'
                        : 'rounded-tl-sm border border-white/14 bg-[#0d1428]/88 text-slate-100 backdrop-blur-sm'
                    }`}
                  >
                    {msg.text}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPickerMsgId((curr) => (curr === msg.id ? null : msg.id));
                    }}
                    aria-label={t.roomChatReactAria}
                    title={t.roomChatReactAria}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#080d1a]/80 text-slate-400 transition-opacity hover:border-white/25 hover:text-white cursor-pointer ${
                      pickerVisible
                        ? 'opacity-100 text-emerald-300 border-emerald-400/40'
                        : 'opacity-70 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100'
                    }`}
                  >
                    <SmilePlus className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Quick Reaction Bar */}
                {pickerVisible && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mt-1 inline-flex items-center gap-0.5 rounded-xl border border-white/15 bg-[#0a1022]/96 px-1.5 py-1 shadow-xl"
                  >
                    {MSG_REACTION_EMOJIS.map((emoji) => {
                      const reacted = Boolean(
                        currentUserId && msg.reactions?.[emoji]?.includes(currentUserId),
                      );
                      return (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => {
                            onToggleMessageReaction(msg, emoji);
                            setPickerMsgId(null);
                          }}
                          className={`flex h-6 w-6 items-center justify-center rounded-lg text-sm transition-transform hover:scale-120 active:scale-95 cursor-pointer ${
                            reacted ? 'bg-emerald-500/30 ring-1 ring-emerald-400/50' : 'hover:bg-white/10'
                          }`}
                        >
                          {emoji}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Existing Reaction Chips */}
                {reactionEntries.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1 px-0.5">
                    {reactionEntries.map(([emoji, uids]) => {
                      const reacted = Boolean(
                        currentUserId && uids.includes(currentUserId),
                      );
                      return (
                        <button
                          key={emoji}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleMessageReaction(msg, emoji);
                          }}
                          className={`inline-flex items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[11px] leading-none transition-colors cursor-pointer ${
                            reacted
                              ? 'border-emerald-400/45 bg-emerald-500/25 text-emerald-100'
                              : 'border-white/14 bg-[#080d1c]/85 text-slate-200 hover:border-white/30'
                          }`}
                        >
                          <span>{emoji}</span>
                          <span className="font-mono-tabular text-[10px] opacity-90">
                            {uids.length}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Always-Visible Message Composer */}
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="mt-2.5 flex shrink-0 items-center gap-2 border-t border-white/10 pt-2.5"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t.roomChatPlaceholder}
          maxLength={280}
          className="h-9 min-w-0 flex-1 rounded-xl border border-white/15 bg-[#070a14] px-3 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400/50 focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          aria-label={t.roomChatSend}
          title={t.roomChatSend}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-slate-950 transition-colors hover:bg-slate-200 disabled:opacity-40 cursor-pointer"
        >
          {sending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
        </button>
      </form>
    </div>
  );
}
