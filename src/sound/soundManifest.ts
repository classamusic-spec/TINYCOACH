/**
 * Canonical audio manifest. One entry per SoundEventKey.
 *
 * `assetPath` is null until an approved generated/recorded clip exists; the
 * engine then plays the procedural `synth` recipe (labeled as a development
 * fallback in Settings → Sound). When ElevenLabs assets are approved, set
 * `assetPath` and `provenance` — no call sites change.
 */
import type { SoundCategory, SoundEventKey } from './soundEvents';

export type ModeRestriction = 'any' | 'adult' | 'toddler';

export interface SoundManifestEntry {
  eventKey: SoundEventKey;
  category: SoundCategory;
  assetPath: string | null;
  durationMs: number;
  defaultGain: number;
  cooldownMs: number;
  /** Higher wins when the polyphony limit is reached. */
  priority: number;
  loop: boolean;
  modeRestrictions: ModeRestriction;
  fallbackKey: SoundEventKey | null;
  /** Procedural recipe id in audioFallbacks.ts. */
  synth: string;
  /** For voice keys: the exact approved line (TTS script / caption). */
  voiceLine?: string;
  /** Prompt used for the ElevenLabs batch manifest (scripts/sound-pack.ts). */
  generationPrompt: string;
  provenance: 'procedural-dev-fallback' | 'elevenlabs' | 'recorded' | 'licensed';
  approved: boolean;
}

type Row = Omit<SoundManifestEntry, 'eventKey' | 'assetPath' | 'provenance' | 'approved' | 'loop'> & {
  loop?: boolean;
};

const R = (
  category: SoundCategory,
  synth: string,
  durationMs: number,
  generationPrompt: string,
  extra: Partial<Row> = {},
): Row => ({
  category,
  synth,
  durationMs,
  defaultGain: 0.7,
  cooldownMs: 60,
  priority: 2,
  modeRestrictions: 'any',
  fallbackKey: null,
  generationPrompt,
  ...extra,
});

