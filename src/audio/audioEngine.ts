import { CosmicSynth } from './cosmicSynth';
import {
  extractDirectAudioUrl,
  isBackendApiUnavailable,
  markBackendApiUnavailable,
} from '../services/musicApi';
import type {
  AmbientSoundId,
  AudioAnalysisData,
  AudioFxSettings,
  CosmicTrack,
  EqPresetId,
  SynthPresetId,
} from '../types/universe';

export type AudioErrorCode =
  | 'missing_source'
  | 'file_playback'
  | 'cors'
  | 'playback'
  | 'mic_unsupported'
  | 'mic_denied';

export interface AudioEngineCallbacks {
  onTimeUpdate: (currentTime: number, duration: number) => void;
  onEnded: () => void;
  onError: (code: AudioErrorCode) => void;
  onPlaying?: () => void;
}

export const EQ_FREQUENCIES = [60, 250, 1000, 4000, 12000] as const;

export const EQ_PRESETS: Record<EqPresetId, [number, number, number, number, number]> = {
  flat: [0, 0, 0, 0, 0],
  bass: [7, 4, -1, 1, 2],
  vocal: [-2, 1, 5, 4, 1],
  cosmic: [4, -1, 2, 5, 7],
  night: [3, 2, -2, -3, -4],
};

export const DEFAULT_AUDIO_FX: AudioFxSettings = {
  spatial8D: false,
  slowedReverb: false,
  bassBoost: false,
  eqPreset: 'flat',
  eqGains: [0, 0, 0, 0, 0],
  ambientSound: 'off',
  ambientVolume: 0.35,
};

const BIN_COUNT = 64;

function buildCosmicImpulseResponse(ctx: AudioContext, durationSec = 2.8, decay = 2.6): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * durationSec);
  const buffer = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const channelData = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      const white = Math.random() * 2 - 1;
      // Gentle warm low-pass smoothing for lush cosmic tail
      lp = lp * 0.62 + white * 0.38;
      channelData[i] = lp * env;
    }
  }
  return buffer;
}

function createNoiseBuffer(ctx: AudioContext, seconds = 4): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    // Paul Kellet pink noise filter
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
    }
  }
  return buffer;
}

