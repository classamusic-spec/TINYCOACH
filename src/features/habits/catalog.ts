import type { HabitCategory, HabitInput, TimeOfDay } from '@/stores/habitStore';
import type { HabitSize } from '@/game/rules/economy';

export interface HabitTemplate {
  id: string;
  title: string;
  emoji: string;
  category: HabitCategory;
  size: HabitSize;
  timeOfDay: TimeOfDay;
  lowEnergy: string;
  steps?: string[];
}

export const CATEGORY_META: Record<HabitCategory, { label: string; emoji: string; color: string }> = {
  hydration: { label: 'Hydration', emoji: '💧', color: '#8FD0F0' },
  organization: { label: 'Organization', emoji: '🗂️', color: '#C9B8F2' },
  movement: { label: 'Movement', emoji: '🤸', color: '#F7B9A4' },
  mindfulness: { label: 'Mindfulness', emoji: '🫧', color: '#B8E0D2' },
  household: { label: 'Household', emoji: '🧺', color: '#F5D78E' },
  learning: { label: 'Learning', emoji: '📖', color: '#A9C8F5' },
  'personal-care': { label: 'Personal care', emoji: '🛁', color: '#F3B8D0' },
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

export const HABIT_TEMPLATES: HabitTemplate[] = [
  { id: 't-water', title: 'Drink a glass of water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', lowEnergy: 'Take one sip' },
  { id: 't-bed', title: 'Make the bed', emoji: '🛏️', category: 'household', size: 'small', timeOfDay: 'morning', lowEnergy: 'Straighten the pillow' },
  { id: 't-stretch', title: 'Stretch for 2 minutes', emoji: '🤸', category: 'movement', size: 'small', timeOfDay: 'morning', lowEnergy: 'One big reach to the sky' },
  { id: 't-outside', title: 'Step outside', emoji: '🌤️', category: 'movement', size: 'small', timeOfDay: 'afternoon', lowEnergy: 'Open a window' },
  { id: 't-breathe', title: 'Three slow breaths', emoji: '🫧', category: 'mindfulness', size: 'tiny', timeOfDay: 'anytime', lowEnergy: 'One slow breath' },
  { id: 't-tidy', title: 'Tidy one surface', emoji: '🧺', category: 'household', size: 'small', timeOfDay: 'evening', lowEnergy: 'Put away one item', steps: ['Clear what doesn’t belong', 'Wipe it down', 'Put one nice thing back'] },
  { id: 't-read', title: 'Read 5 pages', emoji: '📖', category: 'learning', size: 'small', timeOfDay: 'evening', lowEnergy: 'Read one paragraph' },
  { id: 't-teeth', title: 'Brush teeth', emoji: '🪥', category: 'personal-care', size: 'tiny', timeOfDay: 'evening', lowEnergy: 'Rinse with water' },
  { id: 't-walk', title: '10-minute walk', emoji: '🚶', category: 'movement', size: 'big', timeOfDay: 'afternoon', lowEnergy: 'Walk to the end of the hall' },
  { id: 't-inbox', title: 'Clear 5 emails', emoji: '📬', category: 'organization', size: 'small', timeOfDay: 'afternoon', lowEnergy: 'Open the inbox' },
  { id: 't-plan', title: 'Plan tomorrow’s top 3', emoji: '🗒️', category: 'organization', size: 'small', timeOfDay: 'evening', lowEnergy: 'Write just one thing' },
  { id: 't-room', title: 'Clean my room', emoji: '🧹', category: 'household', size: 'big', timeOfDay: 'anytime', lowEnergy: 'Collect any trash', steps: ['Put clothes away', 'Clear one surface', 'Collect trash'] },
];

export function templateToInput(t: HabitTemplate): HabitInput {
  return {
    title: t.title,
    emoji: t.emoji,
    category: t.category,
    size: t.size,
    timeOfDay: t.timeOfDay,
    schedule: { kind: 'daily' },
    lowEnergy: t.lowEnergy,
    steps: t.steps ?? [],
  };
}
