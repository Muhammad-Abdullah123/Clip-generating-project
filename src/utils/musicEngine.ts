import type { MusicTrackId } from '../types';

interface TrackRecipe {
  bpm: number;
  bassNotes: number[];
  leadNotes: number[];
  wave: OscillatorType;
  style: 'phonk' | 'lofi' | 'hyperpop' | 'cinematic' | 'afro' | 'synth';
}

const TRACK_RECIPES: Record<MusicTrackId, TrackRecipe> = {
  'tokyo-phonk': {
    bpm: 130,
    bassNotes: [55, 55, 65.4, 49, 55, 55, 73.4, 61.7],
    leadNotes: [440, 523.25, 493.88, 440, 392, 440, 587.33, 523.25],
    wave: 'sawtooth',
    style: 'phonk',
  },
  'midnight-lofi': {
    bpm: 85,
    bassNotes: [110, 98, 87.3, 98],
    leadNotes: [261.63, 329.63, 392, 493.88, 293.66, 349.23, 440, 523.25],
    wave: 'sine',
    style: 'lofi',
  },
  'hyperpop-upbeat': {
    bpm: 142,
    bassNotes: [130.8, 146.8, 164.8, 196.0],
    leadNotes: [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 587.33, 659.25],
    wave: 'triangle',
    style: 'hyperpop',
  },
  'cinematic-rise': {
    bpm: 110,
    bassNotes: [65.4, 65.4, 58.3, 51.9],
    leadNotes: [261.63, 311.13, 392, 523.25],
    wave: 'sawtooth',
    style: 'cinematic',
  },
  'afro-groove': {
    bpm: 118,
    bassNotes: [73.4, 87.3, 98.0, 82.4],
    leadNotes: [440, 587.33, 523.25, 440, 392, 440, 523.25, 659.25],
    wave: 'triangle',
    style: 'afro',
  },
  'retro-synthwave': {
    bpm: 105,
    bassNotes: [82.4, 82.4, 98.0, 73.4],
    leadNotes: [329.63, 493.88, 440, 392, 329.63, 293.66, 329.63, 440],
    wave: 'sawtooth',
    style: 'synth',
  },
};

function triggerKick(ctx: AudioContext, dest: AudioNode, time: number, punch = 1) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(140, time);
  osc.frequency.exponentialRampToValueAtTime(38, time + 0.14);
  gain.gain.setValueAtTime(0.45 * punch, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + 0.24);
}

function triggerHat(ctx: AudioContext, dest: AudioNode, time: number, level = 0.12) {
  const bufferSize = Math.floor(ctx.sampleRate * 0.045);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 6500;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(level, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(time);
}

function triggerSnare(ctx: AudioContext, dest: AudioNode, time: number, level = 0.22) {
  const bufferSize = Math.floor(ctx.sampleRate * 0.12);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1800;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(level, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(time);
}

function triggerTone(
  ctx: AudioContext,
  dest: AudioNode,
  time: number,
  freq: number,
  dur: number,
  type: OscillatorType,
  level: number,
  cutoff = 1800
) {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, time);
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff, time);
  gain.gain.setValueAtTime(0.001, time);
  gain.gain.linearRampToValueAtTime(level, time + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + dur + 0.02);
}