export class CosmicAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private fxInput: GainNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private bassBoostFilter: BiquadFilterNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private panner: StereoPannerNode | null = null;
  private spatialOsc: OscillatorNode | null = null;
  private spatialDepth: GainNode | null = null;

  // Procedural ambient soundscape graph
  private ambientGain: GainNode | null = null;
  private ambientNodes: AudioNode[] = [];
  private ambientSources: Array<{ stop: () => void }> = [];
  private ambientInterval: number | null = null;
  private activeAmbientMode: AmbientSoundId = 'off';

  private mediaElement: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private fallbackElement: HTMLAudioElement | null = null;
  private usingFallbackElement = false;
  private isAttemptingPlay = false;
  private fallbackPhase = 0;
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private synth: CosmicSynth | null = null;

  private freqBuffer: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(512));
  private smoothedBins = new Float32Array(BIN_COUNT);
  private analysis: AudioAnalysisData = {
    bass: 0,
    lowMid: 0,
    mid: 0,
    treble: 0,
    energy: 0,
    beat: 0,
    bins: this.smoothedBins,
    isActive: false,
  };

  private prevEnergy = 0;
  private activeMode: 'none' | 'element' | 'synth' | 'mic' = 'none';
  private currentSynthPreset: SynthPresetId = 'nebula-breath';
  private currentTrackUrl: string | null = null;
  private playRequestId = 0;
  private volume = 0.85;
  private sleepGainScale = 1;
  private muted = false;
  private fxSettings: AudioFxSettings = { ...DEFAULT_AUDIO_FX, eqGains: [...DEFAULT_AUDIO_FX.eqGains] };
  private callbacks: AudioEngineCallbacks;
  private synthTimeInterval: number | null = null;

  constructor(callbacks: AudioEngineCallbacks) {
    this.callbacks = callbacks;
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.analyser.smoothingTimeConstant = 0.82;
      this.freqBuffer = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume * this.sleepGainScale;

      // FX Chain: fxInput -> 5-band EQ -> bassBoost -> dry/wet Reverb -> StereoPanner -> analyser -> masterGain
      this.fxInput = this.ctx.createGain();
      this.eqFilters = EQ_FREQUENCIES.map((freq, idx) => {
        const filter = this.ctx!.createBiquadFilter();
        filter.frequency.value = freq;
        if (idx === 0) {
          filter.type = 'lowshelf';
        } else if (idx === EQ_FREQUENCIES.length - 1) {
          filter.type = 'highshelf';
        } else {
          filter.type = 'peaking';
          filter.Q.value = 1.1;
        }
        filter.gain.value = this.fxSettings.eqGains[idx] ?? 0;
        return filter;
      });

      this.bassBoostFilter = this.ctx.createBiquadFilter();
      this.bassBoostFilter.type = 'lowshelf';
      this.bassBoostFilter.frequency.value = 72;
      this.bassBoostFilter.gain.value = this.fxSettings.bassBoost ? 7.5 : 0;

      let prevNode: AudioNode = this.fxInput;
      for (const band of this.eqFilters) {
        prevNode.connect(band);
        prevNode = band;
      }
      prevNode.connect(this.bassBoostFilter);

      this.dryGain = this.ctx.createGain();
      this.wetGain = this.ctx.createGain();
      this.convolver = this.ctx.createConvolver();
      this.convolver.buffer = buildCosmicImpulseResponse(this.ctx);

      this.panner = this.ctx.createStereoPanner();
      this.panner.pan.value = 0;

      // Smooth LFO for 8D circular stereo motion
      this.spatialOsc = this.ctx.createOscillator();
      this.spatialOsc.type = 'sine';
      this.spatialOsc.frequency.value = 0.16; // 6.25s full cosmic orbit
      this.spatialDepth = this.ctx.createGain();
      this.spatialDepth.gain.value = 0;
      this.spatialOsc.connect(this.spatialDepth);
      this.spatialDepth.connect(this.panner.pan);
      this.spatialOsc.start();

      this.bassBoostFilter.connect(this.dryGain);
      this.bassBoostFilter.connect(this.convolver);
      this.convolver.connect(this.wetGain);

      this.dryGain.connect(this.panner);
      this.wetGain.connect(this.panner);
      this.panner.connect(this.analyser);

      // Ambient soundscape bus mixes into analyser + masterGain so visuals subtly react too
      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = this.fxSettings.ambientVolume;
      this.ambientGain.connect(this.analyser);

      this.analyser.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.synth = new CosmicSynth(this.ctx, this.fxInput);
      this.applyFxNodes();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private applyFxNodes(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;

    this.eqFilters.forEach((filter, idx) => {
      const target = Math.max(-12, Math.min(12, this.fxSettings.eqGains[idx] ?? 0));
      filter.gain.setTargetAtTime(target, now, 0.04);
    });

    if (this.bassBoostFilter) {
      this.bassBoostFilter.gain.setTargetAtTime(this.fxSettings.bassBoost ? 7.5 : 0, now, 0.05);
    }

    const reverbWet = this.fxSettings.slowedReverb
      ? 0.52
      : this.fxSettings.spatial8D
        ? 0.24
        : 0;
    const reverbDry = this.fxSettings.slowedReverb ? 0.78 : 1.0;

    if (this.dryGain) {
      this.dryGain.gain.setTargetAtTime(reverbDry, now, 0.08);
    }
    if (this.wetGain) {
      this.wetGain.gain.setTargetAtTime(reverbWet, now, 0.08);
    }

    if (this.spatialDepth) {
      this.spatialDepth.gain.setTargetAtTime(this.fxSettings.spatial8D ? 0.86 : 0, now, 0.12);
    }
    if (!this.fxSettings.spatial8D && this.panner) {
      this.panner.pan.setTargetAtTime(0, now, 0.12);
    }

    if (this.mediaElement) {
      this.applyPlaybackRateToElement(this.mediaElement);
    }
    if (this.fallbackElement) {
      this.applyPlaybackRateToElement(this.fallbackElement);
    }

    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(
        Math.max(0, Math.min(1, this.fxSettings.ambientVolume)),
        now,
        0.08,
      );
    }

    if (this.fxSettings.ambientSound !== this.activeAmbientMode) {
      this.startAmbientMode(this.fxSettings.ambientSound);
    }
  }

  private applyPlaybackRateToElement(audio: HTMLAudioElement): void {
    const targetRate = this.fxSettings.slowedReverb ? 0.84 : 1.0;
    try {
      const extended = audio as HTMLAudioElement & {
        preservesPitch?: boolean;
        webkitPreservesPitch?: boolean;
        mozPreservesPitch?: boolean;
      };
      const preserve = !this.fxSettings.slowedReverb;
      if ('preservesPitch' in extended) extended.preservesPitch = preserve;
      if ('webkitPreservesPitch' in extended) extended.webkitPreservesPitch = preserve;
      if ('mozPreservesPitch' in extended) extended.mozPreservesPitch = preserve;
      audio.playbackRate = targetRate;
    } catch {
      // Ignore browser playbackRate restrictions
    }
  }

  private stopAmbientNodes(): void {
    if (this.ambientInterval !== null) {
      window.clearInterval(this.ambientInterval);
      this.ambientInterval = null;
    }
    for (const src of this.ambientSources) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped sources
      }
    }
    this.ambientSources = [];
    for (const node of this.ambientNodes) {
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    }
    this.ambientNodes = [];
    this.activeAmbientMode = 'off';
  }

  private startAmbientMode(mode: AmbientSoundId): void {
    this.stopAmbientNodes();
    if (mode === 'off') return;
    const ctx = this.ctx;
    const out = this.ambientGain;
    if (!ctx || !out) return;

    this.activeAmbientMode = mode;

    if (mode === 'rain') {
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 5);
      noise.loop = true;

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 420;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3400;

      // Subtle swelling modulation like rainfall wind
      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.08;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 650;
      lfo.connect(lfoGain);
      lfoGain.connect(lp.frequency);

      const level = ctx.createGain();
      level.gain.value = 0.55;

      noise.connect(hp);
      hp.connect(lp);
      lp.connect(level);
      level.connect(out);

      noise.start();
      lfo.start();
      this.ambientSources.push(noise, lfo);
      this.ambientNodes.push(noise, hp, lp, lfo, lfoGain, level);
      return;
    }

    if (mode === 'space') {
      // Deep warm cosmic drone + subtle filtered stardust breeze
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 6);
      noise.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 260;
      const noiseGain = ctx.createGain();
      noiseGain.gain.value = 0.4;
      noise.connect(lp);
      lp.connect(noiseGain);
      noiseGain.connect(out);
      noise.start();

      const freqs = [65.41, 98.0, 130.81, 196.0];
      this.ambientSources.push(noise);
      this.ambientNodes.push(noise, lp, noiseGain);

      freqs.forEach((f, i) => {
        const osc = ctx.createOscillator();
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        osc.detune.value = (i - 1.5) * 6;
        const g = ctx.createGain();
        g.gain.value = i === 0 ? 0.14 : 0.06;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        osc.connect(filter);
        filter.connect(g);
        g.connect(out);
        osc.start();
        this.ambientSources.push(osc);
        this.ambientNodes.push(osc, filter, g);
      });
      return;
    }

    if (mode === 'lofi') {
      // Warm vinyl crackle + serene floating lo-fi chords
      const noise = ctx.createBufferSource();
      noise.buffer = createNoiseBuffer(ctx, 4);
      noise.loop = true;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1800;
      bp.Q.value = 0.7;
      const crackleGain = ctx.createGain();
      crackleGain.gain.value = 0.14;
      noise.connect(bp);
      bp.connect(crackleGain);
      crackleGain.connect(out);
      noise.start();
      this.ambientSources.push(noise);
      this.ambientNodes.push(noise, bp, crackleGain);

      const chords = [
        [220.0, 261.63, 329.63, 392.0], // Am7
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [196.0, 246.94, 293.66, 392.0], // G6
        [164.81, 196.0, 246.94, 293.66], // Em7
      ];
      let chordIdx = 0;

      const triggerChord = () => {
        if (!this.ctx || !this.ambientGain || this.activeAmbientMode !== 'lofi') return;
        const now = this.ctx.currentTime;
        const notes = chords[chordIdx % chords.length];
        chordIdx += 1;

        notes.forEach((freq) => {
          const osc = this.ctx!.createOscillator();
          osc.type = 'triangle';
          osc.frequency.value = freq;
          const lp = this.ctx!.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 820;
          const env = this.ctx!.createGain();
          env.gain.setValueAtTime(0.0001, now);
          env.gain.exponentialRampToValueAtTime(0.055, now + 0.65);
          env.gain.exponentialRampToValueAtTime(0.0001, now + 3.8);
          osc.connect(lp);
          lp.connect(env);
          env.connect(this.ambientGain!);
          osc.start(now);
          osc.stop(now + 4.0);
        });
      };

      triggerChord();
      this.ambientInterval = window.setInterval(triggerChord, 4000);
    }
  }

  public setAudioFx(next: AudioFxSettings): void {
    this.fxSettings = {
      ...next,
      eqGains: [...next.eqGains] as [number, number, number, number, number],
    };
    if (next.ambientSound !== 'off') {
      this.ensureContext();
    }
    this.applyFxNodes();
  }

  public isAmbientActive(): boolean {
    return this.activeAmbientMode !== 'off';
  }

  public setSleepGainScale(scale: number): void {
    this.sleepGainScale = Math.max(0, Math.min(1, scale));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume * this.sleepGainScale,
        this.ctx.currentTime,
        0.08,
      );
    }
    this.syncFallbackElementVolume();
  }

  private getActiveAudioElement(): HTMLAudioElement | null {
    return this.usingFallbackElement ? this.fallbackElement : this.mediaElement;
  }

  private syncFallbackElementVolume(): void {
    if (!this.fallbackElement) return;
    this.fallbackElement.muted = this.muted;
    this.fallbackElement.volume = Math.max(0, Math.min(1, this.volume * this.sleepGainScale));
  }

  private ensureMediaElement(): HTMLAudioElement {
    const ctx = this.ensureContext();
    if (!this.mediaElement) {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.crossOrigin = 'anonymous';
      this.applyPlaybackRateToElement(audio);

      audio.addEventListener('loadedmetadata', () => {
        if (this.activeMode === 'element' && !this.usingFallbackElement) {
          this.callbacks.onTimeUpdate(
            audio.currentTime || 0,
            Number.isFinite(audio.duration) ? audio.duration : 0,
          );
        }
      });

      audio.addEventListener('timeupdate', () => {
        if (this.activeMode === 'element' && !this.usingFallbackElement) {
          this.callbacks.onTimeUpdate(
            audio.currentTime || 0,
            Number.isFinite(audio.duration) ? audio.duration : 0,
          );
        }
      });

      audio.addEventListener('ended', () => {
        if (this.activeMode === 'element' && !this.usingFallbackElement) {
          this.callbacks.onEnded();
        }
      });

      audio.addEventListener('playing', () => {
        if (this.activeMode === 'element' && !this.usingFallbackElement) {
          this.callbacks.onPlaying?.();
        }
      });

      audio.addEventListener('error', () => {
        if (
          this.isAttemptingPlay ||
          this.activeMode !== 'element' ||
          this.usingFallbackElement ||
          !this.currentTrackUrl
        ) {
          return;
        }
        const code = audio.error?.code;
        if (code === MediaError.MEDIA_ERR_ABORTED) return;
        this.callbacks.onError('file_playback');
      });

      this.mediaElement = audio;
      this.mediaSource = ctx.createMediaElementSource(audio);
      if (this.fxInput) {
        this.mediaSource.connect(this.fxInput);
      } else if (this.analyser) {
        this.mediaSource.connect(this.analyser);
      }
    }
    return this.mediaElement;
  }

  private ensureFallbackElement(): HTMLAudioElement {
    if (!this.fallbackElement) {
      const audio = new Audio();
      audio.preload = 'auto';
      // Intentionally omit crossOrigin so non-CORS third-party streams still play reliably
      this.applyPlaybackRateToElement(audio);
      this.syncFallbackElementVolume();

      audio.addEventListener('loadedmetadata', () => {
        if (this.activeMode === 'element' && this.usingFallbackElement) {
          this.callbacks.onTimeUpdate(
            audio.currentTime || 0,
            Number.isFinite(audio.duration) ? audio.duration : 0,
          );
        }
      });

      audio.addEventListener('timeupdate', () => {
        if (this.activeMode === 'element' && this.usingFallbackElement) {
          this.callbacks.onTimeUpdate(
            audio.currentTime || 0,
            Number.isFinite(audio.duration) ? audio.duration : 0,
          );
        }
      });

      audio.addEventListener('ended', () => {
        if (this.activeMode === 'element' && this.usingFallbackElement) {
          this.callbacks.onEnded();
        }
      });

      audio.addEventListener('playing', () => {
        if (this.activeMode === 'element' && this.usingFallbackElement) {
          this.callbacks.onPlaying?.();
        }
      });

      audio.addEventListener('error', () => {
        if (
          this.isAttemptingPlay ||
          this.activeMode !== 'element' ||
          !this.usingFallbackElement ||
          !this.currentTrackUrl
        ) {
          return;
        }
        const code = audio.error?.code;
        if (code === MediaError.MEDIA_ERR_ABORTED) return;
        this.callbacks.onError('playback');
      });

      this.fallbackElement = audio;
    }
    this.syncFallbackElementVolume();
    return this.fallbackElement;
  }

  private buildPlaybackCandidates(
    rawUrl: string,
  ): Array<{ url: string; useFallback: boolean }> {
    const candidates: Array<{ url: string; useFallback: boolean }> = [];
    const directUrl = extractDirectAudioUrl(rawUrl);

    if (directUrl) {
      if (isBackendApiUnavailable()) {
        candidates.push({ url: directUrl, useFallback: false });
        candidates.push({ url: directUrl, useFallback: true });
        candidates.push({ url: rawUrl, useFallback: false });
      } else {
        candidates.push({ url: rawUrl, useFallback: false });
        candidates.push({ url: directUrl, useFallback: false });
        candidates.push({ url: directUrl, useFallback: true });
      }
      return candidates;
    }

    if (/^https?:\/\//i.test(rawUrl)) {
      candidates.push({ url: rawUrl, useFallback: false });
      if (!isBackendApiUnavailable()) {
        candidates.push({
          url: `/api/music/proxy-url?url=${encodeURIComponent(rawUrl)}`,
          useFallback: false,
        });
      }
      candidates.push({ url: rawUrl, useFallback: true });
      return candidates;
    }

    candidates.push({ url: rawUrl, useFallback: false });
    return candidates;
  }

  public async playTrack(track: CosmicTrack, startOffset = 0): Promise<boolean> {
    const requestId = ++this.playRequestId;
    this.ensureContext();
    this.stopMic();
    this.stopSynth();

    if (track.source === 'synth') {
      this.currentTrackUrl = null;
      this.usingFallbackElement = false;
      this.mediaElement?.pause();
      this.fallbackElement?.pause();
      const preset: SynthPresetId = track.synthPreset ?? 'nebula-breath';
      this.currentSynthPreset = preset;
      this.activeMode = 'synth';
      this.synth?.start(preset, startOffset);
      this.startSynthTimer();
      this.callbacks.onPlaying?.();
      return true;
    }

    if (!track.url) {
      this.callbacks.onError('missing_source');
      return false;
    }

    this.activeMode = 'element';
    const candidates = this.buildPlaybackCandidates(track.url);
    this.isAttemptingPlay = true;

    try {
      for (const candidate of candidates) {
        if (requestId !== this.playRequestId) {
          return false;
        }

        const audio = candidate.useFallback
          ? this.ensureFallbackElement()
          : this.ensureMediaElement();

        if (candidate.useFallback) {
          this.mediaElement?.pause();
        } else {
          this.fallbackElement?.pause();
        }

        const switchingElement = this.usingFallbackElement !== candidate.useFallback;
        const isNewSource = switchingElement || this.currentTrackUrl !== candidate.url;
        this.usingFallbackElement = candidate.useFallback;

        try {
          if (isNewSource) {
            this.currentTrackUrl = candidate.url;
            audio.src = candidate.url;
          }
          if (candidate.useFallback) {
            this.syncFallbackElementVolume();
          }
          this.applyPlaybackRateToElement(audio);
          if (startOffset > 0 && Number.isFinite(startOffset) && !isNewSource) {
            audio.currentTime = startOffset;
          }
          await audio.play();
          if (requestId !== this.playRequestId) {
            audio.pause();
            return false;
          }
          if (startOffset > 0 && Number.isFinite(startOffset) && isNewSource) {
            try {
              audio.currentTime = startOffset;
            } catch {
              // Ignore seek errors before metadata is ready
            }
          }
          this.callbacks.onPlaying?.();
          return true;
        } catch (err) {
          if (requestId !== this.playRequestId) {
            return false;
          }
          const errName = err instanceof Error ? err.name : '';
          if (errName === 'AbortError') {
            return false;
          }
          if (errName === 'NotAllowedError') {
            this.callbacks.onError('playback');
            return false;
          }
          if (
            candidate.url.startsWith('/api/music/stream') ||
            candidate.url.startsWith('/api/music/proxy-url')
          ) {
            markBackendApiUnavailable();
          }
          // Try next candidate automatically
        }
      }

      this.callbacks.onError(track.source === 'url' ? 'cors' : 'playback');
      return false;
    } finally {
      if (requestId === this.playRequestId) {
        this.isAttemptingPlay = false;
      }
    }
  }

  public async resume(): Promise<boolean> {
    const requestId = ++this.playRequestId;
    this.ensureContext();
    const activeAudio = this.getActiveAudioElement();
    if (this.activeMode === 'element' && activeAudio) {
      try {
        if (this.usingFallbackElement) {
          this.syncFallbackElementVolume();
        }
        this.applyPlaybackRateToElement(activeAudio);
        await activeAudio.play();
        if (requestId === this.playRequestId) {
          this.callbacks.onPlaying?.();
          return true;
        }
        return false;
      } catch {
        return false;
      }
    }
    if (this.activeMode === 'synth' && this.synth) {
      const offset = this.synth.getCurrentTime();
      this.synth.start(this.currentSynthPreset, offset);
      this.startSynthTimer();
      return true;
    }
    return false;
  }

  public pause(): void {
    this.playRequestId += 1;
    this.isAttemptingPlay = false;
    if (this.activeMode === 'element') {
      this.mediaElement?.pause();
      this.fallbackElement?.pause();
    } else if (this.activeMode === 'synth' && this.synth) {
      this.synth.stop(false);
      this.stopSynthTimer();
    }
  }

  public seek(seconds: number): void {
    const activeAudio = this.getActiveAudioElement();
    if (this.activeMode === 'element' && activeAudio) {
      if (Number.isFinite(activeAudio.duration)) {
        activeAudio.currentTime = Math.max(
          0,
          Math.min(seconds, activeAudio.duration),
        );
      }
    } else if (this.activeMode === 'synth' && this.synth) {
      const clamped = Math.max(0, Math.min(seconds, this.synth.getDuration()));
      this.synth.start(this.currentSynthPreset, clamped);
      this.callbacks.onTimeUpdate(clamped, this.synth.getDuration());
    }
  }

  public getCurrentPlaybackTime(): number | null {
    const activeAudio = this.getActiveAudioElement();
    if (this.activeMode === 'element' && activeAudio && !activeAudio.paused) {
      return Number.isFinite(activeAudio.currentTime)
        ? activeAudio.currentTime
        : null;
    }
    return null;
  }

  public async enableMicrophone(): Promise<boolean> {
    const ctx = this.ensureContext();
    this.pause();
    this.stopSynth();
    this.stopMic();

    if (!navigator.mediaDevices?.getUserMedia) {
      this.callbacks.onError('mic_unsupported');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: true,
        },
      });
      this.micStream = stream;
      this.micSource = ctx.createMediaStreamSource(stream);
      // Connect mic ONLY to analyser (not masterGain) to prevent speaker feedback loop!
      if (this.analyser) {
        this.micSource.connect(this.analyser);
      }
      this.activeMode = 'mic';
      return true;
    } catch {
      this.callbacks.onError('mic_denied');
      this.activeMode = 'none';
      return false;
    }
  }

  public disableMicrophone(): void {
    this.stopMic();
    if (this.activeMode === 'mic') {
      this.activeMode = 'none';
    }
  }

  private stopMic(): void {
    if (this.micSource) {
      this.micSource.disconnect();
      this.micSource = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
  }

  private stopSynth(): void {
    this.synth?.stop(true);
    this.stopSynthTimer();
  }

  private startSynthTimer(): void {
    this.stopSynthTimer();
    this.synthTimeInterval = window.setInterval(() => {
      if (this.activeMode === 'synth' && this.synth) {
        this.callbacks.onTimeUpdate(this.synth.getCurrentTime(), this.synth.getDuration());
      }
    }, 250);
  }

  private stopSynthTimer(): void {
    if (this.synthTimeInterval !== null) {
      window.clearInterval(this.synthTimeInterval);
      this.synthTimeInterval = null;
    }
  }

  public setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume * this.sleepGainScale,
        this.ctx.currentTime,
        0.04,
      );
    }
    this.syncFallbackElementVolume();
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume * this.sleepGainScale,
        this.ctx.currentTime,
        0.04,
      );
    }
    this.syncFallbackElementVolume();
  }

  public sampleAnalysis(delta: number, isPlayingOrMic: boolean): AudioAnalysisData {
    const smoothRate = 1 - Math.exp(-14 * Math.min(delta, 0.1));
    const beatDecay = Math.exp(-6.5 * Math.min(delta, 0.1));
    const anyAudioActive = isPlayingOrMic || this.activeAmbientMode !== 'off';

    if (
      this.activeMode === 'element' &&
      this.usingFallbackElement &&
      isPlayingOrMic &&
      this.fallbackElement &&
      !this.fallbackElement.paused
    ) {
      // Smooth synthetic cosmic reactivity when playing a non-CORS fallback stream
      this.fallbackPhase += Math.min(delta, 0.1);
      const t = this.fallbackPhase;
      const pulse = Math.pow(0.5 + 0.5 * Math.sin(t * 6.2), 2);
      const rawBass = 0.28 + 0.24 * pulse;
      const rawLowMid = 0.24 + 0.16 * (0.5 + 0.5 * Math.sin(t * 3.7 + 1.1));
      const rawMid = 0.2 + 0.14 * (0.5 + 0.5 * Math.sin(t * 5.1 + 2.3));
      const rawTreble = 0.15 + 0.12 * (0.5 + 0.5 * Math.sin(t * 8.4 + 0.6));

      this.analysis.bass += (rawBass - this.analysis.bass) * smoothRate;
      this.analysis.lowMid += (rawLowMid - this.analysis.lowMid) * smoothRate;
      this.analysis.mid += (rawMid - this.analysis.mid) * smoothRate;
      this.analysis.treble += (rawTreble - this.analysis.treble) * smoothRate;
      this.analysis.energy =
        this.analysis.bass * 0.45 +
        this.analysis.lowMid * 0.25 +
        this.analysis.mid * 0.2 +
        this.analysis.treble * 0.1;
      this.analysis.beat = pulse > 0.88 ? Math.min(1, this.analysis.beat + 0.22) : this.analysis.beat * beatDecay;
      for (let i = 0; i < BIN_COUNT; i++) {
        const wave = 0.14 + 0.22 * (0.5 + 0.5 * Math.sin(t * 4.5 + i * 0.24)) * (1 - i / (BIN_COUNT * 1.35));
        this.smoothedBins[i] += (wave - this.smoothedBins[i]) * smoothRate;
      }
      this.analysis.isActive = true;
      return this.analysis;
    }

    if (!this.analyser || !anyAudioActive || (this.activeMode === 'none' && this.activeAmbientMode === 'off')) {
      this.analysis.bass *= Math.exp(-4 * delta);
      this.analysis.lowMid *= Math.exp(-4 * delta);
      this.analysis.mid *= Math.exp(-4 * delta);
      this.analysis.treble *= Math.exp(-4 * delta);
      this.analysis.energy *= Math.exp(-4 * delta);
      this.analysis.beat *= beatDecay;
      this.analysis.isActive = false;
      for (let i = 0; i < BIN_COUNT; i++) {
        this.smoothedBins[i] *= Math.exp(-5 * delta);
      }
      return this.analysis;
    }

    this.analyser.getByteFrequencyData(this.freqBuffer);
    const totalBins = this.freqBuffer.length;

    let bassSum = 0;
    let lowMidSum = 0;
    let midSum = 0;
    let trebleSum = 0;

    for (let i = 1; i <= 6; i++) bassSum += this.freqBuffer[i];
    for (let i = 7; i <= 22; i++) lowMidSum += this.freqBuffer[i];
    for (let i = 23; i <= 85; i++) midSum += this.freqBuffer[i];
    for (let i = 86; i <= Math.min(240, totalBins - 1); i++) trebleSum += this.freqBuffer[i];

    const rawBass = bassSum / (6 * 255);
    const rawLowMid = lowMidSum / (16 * 255);
    const rawMid = midSum / (63 * 255);
    const rawTreble = trebleSum / (155 * 255);

    this.analysis.bass += (rawBass - this.analysis.bass) * smoothRate;
    this.analysis.lowMid += (rawLowMid - this.analysis.lowMid) * smoothRate;
    this.analysis.mid += (rawMid - this.analysis.mid) * smoothRate;
    this.analysis.treble += (rawTreble - this.analysis.treble) * smoothRate;

    const currentEnergy =
      this.analysis.bass * 0.45 +
      this.analysis.lowMid * 0.25 +
      this.analysis.mid * 0.2 +
      this.analysis.treble * 0.1;

    this.analysis.energy = currentEnergy;

    const deltaEnergy = rawBass * 0.65 + rawLowMid * 0.35 - this.prevEnergy;
    if (deltaEnergy > 0.11 && rawBass > 0.28) {
      this.analysis.beat = Math.min(1.0, this.analysis.beat + deltaEnergy * 2.8);
    } else {
      this.analysis.beat *= beatDecay;
    }
    this.prevEnergy = this.prevEnergy * 0.85 + (rawBass * 0.65 + rawLowMid * 0.35) * 0.15;

    for (let i = 0; i < BIN_COUNT; i++) {
      const t0 = Math.pow(i / BIN_COUNT, 1.55);
      const t1 = Math.pow((i + 1) / BIN_COUNT, 1.55);
      const b0 = Math.max(1, Math.floor(t0 * 220));
      const b1 = Math.max(b0 + 1, Math.floor(t1 * 220));
      let sum = 0;
      for (let b = b0; b < b1 && b < totalBins; b++) {
        sum += this.freqBuffer[b];
      }
      const val = sum / ((b1 - b0) * 255);
      this.smoothedBins[i] += (val - this.smoothedBins[i]) * smoothRate;
    }

    this.analysis.isActive = true;
    return this.analysis;
  }

  public dispose(): void {
    this.stopMic();
    this.stopSynth();
    this.stopAmbientNodes();
    if (this.spatialOsc) {
      try {
        this.spatialOsc.stop();
      } catch {
        // Ignore
      }
      this.spatialOsc = null;
    }
    if (this.mediaElement) {
      this.mediaElement.pause();
      this.mediaElement.src = '';
    }
    if (this.fallbackElement) {
      this.fallbackElement.pause();
      this.fallbackElement.src = '';
    }
    this.synth?.dispose();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close();
    }
  }
}
