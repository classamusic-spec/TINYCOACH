/**
 * The introductions' words (flavor pass, shell). Interface copy, not Mallow's voice: plain and literal, it says what
 * appeared and where, with a verb on every button. Loaded with the notes (IntroNotes.tsx), never with the app.
 * Trips' places are named by the explore track: these words only say that exploring exists.
 */
import type { SpotMark } from './spotlight';
import type { UnlockKey } from './unlocks';

/** Each part's short name in a note ("New: the Island tab, exploring and Watch."). */
export const NEW_NAMES: Readonly<Record<UnlockKey, string>> = {
  island: 'the Island tab',
  trips: 'exploring',
  watch: 'Watch',
  week: 'Week in bloom',
  quests: 'bonus quests',
  wardrobe: 'the wardrobe',
};

/** "Show me": where each part is and what it does (a spotlight on it). The order is the screen's, top to bottom. */
export function introMarks(keys: readonly UnlockKey[], pet: string): SpotMark[] {
  const all: Record<UnlockKey, SpotMark> = {
    watch: { target: 'tc-watch-button', title: 'Watch', body: `Watch hides the buttons, so you can just watch ${pet} on the island.` },
    week: {
      target: '[data-testid="week-strip"]',
      title: 'Week in bloom',
      body: 'A flower here for each day you show up this week. A new week starts with a short look back.',
    },
    trips: { target: 'tc-sunbeam', title: 'Exploring', body: `${pet} can explore the island now. Your first step of the day packs its bag.` },
    quests: {
      target: 'tc-bonus-quests',
      title: 'Bonus quests',
      body: 'Three optional one-minute extras at the end of Today. Skipping them changes nothing.',
    },
    island: { target: 'tc-nav-island', title: 'The Island tab', body: 'Your island’s journal. A page appears there once it has something in it.' },
    wardrobe: { target: 'tc-nav-island', title: 'The wardrobe', body: `It’s in the Island tab. The Dewdrops from your steps buy hats for ${pet}.` },
  };
  const order: UnlockKey[] = ['watch', 'week', 'trips', 'quests', 'island', 'wardrobe'];
  return order.filter((k) => keys.includes(k)).map((k) => all[k]);
}

/** "a", "a and b", "a, b and c". */
function list(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

export const INTRO_COPY = {
  /** The note for parts that appeared together. */
  newThings: (keys: readonly UnlockKey[]) => {
    const names = (['island', 'trips', 'watch', 'week', 'quests', 'wardrobe'] as const).filter((k) => keys.includes(k)).map((k) => NEW_NAMES[k]);
    const text = `New: ${list(names)}.`;
    return text.charAt(0).toUpperCase() + text.slice(1);
  },
  showMe: 'Show me',
  ok: 'OK',
  /** A garden from before this version, once. */
  moved: 'The Garden is now the Island. The demo coach is in Settings → Help.',
} as const;