const ROWS: Record<SoundEventKey, Row> = {
  // ---------- V5 ----------
  ui_tap_soft: R('ui', 'tapSoft', 150, 'soft rounded tactile UI tap, wooden marimba click, cozy, very short', {
    defaultGain: 0.45,
    cooldownMs: 40,
    priority: 1,
  }),
  ui_tap_confirm: R('ui', 'tapConfirm', 280, 'gentle two-note confirm chime, warm marimba, cozy mobile game', {
    defaultGain: 0.55,
  }),
  reward_confetti_pop: R('reward', 'confettiPop', 700, 'soft confetti pop with sparkly glitter tail, cozy and quiet', {
    priority: 4,
  }),
  pet_happy_chime: R('pet', 'happyChime', 600, 'cute rising two-note bell chime, happy plant creature', { priority: 3 }),
  pet_giggle_soft: R('pet', 'giggle', 550, 'tiny soft creature giggle trill, non-verbal, adorable, not human', {
    priority: 3,
    cooldownMs: 300,
  }),
  xp_orb_collect: R('reward', 'orbCollect', 400, 'magical orb collect blip, bright sparkle, very soft', {
    defaultGain: 0.5,
    cooldownMs: 50,
  }),
  evolution_levelup_chime: R('reward', 'evolutionChime', 1500, 'lush magical evolution fanfare, bells and warm pad, wonder, not loud', {
    priority: 9,
    cooldownMs: 3000,
    defaultGain: 0.8,
  }),
  ambient_soft_chime: R('ambient', 'windChime', 3000, 'distant garden wind chime, airy, sparse', {
    defaultGain: 0.35,
    cooldownMs: 4000,
    priority: 0,
  }),
  ambient_sleep_soft: R('ambient', 'sleepPad', 3200, 'soft lullaby pad, sleepy night garden, warm low tones', {
    defaultGain: 0.35,
    cooldownMs: 4000,
    priority: 0,
  }),
  mood_soft_downbeat: R('ui', 'moodSoft', 900, 'gentle supportive two-note tone, warm, reassuring, not sad', {
    defaultGain: 0.5,
  }),
  toddler_big_tap: R('toddler', 'toddlerTap', 300, 'big round friendly bubble tap for toddlers, soft and safe', {
    modeRestrictions: 'toddler',
    defaultGain: 0.55,
    cooldownMs: 80,
  }),
  toddler_big_celebrate: R('toddler', 'toddlerCelebrate', 1200, 'gentle toddler celebration, soft bells and pop, joyful, never loud', {
    modeRestrictions: 'toddler',
    priority: 6,
  }),
  coach_voice_greeting: R('voice', 'speak', 2500, 'warm friendly coach voice', {
    modeRestrictions: 'adult',
    voiceLine: 'Hi there. Ready for one small step?',
    fallbackKey: 'success_soft_chime',
  }),
  coach_voice_encourage: R('voice', 'speak', 2500, 'warm friendly coach voice', {
    modeRestrictions: 'adult',
    voiceLine: 'That counts. Small steps add up.',
    fallbackKey: 'success_soft_chime',
  }),
  coach_voice_goodnight: R('voice', 'speak', 2500, 'warm friendly coach voice, sleepy', {
    modeRestrictions: 'adult',
    voiceLine: 'Rest well. Tomorrow is a fresh little start.',
    fallbackKey: 'ambient_sleep_soft',
  }),
  notif_daily_checkin: R('notification', 'notifSoft', 700, 'soft notification chime, friendly, unobtrusive', {
    modeRestrictions: 'adult',
  }),
  notif_pet_miss_you: R('notification', 'notifSoft', 700, 'soft neutral notification chime', {
    modeRestrictions: 'adult',
  }),
  notif_streak_warning: R('notification', 'notifSoft', 700, 'soft neutral notification chime, no urgency', {
    modeRestrictions: 'adult',
  }),

  // ---------- V6 ----------
  success_soft_chime: R('reward', 'successChime', 600, 'soft success chime, two bells, warm'),
  ui_back_soft: R('ui', 'tapBack', 200, 'soft descending UI tap', { defaultGain: 0.4, priority: 1 }),
  ui_toggle_on: R('ui', 'toggleOn', 160, 'tiny upward toggle blip', { defaultGain: 0.4, priority: 1 }),
  ui_toggle_off: R('ui', 'toggleOff', 160, 'tiny downward toggle blip', { defaultGain: 0.4, priority: 1 }),
  ui_error_gentle: R('ui', 'errorGentle', 400, 'gentle muted two-note hint, not alarming', { defaultGain: 0.4 }),
  habit_complete: R('reward', 'habitComplete', 800, 'satisfying habit complete chime, sparkly bell arpeggio, cozy', {
    priority: 5,
    cooldownMs: 120,
  }),
  habit_undo: R('ui', 'habitUndo', 300, 'soft rewind blip, neutral', { defaultGain: 0.4 }),
  focus_start: R('ui', 'singingBowl', 2600, 'soft singing bowl start tone, calm focus'),
  focus_complete: R('reward', 'focusComplete', 1800, 'calm singing bowl with gentle rising bells, accomplished', {
    priority: 6,
  }),
  break_start: R('ui', 'breakChime', 900, 'airy soft break chime'),
  pet_water: R('pet', 'water', 1100, 'gentle watering can droplets on leaves, soft splashes', { priority: 3 }),
  pet_sunlight: R('pet', 'sunlight', 1300, 'warm sunlight shimmer, soft magical pad swell', { priority: 3 }),
  pet_leaf_rustle: R('pet', 'rustle', 500, 'tiny leaf rustle, soft', { defaultGain: 0.4, cooldownMs: 200 }),
  pet_sleep: R('pet', 'sleep', 1500, 'sleepy descending lullaby bells', { priority: 3 }),
  pet_wake: R('pet', 'wake', 1000, 'cheerful waking chirp and rising bells', { priority: 3 }),
  garden_unlock: R('reward', 'gardenUnlock', 900, 'garden item unlock, bright bells, soft pop', { priority: 5 }),
  achievement_unlock: R('reward', 'achievement', 1100, 'achievement unlock, warm fanfare bells, gentle', { priority: 6 }),
  reward_star_collect: R('reward', 'starCollect', 500, 'twinkly star collect, two high bells', { cooldownMs: 80 }),
  toddler_water_splash: R('toddler', 'water', 900, 'soft toddler water splash, gentle droplets', {
    modeRestrictions: 'toddler',
  }),
  toddler_shape_match: R('toddler', 'shapeMatch', 600, 'toddler shape fits, soft boing and bell', {
    modeRestrictions: 'toddler',
  }),
  toddler_color_match: R('toddler', 'colorMatch', 600, 'toddler color match, two happy bells', {
    modeRestrictions: 'toddler',
  }),
  toddler_bubble_pop: R('toddler', 'bubblePop', 220, 'soft bubble pop, round and tiny', {
    modeRestrictions: 'toddler',
    cooldownMs: 30,
    defaultGain: 0.5,
  }),
  toddler_count_success: R('toddler', 'countSuccess', 700, 'counting success chime, gentle', {
    modeRestrictions: 'toddler',
  }),
  toddler_memory_match: R('toddler', 'memoryMatch', 700, 'memory pair match, harmonious bells', {
    modeRestrictions: 'toddler',
  }),
  toddler_clean_up: R('toddler', 'cleanUp', 700, 'toy goes in basket, soft whoosh and plop', {
    modeRestrictions: 'toddler',
  }),
  toddler_activity_complete: R('toddler', 'toddlerCelebrate', 1300, 'toddler activity complete, soft cheerful bells', {
    modeRestrictions: 'toddler',
    priority: 6,
  }),
  toddler_animal_bird: R('toddler', 'bird', 900, 'soft songbird chirp, gentle', { modeRestrictions: 'toddler' }),
  toddler_animal_cat: R('toddler', 'cat', 900, 'soft friendly kitten meow, quiet', { modeRestrictions: 'toddler' }),
  toddler_animal_dog: R('toddler', 'dog', 700, 'soft friendly puppy woof, quiet', { modeRestrictions: 'toddler' }),
  toddler_animal_frog: R('toddler', 'frog', 700, 'soft cartoon frog ribbit, quiet', { modeRestrictions: 'toddler' }),
  toddler_music_note: R('toddler', 'musicNote', 900, 'single soft music box note', {
    modeRestrictions: 'toddler',
    cooldownMs: 30,
  }),
  toddler_voice_welcome: R('voice', 'speak', 2500, 'warm gentle narrator for toddlers', {
    modeRestrictions: 'toddler',
    voiceLine: 'Hello, little sprout! Let’s play.',
    fallbackKey: 'toddler_big_tap',
  }),
  toddler_voice_try_again: R('voice', 'speak', 2000, 'warm gentle narrator for toddlers', {
    modeRestrictions: 'toddler',
    voiceLine: 'Let’s try that together!',
    fallbackKey: 'toddler_big_tap',
  }),
  toddler_voice_great_job: R('voice', 'speak', 2000, 'warm gentle narrator for toddlers', {
    modeRestrictions: 'toddler',
    voiceLine: 'Great job!',
    fallbackKey: 'toddler_big_celebrate',
  }),
  toddler_voice_goodbye: R('voice', 'speak', 2500, 'warm gentle narrator for toddlers', {
    modeRestrictions: 'toddler',
    voiceLine: 'Bye bye! See you soon.',
    fallbackKey: 'toddler_big_tap',
  }),
  coach_voice_small_step: R('voice', 'speak', 2500, 'warm friendly coach voice', {
    modeRestrictions: 'adult',
    voiceLine: 'Just one small step. That’s all.',
    fallbackKey: 'success_soft_chime',
  }),
  coach_voice_focus: R('voice', 'speak', 2500, 'warm friendly coach voice', {
    modeRestrictions: 'adult',
    voiceLine: 'Let’s focus together for a little while.',
    fallbackKey: 'focus_start',
  }),
  coach_voice_rest: R('voice', 'speak', 2500, 'warm friendly coach voice', {
    modeRestrictions: 'adult',
    voiceLine: 'Rest counts too.',
    fallbackKey: 'break_start',
  }),
  coach_voice_welcome_back: R('voice', 'speak', 2500, 'warm friendly coach voice', {
    modeRestrictions: 'adult',
    voiceLine: 'Welcome back. Happy to see you.',
    fallbackKey: 'success_soft_chime',
  }),

  // ---------- V7 ----------
  evolution_charge: R('reward', 'evolutionCharge', 2200, 'magical energy gathering, rising shimmer, soft wonder', {
    priority: 8,
    cooldownMs: 3000,
  }),
  pet_hatch: R('pet', 'hatch', 1400, 'seed pod cracks open, soft crack then magical pop and bells', {
    priority: 8,
    cooldownMs: 2000,
  }),
  level_up_soft: R('reward', 'levelUp', 900, 'soft level up bells, bright', { priority: 6 }),
  sunbeam_full: R('reward', 'sunbeam', 1400, 'warm golden sunbeam swell, major chord, gentle', { priority: 6 }),

  // ---------- V8 (care batch: feeding) ----------
  pet_snack_toss: R('pet', 'snackToss', 400, 'soft airy whoosh of a tiny snack tossed in an arc, gentle, cozy', {
    defaultGain: 0.5,
    cooldownMs: 300,
  }),
  pet_munch: R('pet', 'munch', 250, 'tiny soft crunchy nibble of a little plant creature eating a cookie, cute, quiet', {
    defaultGain: 0.55,
    cooldownMs: 120,
  }),
  pet_gulp: R('pet', 'gulp', 260, 'tiny cute gulp, soft descending boop, satisfied', { defaultGain: 0.5, cooldownMs: 200 }),
  // ---------- V9 (moment batch: the tiny-step moment) ----------
  plant_grow: R('reward', 'plantGrow', 600, 'a little plant grows: a soft rising wooden bloop, a gentle leaf rustle and one quiet bell, cozy', {
    defaultGain: 0.55,
    cooldownMs: 250,
  }),
};

export const SOUND_MANIFEST: Record<SoundEventKey, SoundManifestEntry> = Object.fromEntries(
  (Object.entries(ROWS) as [SoundEventKey, Row][]).map(([eventKey, row]) => [
    eventKey,
    {
      eventKey,
      assetPath: null,
      provenance: 'procedural-dev-fallback',
      approved: false,
      loop: false,
      ...row,
    } satisfies SoundManifestEntry,
  ]),
) as Record<SoundEventKey, SoundManifestEntry>;

/** ElevenLabs batch manifest (owner-approved generation only — never at runtime). */
export function elevenLabsBatchManifest() {
  return Object.values(SOUND_MANIFEST).map((e) => ({
    eventKey: e.eventKey,
    kind: e.category === 'voice' ? 'tts' : 'sfx',
    prompt: e.category === 'voice' ? e.voiceLine : e.generationPrompt,
    durationSeconds: Math.max(0.5, Math.round((e.durationMs / 1000) * 10) / 10),
    loop: e.loop,
    category: e.category,
    modeRestrictions: e.modeRestrictions,
    targetPath: `public/sounds/${e.category}/${e.eventKey}.v1.mp3`,
  }));
}
