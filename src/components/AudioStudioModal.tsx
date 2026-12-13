import {
  CloudRain,
  Disc3,
  Headphones,
  Moon,
  RotateCcw,
  Sliders,
  Sparkles,
  Volume2,
  Waves,
  X,
} from 'lucide-react';
import { EQ_FREQUENCIES, EQ_PRESETS } from '../audio/audioEngine';
import type { TranslationDictionary } from '../i18n/translations';
import type {
  AmbientSoundId,
  AudioFxSettings,
  EqPresetId,
  VisualFxSettings,
} from '../types/universe';

interface AudioStudioModalProps {
  open: boolean;
  audioFx: AudioFxSettings;
  visualFx: VisualFxSettings;
  sleepSecondsLeft: number | null;
  t: TranslationDictionary;
  onChangeAudioFx: (next: AudioFxSettings) => void;
  onChangeVisualFx: (next: VisualFxSettings) => void;
  onSetSleepTimerMinutes: (minutes: number | null) => void;
  onResetAll: () => void;
  onClose: () => void;
}

const EQ_LABELS = ['60Hz', '250Hz', '1kHz', '4kHz', '12kHz'] as const;
const EQ_PRESET_IDS: EqPresetId[] = ['flat', 'bass', 'vocal', 'cosmic', 'night'];
const AMBIENT_IDS: AmbientSoundId[] = ['off', 'rain', 'space', 'lofi'];
const SLEEP_OPTIONS: Array<number | null> = [null, 5, 15, 30, 60];

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function AudioStudioModal({
  open,
  audioFx,
  visualFx,
  sleepSecondsLeft,
  t,
  onChangeAudioFx,
  onChangeVisualFx,
  onSetSleepTimerMinutes,
  onResetAll,
  onClose,
}: AudioStudioModalProps) {
  if (!open) return null;

  const handleToggleFx = (key: 'spatial8D' | 'slowedReverb' | 'bassBoost') => {
    onChangeAudioFx({
      ...audioFx,
      [key]: !audioFx[key],
    });
  };

  const handleSelectEqPreset = (preset: EqPresetId) => {
    onChangeAudioFx({
      ...audioFx,
      eqPreset: preset,
      eqGains: [...EQ_PRESETS[preset]] as [number, number, number, number, number],
    });
  };

  const handleEqBandChange = (index: number, dbValue: number) => {
    const nextGains = [...audioFx.eqGains] as [number, number, number, number, number];
    nextGains[index] = dbValue;
    onChangeAudioFx({
      ...audioFx,
      eqPreset: 'flat',
      eqGains: nextGains,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.studioTitle}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#04060f]/70 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[86vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#080c18]/98 text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-indigo-400/30 bg-indigo-500/15 text-indigo-200">
              <Sliders className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-display text-base font-semibold text-white">
                {t.studioTitle}
              </h2>
              <p className="truncate text-xs text-slate-400">{t.studioSubtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onResetAll}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-white/6 px-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-white/25 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t.studioReset}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.close}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="cosmic-scroll flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* 1. Cosmic Audio Effects */}
          <section>
            <h3 className="text-xs font-semibold text-slate-300">{t.studioEffectsHeading}</h3>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                aria-pressed={audioFx.spatial8D}
                onClick={() => handleToggleFx('spatial8D')}
                className={`flex flex-col items-start rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                  audioFx.spatial8D
                    ? 'border-indigo-400/60 bg-indigo-500/18 text-white'
                    : 'border-white/10 bg-[#0d1326] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <Headphones className="h-4 w-4 text-indigo-300" />
                  <span className="text-[11px] font-medium text-slate-400">
                    {audioFx.spatial8D ? t.studioOn : t.studioOff}
                  </span>
                </div>
                <span className="mt-2 text-xs font-semibold">{t.studio8DTitle}</span>
                <span className="mt-0.5 text-[11px] text-slate-400">{t.studio8DDesc}</span>
              </button>

              <button
                type="button"
                aria-pressed={audioFx.slowedReverb}
                onClick={() => handleToggleFx('slowedReverb')}
                className={`flex flex-col items-start rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                  audioFx.slowedReverb
                    ? 'border-purple-400/60 bg-purple-500/18 text-white'
                    : 'border-white/10 bg-[#0d1326] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <Disc3 className="h-4 w-4 text-purple-300" />
                  <span className="text-[11px] font-medium text-slate-400">
                    {audioFx.slowedReverb ? t.studioOn : t.studioOff}
                  </span>
                </div>
                <span className="mt-2 text-xs font-semibold">{t.studioSlowedTitle}</span>
                <span className="mt-0.5 text-[11px] text-slate-400">{t.studioSlowedDesc}</span>
              </button>

              <button
                type="button"
                aria-pressed={audioFx.bassBoost}
                onClick={() => handleToggleFx('bassBoost')}
                className={`flex flex-col items-start rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                  audioFx.bassBoost
                    ? 'border-amber-400/60 bg-amber-500/18 text-white'
                    : 'border-white/10 bg-[#0d1326] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <Waves className="h-4 w-4 text-amber-300" />
                  <span className="text-[11px] font-medium text-slate-400">
                    {audioFx.bassBoost ? t.studioOn : t.studioOff}
                  </span>
                </div>
                <span className="mt-2 text-xs font-semibold">{t.studioBassTitle}</span>
                <span className="mt-0.5 text-[11px] text-slate-400">{t.studioBassDesc}</span>
              </button>
            </div>
          </section>

          {/* 2. 5-Band Equalizer */}
          <section className="border-t border-white/10 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-300">{t.studioEqHeading}</h3>
              <div className="flex flex-wrap items-center gap-1">
                {EQ_PRESET_IDS.map((presetId) => {
                  const presetMatches = EQ_PRESETS[presetId].every(
                    (val, idx) => Math.abs((audioFx.eqGains[idx] ?? 0) - val) < 0.2,
                  );
                  return (
                    <button
                      key={presetId}
                      type="button"
                      onClick={() => handleSelectEqPreset(presetId)}
                      className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        presetMatches
                          ? 'bg-white text-slate-950'
                          : 'bg-white/6 text-slate-300 hover:bg-white/12 hover:text-white'
                      }`}
                    >
                      {t.eqPresets[presetId]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-5 gap-2.5 rounded-xl border border-white/10 bg-[#0d1326]/90 px-3 py-3.5">
              {EQ_FREQUENCIES.map((freq, idx) => {
                const gain = audioFx.eqGains[idx] ?? 0;
                return (
                  <div key={freq} className="flex flex-col items-center gap-2">
                    <span className="font-mono-tabular text-[11px] text-slate-300">
                      {gain > 0 ? `+${gain}` : gain}dB
                    </span>
                    <input
                      type="range"
                      min={-12}
                      max={12}
                      step={1}
                      value={gain}
                      aria-label={`${EQ_LABELS[idx]} ${t.studioEqHeading}`}
                      onChange={(e) => handleEqBandChange(idx, Number(e.target.value))}
                      className="cosmic-range w-full"
                    />
                    <span className="font-mono-tabular text-[11px] text-slate-400">
                      {EQ_LABELS[idx]}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3. Ambient Focus & Meditation Sounds */}
          <section className="border-t border-white/10 pt-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CloudRain className="h-4 w-4 text-cyan-300" />
                <h3 className="text-xs font-semibold text-slate-300">{t.studioAmbientHeading}</h3>
              </div>
              <span className="text-[11px] text-slate-400">{t.studioAmbientHint}</span>
            </div>

            <div className="mt-2.5 grid grid-cols-4 gap-1.5">
              {AMBIENT_IDS.map((mode) => {
                const active = audioFx.ambientSound === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onChangeAudioFx({ ...audioFx, ambientSound: mode })}
                    className={`h-9 rounded-xl border px-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-cyan-400/60 bg-cyan-500/20 text-white'
                        : 'border-white/10 bg-[#0d1326] text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {t.ambientModes[mode]}
                  </button>
                );
              })}
            </div>

            {audioFx.ambientSound !== 'off' && (
              <div className="mt-3 flex items-center gap-2.5">
                <Volume2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="text-xs text-slate-400 shrink-0">{t.studioAmbientVolume}</span>
                <input
                  type="range"
                  min={0.05}
                  max={1}
                  step={0.05}
                  value={audioFx.ambientVolume}
                  onChange={(e) =>
                    onChangeAudioFx({
                      ...audioFx,
                      ambientVolume: Number(e.target.value),
                    })
                  }
                  aria-label={t.studioAmbientVolume}
                  className="cosmic-range min-w-0 flex-1"
                />
                <span className="font-mono-tabular text-xs text-slate-300 w-9 text-right">
                  {Math.round(audioFx.ambientVolume * 100)}%
                </span>
              </div>
            )}
          </section>

          {/* 4. Sleep Timer */}
          <section className="border-t border-white/10 pt-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Moon className="h-4 w-4 text-amber-300" />
                <h3 className="text-xs font-semibold text-slate-300">{t.sleepTimerHeading}</h3>
              </div>
              {sleepSecondsLeft !== null && sleepSecondsLeft > 0 && (
                <span className="font-mono-tabular text-xs font-semibold text-amber-300">
                  {formatCountdown(sleepSecondsLeft)}
                </span>
              )}
            </div>
            <div className="mt-2.5 grid grid-cols-5 gap-1.5">
              {SLEEP_OPTIONS.map((mins) => {
                const isOffOption = mins === null;
                const isActive = isOffOption
                  ? sleepSecondsLeft === null
                  : sleepSecondsLeft !== null &&
                    Math.ceil(sleepSecondsLeft / 60) === mins;
                return (
                  <button
                    key={String(mins)}
                    type="button"
                    onClick={() => onSetSleepTimerMinutes(mins)}
                    className={`h-9 rounded-xl border px-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'border-amber-400/60 bg-amber-500/20 text-white'
                        : 'border-white/10 bg-[#0d1326] text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {isOffOption ? t.studioOff : `${mins} ${t.sleepMinSuffix}`}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 5. Interactive Cosmic Visual Effects */}
          <section className="border-t border-white/10 pt-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-indigo-300" />
              <h3 className="text-xs font-semibold text-slate-300">{t.visualFxHeading}</h3>
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                aria-pressed={visualFx.cometTrail}
                onClick={() =>
                  onChangeVisualFx({ ...visualFx, cometTrail: !visualFx.cometTrail })
                }
                className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                  visualFx.cometTrail
                    ? 'border-indigo-400/55 bg-indigo-500/16 text-white'
                    : 'border-white/10 bg-[#0d1326] text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="min-w-0 pr-2">
                  <p className="text-xs font-semibold">{t.visualCometTitle}</p>
                  <p className="text-[11px] text-slate-400">{t.visualCometDesc}</p>
                </div>
                <span className="text-[11px] font-medium shrink-0">
                  {visualFx.cometTrail ? t.studioOn : t.studioOff}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={visualFx.auroraWaves}
                onClick={() =>
                  onChangeVisualFx({ ...visualFx, auroraWaves: !visualFx.auroraWaves })
                }
                className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                  visualFx.auroraWaves
                    ? 'border-cyan-400/55 bg-cyan-500/16 text-white'
                    : 'border-white/10 bg-[#0d1326] text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="min-w-0 pr-2">
                  <p className="text-xs font-semibold">{t.visualAuroraTitle}</p>
                  <p className="text-[11px] text-slate-400">{t.visualAuroraDesc}</p>
                </div>
                <span className="text-[11px] font-medium shrink-0">
                  {visualFx.auroraWaves ? t.studioOn : t.studioOff}
                </span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
