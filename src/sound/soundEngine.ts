/**
 * Central sound engine (MASTER_SPEC §17). One instance: `sound`.
 *
 * Public API: play, preload, setMuted, setMasterVolume, setCategoryVolume,
 * stop, stopAll, pauseAmbient, resumeAmbient, unlockAudioContext.
 *
 * - Respects browser autoplay rules: nothing is created until a user gesture.
 * - Every key resolves to an approved asset OR its procedural fallback, so a
 *   missing file never crashes or silences the app.
 * - Cooldowns + a polyphony cap prevent duplicate/re-render replays.
 * - Mode restrictions keep toddler/adult sounds separate.
 */
import { SOUND_MANIFEST, type SoundManifestEntry } from './soundManifest';
import { RECIPES, makeImpulse, makeNoiseBuffer, type SynthVoice } from './audioFallbacks';
import { SOUND_CATEGORIES, type SoundCategory, type SoundEventKey } from './soundEvents';
import { AmbientGarden } from './ambientMusic';
import { seededRandom } from '@/utils/id';
import type { DayPart } from '@/utils/time';

export interface PlayOptions {
  /** 0..1 multiplier on top of the manifest gain. */
  volume?: number;
  /** Explicit pitch multiplier (default: subtle random variance). */
  pitch?: number;
  /** Pentatonic degree for musical keys (toddler music maker). */
  note?: number;
  /** Ignore the cooldown (still respects mute and mode). */
  force?: boolean;
}

export type AudioMode = 'adult' | 'toddler';

interface ActiveVoice {
  key: SoundEventKey;
  gain: GainNode;
  wet: GainNode;
  endsAt: number;
  priority: number;
}

const MAX_VOICES = 14;

export const DEFAULT_CATEGORY_VOLUME: Record<SoundCategory, number> = {
  ui: 0.8,
  pet: 0.9,
  reward: 0.9,
  ambient: 0.45,
  voice: 1,
  toddler: 0.6, // conservative default gain for little ears
  notification: 0.8,
};

/**
 * Low stimulation (Calm mode, features/calm): celebrations play at this share of their category's volume, and stop
 * gently after CALM_CELEBRATION_S (a long fanfare becomes a short chime). Other sounds are unchanged.
 */
export const CALM_CATEGORY_GAIN: Partial<Record<SoundCategory, number>> = { reward: 0.5 };
export const CALM_CELEBRATION_S = 0.7;

