import { useEffect, useState, type FormEvent } from 'react';
import { Check, Globe, Heart, Loader2, LogIn, LogOut, Shield, User, X } from 'lucide-react';
import { LANGUAGE_OPTIONS, type TranslationDictionary } from '../i18n/translations';
import {
  COSMIC_PALETTES,
  type AppLanguage,
  type CosmicPaletteId,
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
  userEmail: string | null;
  userPhotoUrl: string | null;
  defaultDisplayName: string;
  profile: UserProfile | null;
  language: AppLanguage;
  favoritesCount: number;
  t: TranslationDictionary;
  onChangeLanguage: (lang: AppLanguage) => void;
  onSignInGoogle: () => void;
  onSaveProfile: (data: {
    displayName: string;
    language: AppLanguage;
    avatarAccent: CosmicPaletteId;
  }) => Promise<boolean>;
  onOpenAdmin: () => void;
  onSignOut: () => void;
  onClose: () => void;
}

const PALETTE_LIST = Object.values(COSMIC_PALETTES);

export function ProfileModal({
  open,
  isOnboarding,
  isSignedIn,
  isAdmin,
  isSigningIn,
  isSaving,
  authError,
  userEmail,
  userPhotoUrl,
  defaultDisplayName,
  profile,
  language,
  favoritesCount,
  t,
  onChangeLanguage,
  onSignInGoogle,
  onSaveProfile,
  onOpenAdmin,
  onSignOut,
  onClose,
}: ProfileModalProps) {
  const [displayName, setDisplayName] = useState(
    profile?.displayName || defaultDisplayName || '',
  );
  const [avatarAccent, setAvatarAccent] = useState<CosmicPaletteId>(
    profile?.avatarAccent || 'somoni',
  );
  const [photoFailed, setPhotoFailed] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!open) return;
    setDisplayName(profile?.displayName || defaultDisplayName || '');
    setAvatarAccent(profile?.avatarAccent || 'somoni');
    setPhotoFailed(false);
    setSavedNotice(false);
  }, [open, profile?.displayName, profile?.avatarAccent, defaultDisplayName]);

  if (!open) return null;

  const accentSwatch = COSMIC_PALETTES[avatarAccent]?.swatch ?? '#9b7cff';
  const effectivePhoto = isSignedIn ? profile?.photoUrl || userPhotoUrl || undefined : undefined;
  const initials = (displayName.trim() || 'K').slice(0, 1).toUpperCase();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = displayName.trim().slice(0, 60);
    if (!trimmed) return;
    const ok = await onSaveProfile({
      displayName: trimmed,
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
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#04060f]/70 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isOnboarding) {
          onClose();
        }
      }}
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/14 bg-[#080c18]/97 p-5 text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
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
                    ? userEmail || t.profileCloudSynced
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

        {/* Language Selector — always visible and instant */}
        <div className="mt-5">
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

        {/* Google-Only Profile: Form only when signed in with Google */}
        {isSignedIn ? (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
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
              <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/4 px-3.5 py-2.5 text-xs text-slate-300">
                <span className="flex items-center gap-2">
                  <Heart className="h-3.5 w-3.5 text-rose-400 fill-current" />
                  <span>{t.profileFavoritesCount}</span>
                </span>
                <span className="font-mono-tabular font-semibold text-white">
                  {favoritesCount}
                </span>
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
                disabled={isSaving || !displayName.trim()}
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
      </div>
    </div>
  );
}