export function scheduleMusicWindow(
  ctx: AudioContext,
  dest: AudioNode,
  trackId: MusicTrackId,
  startAt: number,
  durationSec: number,
  volume: number
): void {
  const recipe = TRACK_RECIPES[trackId] || TRACK_RECIPES['tokyo-phonk'];
  const master = ctx.createGain();
  master.gain.setValueAtTime(Math.max(0, Math.min(1, volume)) * 0.55, startAt);
  master.connect(dest);

  const stepSec = 60 / recipe.bpm / 2; // 8th-note grid
  const totalSteps = Math.max(1, Math.ceil(durationSec / stepSec));

  for (let step = 0; step < totalSteps; step++) {
    const t = startAt + step * stepSec;
    const barStep = step % 8;

    // Drum groove
    if (recipe.style === 'phonk') {
      if (barStep === 0 || barStep === 3 || barStep === 5) triggerKick(ctx, master, t, 1.1);
      if (barStep === 2 || barStep === 6) triggerSnare(ctx, master, t, 0.28);
      triggerHat(ctx, master, t, barStep % 2 === 1 ? 0.14 : 0.07);
    } else if (recipe.style === 'lofi') {
      if (barStep === 0 || barStep === 5) triggerKick(ctx, master, t, 0.75);
      if (barStep === 2 || barStep === 6) triggerSnare(ctx, master, t, 0.16);
      if (barStep % 2 === 0) triggerHat(ctx, master, t, 0.06);
    } else if (recipe.style === 'hyperpop') {
      if (barStep % 2 === 0) triggerKick(ctx, master, t, 1.0);
      if (barStep === 2 || barStep === 6) triggerSnare(ctx, master, t, 0.24);
      triggerHat(ctx, master, t, 0.13);
    } else if (recipe.style === 'afro') {
      if (barStep === 0 || barStep === 3 || barStep === 6) triggerKick(ctx, master, t, 0.9);
      if (barStep === 1 || barStep === 4 || barStep === 7) triggerHat(ctx, master, t, 0.11);
    } else {
      if (barStep === 0 || barStep === 4) triggerKick(ctx, master, t, 0.95);
      if (barStep === 2 || barStep === 6) triggerSnare(ctx, master, t, 0.22);
      triggerHat(ctx, master, t, 0.08);
    }

    // Bass & melodic hook
    if (step % 2 === 0) {
      const bassIdx = Math.floor(step / 2) % recipe.bassNotes.length;
      triggerTone(ctx, master, t, recipe.bassNotes[bassIdx], stepSec * 1.8, 'triangle', 0.28, 380);
    }
    const leadIdx = step % recipe.leadNotes.length;
    const playLead =
      recipe.style === 'lofi'
        ? step % 2 === 0
        : recipe.style === 'cinematic'
          ? step % 4 === 0
          : true;
    if (playLead) {
      triggerTone(
        ctx,
        master,
        t,
        recipe.leadNotes[leadIdx],
        recipe.style === 'cinematic' ? stepSec * 3.5 : stepSec * 0.85,
        recipe.wave,
        recipe.style === 'phonk' ? 0.14 : 0.11,
        recipe.style === 'lofi' ? 950 : 2400
      );
    }
  }
}

class LiveMusicPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: number | null = null;
  private activeTrack: MusicTrackId | null = null;
  private volume = 0.45;
  private nextLoopAt = 0;

  private ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.masterGain && this.ctx) {
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.03);
    }
  }

  start(trackId: MusicTrackId, volume: number) {
    this.stop();
    if (typeof window === 'undefined') return;
    this.volume = Math.max(0, Math.min(1, volume));
    this.ensureContext();
    if (!this.ctx || !this.masterGain) return;

    this.activeTrack = trackId;
    this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    const chunkSec = 3.2;
    this.nextLoopAt = this.ctx.currentTime + 0.03;

    const scheduleAhead = () => {
      if (!this.ctx || !this.masterGain || !this.activeTrack) return;
      while (this.nextLoopAt < this.ctx.currentTime + 2.0) {
        scheduleMusicWindow(this.ctx, this.masterGain, this.activeTrack, this.nextLoopAt, chunkSec, 1);
        this.nextLoopAt += chunkSec;
      }
    };

    scheduleAhead();
    this.timerId = window.setInterval(scheduleAhead, 600);
  }

  stop() {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.activeTrack = null;
    if (this.masterGain && this.ctx) {
      try {
        this.masterGain.disconnect();
      } catch {
        // ignore disconnect errors
      }
      this.masterGain = null;
    }
  }
}

export const liveMusicPlayer = new LiveMusicPlayer();
