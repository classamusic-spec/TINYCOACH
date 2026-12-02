/**
 * Care batch: the words of the snack tray, the little meal and the Snack book.
 *
 * Literal and short (say exactly what happens; a verb on every button), warm, second person, typographic
 * apostrophes. Never guilt, loss, urgency, odds or a countdown, and nothing is ever disliked
 * (tests/unit/care-feed.test.ts checks every line). `name` is the companion's name. Loads with the tray (lazy).
 */
import type { SnackId } from '@/game/rules/snacks';

/** What the companion says after each snack (one line each, about that snack). */
export const SNACK_LINES: Readonly<Record<SnackId, string>> = {
  'dew-drops': 'Dew drops! Cool and sparkly.',
  'sun-cookie': 'A sun cookie. It tastes warm and golden.',
  berry: 'A berry! Sweet and juicy.',
  'honey-drop': 'A honey drop. So sweet and golden.',
  'seed-cake': 'Seed cake! Crunchy on top, soft inside.',
  'nectar-tea': 'Nectar tea. Warm and sweet.',
  'mint-leaf': 'A mint leaf. So fresh!',
  'pollen-puff': 'A pollen puff. Soft and sunny.',
  'clover-bun': 'A clover bun. Soft and green.',
  'petal-crisp': 'A petal crisp. Crunch!',
  'rain-soup': 'Rain soup. Fresh and cool.',
  'pea-pod': 'A pea pod! Pop, pop, pop.',
  'apple-slice': 'A crunchy apple slice. Thank you!',
  blueberry: 'A blueberry. Small and sweet.',
  'carrot-stick': 'A carrot stick. Crunch, crunch.',
  'moss-muffin': 'A moss muffin. Very soft.',
  'lemon-fizz': 'Lemon fizz! The bubbles tickle.',
  'cloud-bread': 'Cloud bread. Light and fluffy.',
  'rose-jelly': 'Rose jelly. Wobbly and sweet.',
  'oat-cookie': 'An oat cookie. Crumbly and good.',
  strawberry: 'A spring strawberry! So sweet.',
  'melon-slice': 'A summer melon slice. So juicy!',
  'acorn-cookie': 'An acorn cookie. A real autumn treat.',
  'warm-cocoa': 'Warm cocoa. Cozy all the way down.',
};

/** The first time a favorite is eaten (said once per favorite). */
export const FAVORITE_FOUND_LINE = 'This is one of my favorites!';

/** A favorite again (already found). */
export const FAVORITE_AGAIN_LINES: readonly string[] = ['My favorite! Thank you.', 'Yum, my favorite snack!', 'You remembered my favorite!'];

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
  foundBody: 'Saved in the Snack book, in Garden.',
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
