/**
 * Care batch: the words of the snack tray, the little meal and the Snack book.
 *
 * Mallow's lines (the snack lines and the favorites) are in its own voice (docs/design/VOICE.md): what the snack is
 * and how it tastes, exactly, in 56 characters or fewer. The tray's and the book's copy (`FEED_COPY`) is interface
 * copy: literal and short (say exactly what happens; a verb on every button). Typographic apostrophes; never guilt,
 * loss, urgency, odds or a countdown, and nothing is ever disliked (tests/unit/care-feed.test.ts and
 * tests/unit/voice-lint.test.ts check every line). `name` is the companion's name. Loads with the tray (lazy).
 */
import type { SnackId } from '@/game/rules/snacks';

/** What the companion says after each snack (one line each, about that snack). */
export const SNACK_LINES: Readonly<Record<SnackId, string>> = {
  'dew-drops': 'Dew drops. Cold and round.',
  'sun-cookie': 'A sun cookie. It is warm in the middle.',
  berry: 'A berry. Sweet, and a bit sour at the end.',
  'honey-drop': 'A honey drop. Some of it is on my leaf now.',
  'seed-cake': 'Seed cake. Crunchy on top, soft inside.',
  'nectar-tea': 'Nectar tea. Warm, and it smells like flowers.',
  'mint-leaf': 'A mint leaf. My mouth feels cold now.',
  'pollen-puff': 'A pollen puff. It made me sneeze once.',
  'clover-bun': 'A clover bun. Soft, and a bit green.',
  'petal-crisp': 'A petal crisp. Crunch, then gone.',
  'rain-soup': 'Rain soup. It tastes like the greenhouse.',
  'pea-pod': 'A pea pod. Five peas. I counted.',
  'apple-slice': 'An apple slice. Crunchy and wet.',
  blueberry: 'A blueberry. Small, round, very blue.',
  'carrot-stick': 'A carrot stick. It snaps when I bite it.',
  'moss-muffin': 'A moss muffin. Soft like the moss by the pond.',
  'lemon-fizz': 'Lemon fizz. The bubbles tickle my nose.',
  'cloud-bread': 'Cloud bread. It is very light. Like a cloud.',
  'rose-jelly': 'Rose jelly. It wobbles, then I eat it.',
  'oat-cookie': 'An oat cookie. There are crumbs on my leaves.',
  strawberry: 'A spring strawberry. The seeds are on the outside.',
  'melon-slice': 'A summer melon slice. It drips. I like it.',
  'acorn-cookie': 'An acorn cookie. It tastes like autumn.',
  'warm-cocoa': 'Warm cocoa. Warm all the way down.',
};

/** The first time a favorite is eaten (said once per favorite). Kept word for word: it states the fact. */
export const FAVORITE_FOUND_LINE = 'This is one of my favorites!';

/** A favorite again (already found). */
export const FAVORITE_AGAIN_LINES: readonly string[] = [
  'One of my favorites. I knew it right away.',
  'My favorite. I ate it slowly to make it last.',
  'You picked a favorite. Thank you.',
];

export const FEED_COPY = {
  // The tray (anchored to the care dock)
  trayTitle: (name: string) => `A snack for ${name}`,
  trayAsleep: (name: string) => `${name} is asleep. A snack wakes ${name} up gently.`,
  give: (name: string, give: string) => `Give ${name} ${give}`,
  choice: (name: string) => `${name}’s choice`,
  choiceLabel: (name: string) => `Let ${name} choose a snack`,
  close: 'Close snacks',
  favoriteMark: 'Favorite',
  // A favorite found (a toast after the line)
  foundTitle: (name: string, snack: string) => `${name}’s favorite: ${snack}`,
  foundBody: 'Saved in the Snack book, in your Island journal.',
  // The Snack book (Garden → Keepsakes)
  bookTitle: 'Snack book',
  bookCount: (tried: number, total: number) => `${tried} of ${total}`,
  bookCountLabel: (tried: number, total: number) => `${tried} of ${total} snacks tried`,
  bookEmpty: (name: string) => `Snacks ${name} tries show up here. Tap Feed on Home to give ${name} one.`,
  bookIntro: (name: string) => `Every snack ${name} has tried, with the day. Hearts are ${name}’s favorites.`,
  bookFavorites: (found: number) => (found === 1 ? '1 favorite found' : `${found} favorites found`),
  bookSeasonal: 'Seasonal snacks show up in their own season.',
  tried: (day: string) => `First tried ${day}`,
  notTried: 'Not tried yet',
  favoriteLabel: 'One of the favorites',
} as const;

/** Every line and bit of copy above (templates filled in), for copy checks. */
export function allCareCopy(name = 'Mallow'): string[] {
  const c = FEED_COPY;
  return [
    ...Object.values(SNACK_LINES),
    FAVORITE_FOUND_LINE,
    ...FAVORITE_AGAIN_LINES,
    c.trayTitle(name),
    c.trayAsleep(name),
    c.give(name, 'dew drops'),
    c.choice(name),
    c.choiceLabel(name),
    c.close,
    c.favoriteMark,
    c.foundTitle(name, 'Dew drops'),
    c.foundBody,
    c.bookTitle,
    c.bookCountLabel(3, 24),
    c.bookEmpty(name),
    c.bookIntro(name),
    c.bookFavorites(1),
    c.bookFavorites(2),
    c.bookSeasonal,
    c.tried('Dec 3'),
    c.notTried,
    c.favoriteLabel,
  ];
}
