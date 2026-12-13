import type { SynthPresetId } from '../types/universe';

interface SynthComposition {
  bpm: number;
  rootMidi: number;
  chords: number[][];
  arpPattern: number[];
  duration: number;
}

const COMPOSITIONS: Record<SynthPresetId, SynthComposition> = {
  'nebula-breath': {
    bpm: 76,
    rootMidi: 48, // C3
    chords: [
      [0, 7, 12, 16, 19],
      [-4, 3, 8, 12, 19],
      [-7, 0, 5, 12, 17],
      [-5, 2, 7, 11, 19],
    ],
    arpPattern: [12, 16, 19, 24, 19, 16, 14, 19],
    duration: 240,
  },
  'star-rain': {
    bpm: 98,
    rootMidi: 50, // D3
    chords: [
      [0, 7, 12, 15, 19],
      [-2, 5, 10, 14, 17],
      [-4, 3, 8, 12, 15],
      [-5, 2, 7, 11, 14],
    ],
    arpPattern: [12, 19, 24, 27, 24, 19, 15, 22],
    duration: 210,
  },
  'galaxy-waltz': {
    bpm: 84,
    rootMidi: 45, // A2
    chords: [
      [0, 7, 12, 15, 19],
      [5, 12, 17, 21, 24],
      [3, 10, 15, 19, 22],
      [7, 14, 19, 23, 26],
    ],
    arpPattern: [12, 15, 19, 24, 27, 24, 19, 15],
    duration: 225,
  },
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * 100% procedural Web Audio API cosmic synthesizer.
 * Creates lush harmonic pads, warm sub-bass pulses, and crystalline bell arpeggios
 * routed directly into the engine's analyser node.
 */
export class CosmicSynth {
  private ctx: AudioContext;
  private destination: AudioNode;
  private outputGain: GainNode;
  private delayNode: DelayNode;
  private delayFeedback: GainNode;
  private schedulerId: number | null = null;
  private isPlaying = false;
  private preset: SynthPresetId = 'nebula-breath';
  private stepIndex = 0;
  private nextNoteTime = 0;
  private elapsedAtPause = 0;
  private startTimestamp = 0;

  constructor(ctx: AudioContext, destination: AudioNode) {
    this.ctx = ctx;
    this.destination = destination;

    this.outputGain = ctx.createGain();
    this.outputGain.gain.value = 0.78;

    // Gentle cosmic echo delay
    this.delayNode = ctx.createDelay(1.5);
    this.delayNode.delayTime.value = 0.42;

    this.delayFeedback = ctx.createGain();
    this.delayFeedback.gain.value = 0.38;

    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2200;

    this.outputGain.connect(this.destination);
    this.outputGain.connect(this.delayNode);
    this.delayNode.connect(delayFilter);
    delayFilter.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delayNode);
    delayFilter.connect(this.destination);
  }

  public start(preset: SynthPresetId, offsetSeconds = 0): void {
    this.stop(false);
    this.preset = preset;
    this.isPlaying = true;
    const comp = COMPOSITIONS[preset];
    const stepDuration = 60 / comp.bpm / 2; // eighth-note grid
    this.stepIndex = Math.floor(offsetSeconds / stepDuration);
    this.elapsedAtPause = offsetSeconds;
    this.startTimestamp = this.ctx.currentTime - offsetSeconds;
    this.nextNoteTime = this.ctx.currentTime + 0.04;

    this.outputGain.gain.cancelScheduledValues(this.ctx.currentTime);
    this.outputGain.gain.setValueAtTime(0.001, this.ctx.currentTime);
    this.outputGain.gain.exponentialRampToValueAtTime(0.78, this.ctx.currentTime + 0.6);

    const tick = () => {
      if (!this.isPlaying) return;
      while (this.nextNoteTime < this.ctx.currentTime + 0.18) {
        this.scheduleStep(this.stepIndex, this.nextNoteTime);
        this.nextNoteTime += stepDuration;
        this.stepIndex += 1;
      }
      this.schedulerId = window.setTimeout(tick, 45);
    };
    tick();
  }

  public stop(resetElapsed = true): void {
    this.isPlaying = false;
    if (this.schedulerId !== null) {
      window.clearTimeout(this.schedulerId);
      this.schedulerId = null;
    }
    if (resetElapsed) {
      this.elapsedAtPause = 0;
    } else {
      this.elapsedAtPause = this.getCurrentTime();
    }
    const now = this.ctx.currentTime;
    this.outputGain.gain.cancelScheduledValues(now);
    this.outputGain.gain.setValueAtTime(Math.max(this.outputGain.gain.value, 0.001), now);
    this.outputGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
  }

  public getCurrentTime(): number {
    if (!this.isPlaying) return this.elapsedAtPause;
    const comp = COMPOSITIONS[this.preset];
    const raw = Math.max(0, this.ctx.currentTime - this.startTimestamp);
    return raw % comp.duration;
  }

  public getDuration(): number {
    return COMPOSITIONS[this.preset].duration;
  }

  private scheduleStep(step: number, time: number): void {
    const comp = COMPOSITIONS[this.preset];
    const stepDuration = 60 / comp.bpm / 2;
    const barLength = 16; // 2 bars per chord
    const barStep = step % barLength;
    const chordIdx = Math.floor(step / barLength) % comp.chords.length;
    const chord = comp.chords[chordIdx];

    // 1. Lush pad chord swell on chord change (every 16 steps)
    if (barStep === 0) {
      const padDuration = stepDuration * barLength * 1.05;
      for (let i = 0; i < Math.min(4, chord.length); i++) {
        this.triggerPadVoice(
          midiToFreq(comp.rootMidi + chord[i]),
          time,
          padDuration,
          0.075,
        );
      }
    }

    // 2. Deep cosmic sub-bass pulse on beats 0, 6, 8, 12
    if (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 12) {
      const bassMidi = comp.rootMidi - 12 + chord[0];
      const accent = barStep === 0 || barStep === 8 ? 0.34 : 0.22;
      this.triggerBassPulse(midiToFreq(bassMidi), time, stepDuration * 3.4, accent);
    }

    // 3. Celestial bell arpeggio
    const arpIdx = step % comp.arpPattern.length;
    const shouldPlayArp =
      this.preset === 'star-rain'
        ? step % 2 === 0 || barStep % 3 === 0
        : barStep % 2 === 0;
    if (shouldPlayArp) {
      const noteOffset = comp.arpPattern[arpIdx] + (chord[0] % 12);
      const freq = midiToFreq(comp.rootMidi + noteOffset);
      this.triggerBellVoice(freq, time, stepDuration * 3.2, 0.11);
    }

    // 4. Soft cosmic shimmer burst on bar downbeat
    if (barStep === 0) {
      this.triggerShimmer(time, stepDuration * 6);
    }
  }

  private triggerPadVoice(freq: number, time: number, dur: number, gainLevel: number): void {
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const amp = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 1.0035, time); // subtle warm chorus detune

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, time);
    filter.frequency.exponentialRampToValueAtTime(1450, time + dur * 0.45);
    filter.frequency.exponentialRampToValueAtTime(480, time + dur);
    filter.Q.value = 1.2;

    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(gainLevel, time + dur * 0.28);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(amp);
    amp.connect(this.outputGain);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.05);
    osc2.stop(time + dur + 0.05);
  }

  private triggerBassPulse(freq: number, time: number, dur: number, level: number): void {
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const amp = this.ctx.createGain();

    osc.type = 'triangle';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.02, time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(32, freq), time + 0.14);
    sub.frequency.setValueAtTime(Math.max(32, freq), time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, time);
    filter.frequency.exponentialRampToValueAtTime(110, time + dur);

    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(level, time + 0.035);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(amp);
    amp.connect(this.outputGain);

    osc.start(time);
    sub.start(time);
    osc.stop(time + dur + 0.05);
    sub.stop(time + dur + 0.05);
  }

  private triggerBellVoice(freq: number, time: number, dur: number, level: number): void {
    const carrier = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    const overtoneAmp = this.ctx.createGain();

    carrier.type = 'sine';
    overtone.type = 'sine';
    carrier.frequency.setValueAtTime(freq, time);
    overtone.frequency.setValueAtTime(freq * 2.0, time);

    overtoneAmp.gain.setValueAtTime(0.28, time);
    overtoneAmp.gain.exponentialRampToValueAtTime(0.01, time + dur * 0.4);

    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(level, time + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    carrier.connect(amp);
    overtone.connect(overtoneAmp);
    overtoneAmp.connect(amp);
    amp.connect(this.outputGain);

    carrier.start(time);
    overtone.start(time);
    carrier.stop(time + dur + 0.05);
    overtone.stop(time + dur + 0.05);
  }

  private triggerShimmer(time: number, dur: number): void {
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.4);
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.4;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, time);
    filter.frequency.exponentialRampToValueAtTime(5200, time + dur);
    filter.Q.value = 3.5;

    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(0.0001, time);
    amp.gain.linearRampToValueAtTime(0.032, time + dur * 0.35);
    amp.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    noise.connect(filter);
    filter.connect(amp);
    amp.connect(this.outputGain);

    noise.start(time);
    noise.stop(time + dur + 0.05);
  }

  public dispose(): void {
    this.stop(true);
    this.outputGain.disconnect();
    this.delayNode.disconnect();
    this.delayFeedback.disconnect();
  }
}