type Listener = () => void;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private buses = new Map<SoundCategory, GainNode>();
  private reverbIn: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private buffers = new Map<string, AudioBuffer | 'missing'>();
  private pending = new Map<string, Promise<AudioBuffer | 'missing'>>();
  private voices: ActiveVoice[] = [];
  private lastPlayed = new Map<SoundEventKey, number>();
  private rng = seededRandom(42);
  private ambient = new AmbientGarden();
  private ambientWanted = false;
  private ambientPausedByUser = false;
  private dayPart: DayPart = 'morning';
  private listeners = new Set<Listener>();
  private unlockInstalled = false;

  private muted = false;
  private masterVolume = 0.8;
  private categoryVolume: Record<SoundCategory, number> = { ...DEFAULT_CATEGORY_VOLUME };
  private mode: AudioMode = 'adult';
  private voiceEnabled = false;
  private lowStim = false;

  get unlocked(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  get isMuted(): boolean {
    return this.muted;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private notify() {
    for (const fn of this.listeners) fn();
  }

  /** Attach one-time gesture listeners that unlock audio on first interaction. */
  installUnlockListeners(): void {
    if (this.unlockInstalled || typeof window === 'undefined') return;
    this.unlockInstalled = true;
    const handler = () => {
      void this.unlockAudioContext();
    };
    window.addEventListener('pointerdown', handler, { passive: true });
    window.addEventListener('keydown', handler);
    window.addEventListener('touchend', handler, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend();
      else if (!this.muted) void this.ctx.resume();
    });
  }

  async unlockAudioContext(): Promise<void> {
    if (typeof window === 'undefined') return;
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    if (!this.ctx) {
      try {
        this.ctx = new Ctor({ latencyHint: 'interactive' });
      } catch {
        return;
      }
      this.buildGraph(this.ctx);
    }
    if (this.ctx.state !== 'running') {
      try {
        await this.ctx.resume();
      } catch {
        /* gesture not yet trusted */
      }
    }
    if (this.ambientWanted && !this.ambientPausedByUser) this.startAmbient();
    this.notify();
  }

  private buildGraph(ctx: AudioContext) {
    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -16;
    this.compressor.knee.value = 14;
    this.compressor.ratio.value = 3;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.2;
    this.compressor.connect(ctx.destination);

    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.masterVolume;
    this.master.connect(this.compressor);

    const convolver = ctx.createConvolver();
    convolver.buffer = makeImpulse(ctx);
    const reverbOut = ctx.createGain();
    reverbOut.gain.value = 0.5;
    this.reverbIn = ctx.createGain();
    this.reverbIn.connect(convolver).connect(reverbOut).connect(this.master);

    for (const cat of SOUND_CATEGORIES) {
      const g = ctx.createGain();
      g.gain.value = this.busLevel(cat);
      g.connect(this.master);
      this.buses.set(cat, g);
    }
    this.noiseBuf = makeNoiseBuffer(ctx);
  }

  setMode(mode: AudioMode): void {
    this.mode = mode;
    if (mode === 'toddler') this.stopAmbientInternal();
  }

  setVoiceEnabled(enabled: boolean): void {
    this.voiceEnabled = enabled;
    if (!enabled && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(muted ? 0 : this.masterVolume, t, 0.015);
    }
    if (muted && typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    this.notify();
  }

  /** Volumes that aren't numbers (a damaged saved setting) are ignored: an AudioParam throws on them. */
  setMasterVolume(volume: number): void {
    if (typeof volume !== 'number' || !Number.isFinite(volume)) return;
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.master && this.ctx && !this.muted) {
      this.master.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.05);
    }
  }

  setCategoryVolume(category: SoundCategory, volume: number): void {
    if (typeof volume !== 'number' || !Number.isFinite(volume) || !(category in this.categoryVolume)) return;
    const v = Math.max(0, Math.min(1, volume));
    this.categoryVolume[category] = v;
    const bus = this.buses.get(category);
    if (bus && this.ctx) bus.gain.setTargetAtTime(this.busLevel(category), this.ctx.currentTime, 0.05);
  }

  /** Low stimulation (Calm mode): quieter, shorter celebrations. */
  setLowStim(on: boolean): void {
    if (this.lowStim === on) return;
    this.lowStim = on;
    for (const cat of SOUND_CATEGORIES) this.setCategoryVolume(cat, this.categoryVolume[cat]);
  }

  /** A category bus's gain: its volume, scaled down for celebrations under low stimulation. */
  busLevel(category: SoundCategory): number {
    return this.categoryVolume[category] * (this.lowStim ? (CALM_CATEGORY_GAIN[category] ?? 1) : 1);
  }

  /** Low stimulation: a celebration fades out after CALM_CELEBRATION_S. */
  private trimCelebration(entry: SoundManifestEntry, voice: ActiveVoice): void {
    if (!this.lowStim || entry.category !== 'reward' || !this.ctx || entry.durationMs / 1000 <= CALM_CELEBRATION_S) return;
    const t = this.ctx.currentTime + CALM_CELEBRATION_S;
    for (const g of [voice.gain, voice.wet]) {
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0, t + 0.25);
    }
    voice.endsAt = Math.min(voice.endsAt, t + 0.3);
  }

  getCategoryVolume(category: SoundCategory): number {
    return this.categoryVolume[category];
  }

  /** Decode approved asset files ahead of time (procedural keys are free). */
  async preload(keys: readonly SoundEventKey[]): Promise<void> {
    await Promise.all(
      keys.map((k) => {
        const path = SOUND_MANIFEST[k]?.assetPath;
        return path ? this.loadBuffer(path) : Promise.resolve('missing' as const);
      }),
    );
  }

  private loadBuffer(path: string): Promise<AudioBuffer | 'missing'> {
    const cached = this.buffers.get(path);
    if (cached) return Promise.resolve(cached);
    const inflight = this.pending.get(path);
    if (inflight) return inflight;
    const p = (async () => {
      if (!this.ctx) return 'missing' as const;
      try {
        const res = await fetch(path);
        if (!res.ok) throw new Error(String(res.status));
        const buf = await this.ctx.decodeAudioData(await res.arrayBuffer());
        this.buffers.set(path, buf);
        return buf;
      } catch {
        this.buffers.set(path, 'missing');
        return 'missing' as const;
      } finally {
        this.pending.delete(path);
      }
    })();
    this.pending.set(path, p);
    return p;
  }

  private modeAllows(entry: SoundManifestEntry): boolean {
    if (entry.modeRestrictions === 'any') return true;
    return entry.modeRestrictions === this.mode;
  }

  play(eventKey: SoundEventKey, options: PlayOptions = {}): void {
    const entry = SOUND_MANIFEST[eventKey];
    if (!entry || this.muted) return;
    if (!this.modeAllows(entry)) return;
    if (this.categoryVolume[entry.category] <= 0) return;
    if (!this.ctx || this.ctx.state !== 'running') return; // pre-unlock: stay silent

    const nowMs = performance.now();
    const last = this.lastPlayed.get(eventKey);
    if (!options.force && last !== undefined && nowMs - last < entry.cooldownMs) return;
    this.lastPlayed.set(eventKey, nowMs);

    if (entry.synth === 'speak') {
      if (this.voiceEnabled && this.speak(entry.voiceLine ?? '')) return;
      if (entry.fallbackKey) this.play(entry.fallbackKey, { ...options, force: true });
      return;
    }

    if (entry.assetPath) {
      const buf = this.buffers.get(entry.assetPath);
      if (buf && buf !== 'missing') {
        this.playBuffer(entry, buf, options);
        return;
      }
      if (!buf) void this.loadBuffer(entry.assetPath);
      // fall through to procedural fallback while (or if) the file is unavailable
    }
    this.playSynth(entry, options);
  }

  private allocateVoice(entry: SoundManifestEntry, durationS: number): ActiveVoice | null {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    this.voices = this.voices.filter((v) => v.endsAt > now);
    if (this.voices.length >= MAX_VOICES) {
      const victim = [...this.voices].sort((a, b) => a.priority - b.priority || a.endsAt - b.endsAt)[0];
      if (!victim || victim.priority > entry.priority) return null;
      this.fadeVoice(victim, 0.05);
      this.voices = this.voices.filter((v) => v !== victim);
    }
    const bus = this.buses.get(entry.category)!;
    const gain = ctx.createGain();
    gain.gain.value = entry.defaultGain;
    gain.connect(bus);
    const wet = ctx.createGain();
    wet.gain.value = entry.defaultGain;
    wet.connect(this.reverbIn!);
    const voice: ActiveVoice = { key: entry.eventKey, gain, wet, endsAt: now + durationS + 0.4, priority: entry.priority };
    this.voices.push(voice);
    window.setTimeout(
      () => {
        gain.disconnect();
        wet.disconnect();
      },
      (durationS + 3) * 1000,
    );
    return voice;
  }

  private playSynth(entry: SoundManifestEntry, options: PlayOptions) {
    const recipe = RECIPES[entry.synth];
    if (!recipe || !this.ctx || !this.noiseBuf) return;
    const voice = this.allocateVoice(entry, entry.durationMs / 1000 + 0.5);
    if (!voice) return;
    const vol = options.volume ?? 1;
    voice.gain.gain.value *= vol;
    voice.wet.gain.value *= vol;
    const synth: SynthVoice = {
      ctx: this.ctx,
      out: voice.gain,
      wet: voice.wet,
      noise: this.noiseBuf,
      rand: this.rng,
      pitch: options.pitch ?? 1 + (this.rng() - 0.5) * 0.05,
      ...(options.note !== undefined ? { note: options.note } : {}),
    };
    try {
      recipe(synth, this.ctx.currentTime + 0.005);
    } catch (err) {
      console.warn('[sound] synth failed', entry.eventKey, err);
    }
    this.trimCelebration(entry, voice);
  }

  private playBuffer(entry: SoundManifestEntry, buf: AudioBuffer, options: PlayOptions) {
    if (!this.ctx) return;
    const voice = this.allocateVoice(entry, buf.duration);
    if (!voice) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = entry.loop;
    src.playbackRate.value = options.pitch ?? 1;
    voice.gain.gain.value *= options.volume ?? 1;
    src.connect(voice.gain);
    src.start();
    this.trimCelebration(entry, voice);
  }

  private fadeVoice(v: ActiveVoice, seconds: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const g of [v.gain, v.wet]) {
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0, t + seconds);
    }
  }

  stop(eventKey: SoundEventKey): void {
    for (const v of this.voices.filter((x) => x.key === eventKey)) this.fadeVoice(v, 0.08);
    this.voices = this.voices.filter((x) => x.key !== eventKey);
    if (SOUND_MANIFEST[eventKey]?.category === 'voice' && typeof speechSynthesis !== 'undefined') {
      speechSynthesis.cancel();
    }
  }

  stopAll(): void {
    for (const v of this.voices) this.fadeVoice(v, 0.08);
    this.voices = [];
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
    this.stopAmbientInternal();
  }

  // ---------- Ambient ----------
  setAmbientEnabled(enabled: boolean): void {
    this.ambientWanted = enabled;
    if (enabled && !this.ambientPausedByUser) this.startAmbient();
    else this.stopAmbientInternal();
  }

  pauseAmbient(): void {
    this.ambientPausedByUser = true;
    this.stopAmbientInternal();
  }

  resumeAmbient(): void {
    this.ambientPausedByUser = false;
    if (this.ambientWanted) this.startAmbient();
  }

  setDayPart(part: DayPart): void {
    this.dayPart = part;
    this.ambient.setDayPart(part);
  }

  private startAmbient() {
    if (!this.ctx || this.ctx.state !== 'running' || this.mode === 'toddler') return;
    if (this.ambient.isRunning) return;
    this.ambient.setDayPart(this.dayPart);
    this.ambient.start({
      ctx: this.ctx,
      bus: this.buses.get('ambient')!,
      reverb: this.reverbIn!,
      noise: this.noiseBuf!,
    });
  }

  private stopAmbientInternal() {
    this.ambient.stop();
  }

  /**
   * flavor pass (watch): what Watch mode's soft bed plays through (features/watch/watchSound.ts): the ambient bus (so
   * volume, mute and ducking apply), the reverb and the noise. Null unless audio is running, not muted, and the
   * person's "Ambient garden" is on.
   */
  ambientBed(): { ctx: AudioContext; bus: AudioNode; reverb: AudioNode; noise: AudioBuffer } | null {
    const bus = this.buses.get('ambient');
    if (!this.ctx || this.ctx.state !== 'running' || this.muted || !this.ambientWanted || this.ambientPausedByUser) return null;
    if (!bus || !this.reverbIn || !this.noiseBuf || this.mode !== 'adult' || this.categoryVolume.ambient <= 0) return null;
    return { ctx: this.ctx, bus, reverb: this.reverbIn, noise: this.noiseBuf };
  }

  /** Duck the ambient bus (e.g. under speech). */
  duck(amount: number, seconds = 0.25): void {
    const bus = this.buses.get('ambient');
    if (!bus || !this.ctx) return;
    bus.gain.setTargetAtTime(this.categoryVolume.ambient * amount, this.ctx.currentTime, seconds / 3);
  }

  // ---------- Voice (on-device speech only) ----------
  /**
   * Speaks with an on-device voice. Network-backed voices are skipped so no
   * text leaves the device (required for Little Sprouts). Returns false when
   * no local voice exists, so callers can fall back to a chime.
   */
  speak(text: string, { rate = 0.95, pitch = 1.08 } = {}): boolean {
    if (!text || typeof speechSynthesis === 'undefined' || this.muted) return false;
    const voices = speechSynthesis.getVoices().filter((v) => v.localService && v.lang.toLowerCase().startsWith('en'));
    const preferred =
      voices.find((v) => /samantha|karen|moira|serena|female|zira|aria/i.test(v.name)) ?? voices[0] ?? null;
    if (!preferred) return false;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.voice = preferred;
    u.rate = rate;
    u.pitch = pitch;
    u.volume = Math.min(1, this.masterVolume * this.categoryVolume.voice);
    u.onstart = () => this.duck(0.35);
    u.onend = () => this.duck(1);
    u.onerror = () => this.duck(1);
    speechSynthesis.speak(u);
    return true;
  }
}

export const sound = new SoundEngine();
