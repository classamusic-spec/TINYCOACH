import type { HabitCategory, HabitInput, Schedule, TimeOfDay } from '@/stores/habitStore';
import type { HabitSize } from '@/game/rules/economy';

/**
 * A ready-made task in the library. The templates themselves (about 140, with their words) live in `library.ts`,
 * which only lazy screens import (onboarding, the add-habit library, the demo), so their text never rides in the
 * first load (tasks batch, 2026-12-01). This module stays small: it loads with Home (HabitRow reads the colours).
 */
export interface HabitTemplate {
  id: string;
  /** Literal, starts with a verb ("Put my keys in the bowl"). */
  title: string;
  /** Always one with a drawn sticker (design-system/stickers/habits.tsx). */
  emoji: string;
  category: HabitCategory;
  size: HabitSize;
  timeOfDay: TimeOfDay;
  /** About how long it takes, in minutes ("Evening · 2 min"). */
  minutes: number;
  /** The tiny version for a low-energy day. */
  lowEnergy: string;
  /** 2–4 short steps; the first one is tiny ("Open the dishwasher"). */
  steps: string[];
}

/** Display order: the editor's category chips and the library's shelves follow it. */
export const CATEGORY_META: Record<HabitCategory, { label: string; emoji: string; color: string }> = {
  hydration: { label: 'Hydration', emoji: '💧', color: '#8FD0F0' },
  nourish: { label: 'Food & meds', emoji: '🍎', color: '#F9C98F' },
  sensory: { label: 'Sensory & calm', emoji: '🎧', color: '#D7C6EE' },
  mindfulness: { label: 'Mindfulness', emoji: '🫧', color: '#B8E0D2' },
  rest: { label: 'Rest', emoji: '😴', color: '#B9C3E6' },
  movement: { label: 'Movement', emoji: '🤸', color: '#F7B9A4' },
  organization: { label: 'Organization', emoji: '🗂️', color: '#C9B8F2' },
  work: { label: 'Work & study', emoji: '💻', color: '#8FD3C9' },
  admin: { label: 'Money & admin', emoji: '📬', color: '#C3CBD6' },
  household: { label: 'Household', emoji: '🧺', color: '#F5D78E' },
  pets: { label: 'Pets', emoji: '🐾', color: '#DCC3A1' },
  'personal-care': { label: 'Personal care', emoji: '🛁', color: '#F3B8D0' },
  learning: { label: 'Learning', emoji: '📖', color: '#A9C8F5' },
  connection: { label: 'Connection', emoji: '💌', color: '#F6B3B9' },
  creative: { label: 'Creative', emoji: '🎨', color: '#E3E98C' },
  other: { label: 'Other', emoji: '🌱', color: '#BFE3A1' },
};

/**
 * The editor's icon picker, in order. Habits store the emoji string; every one of these has a drawn sticker
 * (src/design-system/stickers/habits.tsx), shown through <HabitIcon>.
 */
export const HABIT_ICON_GROUPS: readonly { label: string; emojis: readonly string[] }[] = [
  { label: 'Daily care', emojis: ['💧', '🪥', '🛁', '🧴', '💊', '🛏️', '😴', '🧘', '🫧', '🌞', '🍎', '🥗'] },
  { label: 'Home', emojis: ['🧺', '🧹', '🧽', '🍽️', '🪴', '🗑️', '👕', '🧦', '🛒', '🔑', '📦', '🪟'] },
  { label: 'Move', emojis: ['🤸', '🚶', '🏃', '🚴', '🏊', '🧗', '⚽', '🎾', '💃', '🏋️', '🧎', '🌳'] },
  { label: 'Mind & learn', emojis: ['📖', '✍️', '🗒️', '🎯', '🧠', '🎨', '🎹', '🎸', '🌍', '💻', '📬', '🗂️'] },
  { label: 'Joy', emojis: ['🌱', '🌸', '🌈', '⭐', '✨', '🍵', '☕', '🐾', '📞', '💌', '🎧', '🕯️'] },
];

/** A template as a new habit (daily unless a routine says otherwise, e.g. Sunday reset). */
export function templateToInput(t: HabitTemplate, over: { timeOfDay?: TimeOfDay; schedule?: Schedule } = {}): HabitInput {
  return {
    title: t.title,
    emoji: t.emoji,
    category: t.category,
    size: t.size,
    timeOfDay: over.timeOfDay ?? t.timeOfDay,
    schedule: over.schedule ?? { kind: 'daily' },
    lowEnergy: t.lowEnergy,
    steps: [...t.steps],
  };
}
