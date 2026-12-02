/**
 * Bonus quests: 60 playful micro-quests, each about a minute or less (tasks batch, 2026-12-01). Literal words, one
 * clear action, nothing that needs anyone else to say yes. Every icon has a drawn habit sticker. Ids are permanent
 * (a done quest is saved as `quest:<day>:<id>` in the progress ledger).
 *
 * Only the Bonus quests card loads this (lazily), so the words never ride in the first load.
 */
export interface Quest {
  id: string;
  text: string;
  emoji: string;
}

export const QUESTS: readonly Quest[] = [
  { id: 'q-window', text: 'Look out a window for 30 seconds', emoji: '🪟' },
  { id: 'q-blue', text: 'Find something blue', emoji: '💧' },
  { id: 'q-big-stretch', text: 'Do one big stretch', emoji: '🤸' },
  { id: 'q-toes', text: 'Wiggle your toes for 10 seconds', emoji: '🧦' },
  { id: 'q-sips', text: 'Drink three sips of water', emoji: '💧' },
  { id: 'q-sounds', text: 'Name 3 sounds you can hear', emoji: '🎧' },
  { id: 'q-shoulders', text: 'Roll your shoulders 5 times', emoji: '🤸' },
  { id: 'q-hum', text: 'Hum one line of a song', emoji: '🎹' },
  { id: 'q-fuzzy', text: 'Find something fuzzy', emoji: '🧦' },
  { id: 'q-put-back', text: 'Put one thing back where it belongs', emoji: '🧺' },
  { id: 'q-trash', text: 'Throw away one piece of trash', emoji: '🗑️' },
  { id: 'q-plant', text: 'Check if a plant needs water', emoji: '🪴' },
  { id: 'q-warm-hands', text: 'Wash your hands with warm water', emoji: '🫧' },
  { id: 'q-one-word', text: 'Write one word about today', emoji: '✍️' },
  { id: 'q-star', text: 'Draw a tiny star', emoji: '⭐' },
  { id: 'q-round', text: 'Find something round', emoji: '🎯' },
  { id: 'q-kind', text: 'Say one kind thing to yourself', emoji: '💌' },
  { id: 'q-heart', text: 'Send a heart to someone', emoji: '💌' },
  { id: 'q-long-out', text: 'Breathe out slower than you breathe in', emoji: '🫧' },
  { id: 'q-shake', text: 'Shake out your hands for 10 seconds', emoji: '✨' },
  { id: 'q-dance', text: 'Dance for 10 seconds', emoji: '💃' },
  { id: 'q-photo', text: 'Look at a photo you like', emoji: '🌈' },
  { id: 'q-ceiling', text: 'Stand up and reach for the ceiling', emoji: '🧗' },
  { id: 'q-pat', text: 'Pat a pet or a soft cushion', emoji: '🐾' },
  { id: 'q-fruit', text: 'Eat one bite of fruit', emoji: '🍎' },
  { id: 'q-tabs', text: 'Close 3 tabs you don’t need', emoji: '💻' },
  { id: 'q-notification', text: 'Clear one notification', emoji: '📬' },
  { id: 'q-fold', text: 'Fold one thing', emoji: '👕' },
  { id: 'q-green', text: 'Look at something green for 20 seconds', emoji: '🌳' },
  { id: 'q-hand-chest', text: 'Rest a hand on your chest for 3 breaths', emoji: '🧘' },
  { id: 'q-colors', text: 'Spot 3 different colors around you', emoji: '🌈' },
  { id: 'q-daylight', text: 'Stand in daylight for a moment', emoji: '🌞' },
  { id: 'q-smiley', text: 'Draw a smiley face', emoji: '🎨' },
  { id: 'q-smell', text: 'Smell something nice', emoji: '🌸' },
  { id: 'q-yellow', text: 'Find something yellow', emoji: '🌞' },
  { id: 'q-squeeze', text: 'Squeeze your hands tight, then let go', emoji: '✨' },
  { id: 'q-one-foot', text: 'Stand on one foot for 10 seconds', emoji: '🤸' },
  { id: 'q-count', text: 'Count backwards from 10', emoji: '🧠' },
  { id: 'q-look-forward', text: 'Think of one thing you look forward to', emoji: '✨' },
  { id: 'q-cool-face', text: 'Splash cool water on your face', emoji: '💧' },
  { id: 'q-socks', text: 'Put on comfy socks', emoji: '🧦' },
  { id: 'q-charge', text: 'Plug in your phone to charge', emoji: '📞' },
  { id: 'q-glass', text: 'Put a glass of water nearby', emoji: '💧' },
  { id: 'q-did', text: 'Write one thing you did today', emoji: '🗒️' },
  { id: 'q-clouds', text: 'Look for a shape in the clouds', emoji: '🌤️' },
  { id: 'q-shrug', text: 'Lift your shoulders high, then drop them', emoji: '🤸' },
  { id: 'q-song', text: 'Play one song you like', emoji: '🎧' },
  { id: 'q-smile', text: 'Find something that makes you smile', emoji: '🌸' },
  { id: 'q-next-step', text: 'Write the next tiny step for one task', emoji: '🗒️' },
  { id: 'q-hand-cream', text: 'Put on some hand cream', emoji: '🧴' },
  { id: 'q-neck', text: 'Turn your head slowly left, then right', emoji: '🧘' },
  { id: 'q-feet', text: 'Press both feet flat on the floor', emoji: '🧎' },
  { id: 'q-desk', text: 'Move one thing off your desk', emoji: '🗂️' },
  { id: 'q-light', text: 'Turn off one light you don’t need', emoji: '🕯️' },
  { id: 'q-kettle', text: 'Fill the kettle', emoji: '🍵' },
  { id: 'q-thanks', text: 'Thank someone, out loud or in a text', emoji: '📞' },
  { id: 'q-pockets', text: 'Empty your pockets into one spot', emoji: '🔑' },
  { id: 'q-pillow', text: 'Fluff up one pillow', emoji: '🛏️' },
  { id: 'q-book-line', text: 'Open a book and read one line', emoji: '📖' },
  { id: 'q-far-near', text: 'Look at something far away, then close', emoji: '🪟' },
];

export const QUEST_IDS: readonly string[] = QUESTS.map((q) => q.id);

const BY_ID: ReadonlyMap<string, Quest> = new Map(QUESTS.map((q) => [q.id, q]));

export function questById(id: string): Quest | undefined {
  return BY_ID.get(id);
}

export function isQuestId(v: unknown): v is string {
  return typeof v === 'string' && BY_ID.has(v);
}
