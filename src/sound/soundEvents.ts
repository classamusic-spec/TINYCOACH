/**
 * Canonical sound event keys — the ONE definition shared by the front end,
 * (future) backend, database seed, and the ElevenLabs batch manifest.
 * V5 keys are preserved verbatim for compatibility (MASTER_SPEC §17).
 */

export const V5_SOUND_KEYS = [
  'ui_tap_soft',
  'ui_tap_confirm',
  'reward_confetti_pop',
  'pet_happy_chime',
  'pet_giggle_soft',
  'xp_orb_collect',
  'evolution_levelup_chime',
  'ambient_soft_chime',
  'ambient_sleep_soft',
  'mood_soft_downbeat',
  'toddler_big_tap',
  'toddler_big_celebrate',
  'coach_voice_greeting',
  'coach_voice_encourage',
  'coach_voice_goodnight',
  'notif_daily_checkin',
  'notif_pet_miss_you',
  'notif_streak_warning',
] as const;

export const V6_SOUND_KEYS = [
  'success_soft_chime',
  'ui_back_soft',
  'ui_toggle_on',
  'ui_toggle_off',
  'ui_error_gentle',
  'habit_complete',
  'habit_undo',
  'focus_start',
  'focus_complete',
  'break_start',
  'pet_water',
  'pet_sunlight',
  'pet_leaf_rustle',
  'pet_sleep',
  'pet_wake',
  'garden_unlock',
  'achievement_unlock',
  'reward_star_collect',
  'toddler_water_splash',
  'toddler_shape_match',
  'toddler_color_match',
  'toddler_bubble_pop',
  'toddler_count_success',
  'toddler_memory_match',
  'toddler_clean_up',
  'toddler_activity_complete',
  'toddler_animal_bird',
  'toddler_animal_cat',
  'toddler_animal_dog',
  'toddler_animal_frog',
  'toddler_music_note',
  'toddler_voice_welcome',
  'toddler_voice_try_again',
  'toddler_voice_great_job',
  'toddler_voice_goodbye',
  'coach_voice_small_step',
  'coach_voice_focus',
  'coach_voice_rest',
  'coach_voice_welcome_back',
] as const;

/** V7 (this build) additions — kept minimal and additive. */
export const V7_SOUND_KEYS = ['evolution_charge', 'pet_hatch', 'level_up_soft', 'sunbeam_full'] as const;

/** Care batch (feeding): a snack tossed to the companion, a soft munch per bite, a little gulp. Quiet and short. */
export const V8_SOUND_KEYS = ['pet_snack_toss', 'pet_munch', 'pet_gulp'] as const;

/** Moment batch: the tiny-step moment's soft growth sound, as the habit's plant grows. */
export const V9_SOUND_KEYS = ['plant_grow'] as const;

export const SOUND_EVENT_KEYS = [...V5_SOUND_KEYS, ...V6_SOUND_KEYS, ...V7_SOUND_KEYS, ...V8_SOUND_KEYS, ...V9_SOUND_KEYS] as const;

export type SoundEventKey = (typeof SOUND_EVENT_KEYS)[number];

export type SoundCategory = 'ui' | 'pet' | 'reward' | 'ambient' | 'voice' | 'toddler' | 'notification';

export const SOUND_CATEGORIES: readonly SoundCategory[] = [
  'ui',
  'pet',
  'reward',
  'ambient',
  'voice',
  'toddler',
  'notification',
];

export function isSoundEventKey(value: string): value is SoundEventKey {
  return (SOUND_EVENT_KEYS as readonly string[]).includes(value);
}
