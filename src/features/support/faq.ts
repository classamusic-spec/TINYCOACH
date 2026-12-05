/**
 * Approved support knowledge base. Every answer must match the behavior of
 * THIS build (local-first, no accounts, no purchases, no chat and no AI).
 * Exported as provider-independent JSON for future agents. (b11) Billing
 * describes the one optional Supporter pack, paid once (no subscription),
 * which comes with the app; this preview has no purchases.
 */

export interface FaqItem {
  id: string;
  category: string;
  q: string;
  a: string;
  tags: string[];
}

export const FAQ: FaqItem[] = [
  // Getting started
  {
    id: 'start-what',
    category: 'Getting started',
    q: 'What is Mallow Days?',
    a: 'Mallow Days is a cozy habit companion. You check off small steps, and your botanical companion grows, evolves, and makes your floating garden bloom. There’s no shame and no punishment — missed days simply don’t count against you.',
    tags: ['about', 'what', 'app'],
  },
  {
    id: 'start-account',
    category: 'Getting started',
    q: 'Do I need an account or password?',
    a: 'Not in this preview. Everything is saved on this device only, so there is nothing to log in to. Account sign-in, password reset, and sync will arrive with the cloud version. Never share a password with anyone claiming to be support.',
    tags: ['login', 'sign in', 'password', 'account', 'reset', 'sync'],
  },
  {
    id: 'start-devices',
    category: 'Getting started',
    q: 'Can I use Mallow Days on two devices?',
    a: 'Not yet — progress lives in this browser’s local storage. You can export your data from Settings → Your data at any time.',
    tags: ['sync', 'devices', 'phone', 'tablet'],
  },
  // Habits
  {
    id: 'habits-add',
    category: 'Habits & routines',
    q: 'How do I add or edit a habit?',
    a: 'Open Habits and tap “New habit”, or tap any habit to edit it. You can set the time of day, schedule, size, a tiny version for low-energy days, and tiny steps.',
    tags: ['add', 'create', 'edit', 'habit'],
  },
  {
    id: 'habits-xp',
    category: 'Habits & routines',
    q: 'How much XP does a habit give?',
    a: 'Tiny habits give 5 XP, small habits 10 XP, and big habits 15 XP — once per day. Finishing every habit in a morning, afternoon, or evening routine adds a small bonus. Undoing a check-off removes its XP, so nothing can be double-counted.',
    tags: ['xp', 'points', 'reward', 'level'],
  },
  {
    id: 'habits-low-energy',
    category: 'Habits & routines',
    q: 'What is a tiny version?',
    a: 'Some days are heavy. Each habit can have a tiny version for low-energy days (like “take one sip” instead of “drink a glass of water”). It still counts for the day, for the tiny amount of XP.',
    tags: ['tiny version', 'low energy', 'tired', 'alternative', 'easier'],
  },
  {
    id: 'habits-missed',
    category: 'Habits & routines',
    q: 'What happens if I miss a day?',
    a: 'Nothing bad. There are no breakable streaks, no lost progress, and your companion never gets sad or sick. You can also mark a rest day — rest counts too.',
    tags: ['miss', 'streak', 'skip', 'rest day'],
  },
  {
    id: 'habits-day',
    category: 'Habits & routines',
    q: 'When does my day reset?',
    a: 'At midnight in your time zone by default. Night owls can move the day start (up to 6 AM) in Settings → Time.',
    tags: ['reset', 'midnight', 'time zone', 'day'],
  },
  // Focus
  {
    id: 'focus-how',
    category: 'Focus timer',
    q: 'How does the focus timer work?',
    a: 'Pick one task and a short duration (2, 5, 10, or 25 minutes, or your own). The timer keeps running even if you switch apps. You earn 1 XP per focused minute, up to 25 per session and 50 per day.',
    tags: ['focus', 'timer', 'pomodoro', 'minutes'],
  },
  {
    id: 'focus-early',
    category: 'Focus timer',
    q: 'What if I stop early?',
    a: 'Tap “I’m done”. If you focused for at least 2 minutes, those minutes still count. Progress over perfection.',
    tags: ['stop', 'early', 'cancel'],
  },
  // Companion
  {
    id: 'pet-evolve',
    category: 'Your companion',
    q: 'How does my companion evolve?',
    a: 'It hatches from a seed, then grows with the days you show up. Any day with at least one tiny step counts, and the count never resets or needs to be in a row: Budling after 3 days, Blossom after 30, Starbloom after 120, and Prism Guardian after 300. The last form takes about a year, so there is always something on the way. XP still raises your level and earns Dewdrops. Evolutions never go backwards.',
    tags: ['evolve', 'evolution', 'stage', 'grow', 'budling', 'blossom', 'starbloom', 'prism'],
  },
  {
    id: 'pet-islets',
    category: 'Your companion',
    q: 'What are islets?',
    a: 'Islets are little islands that drift close to yours and stay for good, each with a bridge. They come with the days you show up, at any form: the first after 60 days, then after 90, 155, 190, 225 and 255. Your journal’s Forms page says how many more days the next one needs.',
    tags: ['islet', 'islets', 'island', 'expansion', 'bridge', 'grow'],
  },
  {
    id: 'pet-seasons',
    category: 'Your companion',
    q: 'Do new things keep coming after the first months?',
    a: 'Yes. Each season brings its own set of postcards and a few small finds from your companion’s trips. Nothing seasonal expires: a set you didn’t finish stays in your deck and keeps arriving later. At the start of each month, a small card looks back at the month before on the island.',
    tags: ['season', 'seasonal', 'postcards', 'finds', 'recap', 'month', 'new'],
  },
  {
    id: 'pet-sad',
    category: 'Your companion',
    q: 'Will my companion get sad if I’m away?',
    a: 'Never. Its joy hearts gently settle to “content” and it’s always happy to see you. Caring for it (water, sunshine, pats) is just for fun.',
    tags: ['sad', 'away', 'hungry', 'care', 'joy'],
  },
  {
    id: 'pet-dewdrops',
    category: 'Your companion',
    q: 'What are Dewdrops?',
    a: 'Dewdrops are earned (never bought) by checking in. Spend them on hats, island pieces and new places, in the Island tab’s Wardrobe and Places. There are no random or paid rewards.',
    tags: ['dewdrops', 'currency', 'shop', 'garden'],
  },
  // Sound & accessibility
  {
    id: 'sound-off',
    category: 'Sound & accessibility',
    q: 'How do I turn sounds or music off?',
    a: 'Settings → Sound lets you mute everything, change the master volume, adjust each sound category, or turn off the ambient garden music.',
    tags: ['sound', 'mute', 'music', 'volume', 'audio'],
  },
  {
    id: 'a11y',
    category: 'Sound & accessibility',
    q: 'What accessibility options are there?',
    a: 'Dark mode, high contrast, larger text (up to 130%), reduced motion, haptics on/off, and full keyboard and screen-reader labels. Every sound also has a visual cue.',
    tags: ['accessibility', 'contrast', 'text size', 'motion', 'screen reader'],
  },
  {
    id: 'simplified',
    category: 'Sound & accessibility',
    q: 'What is Simplified mode?',
    a: 'A calmer interface that shows one task at a time with fewer things on screen. It’s an accessibility choice — not a diagnosis or treatment.',
    tags: ['adhd', 'simplified', 'one task', 'focus'],
  },
  // Privacy
  {
    id: 'privacy-where',
    category: 'Privacy & data',
    q: 'Where is my data stored?',
    a: 'Only on this device, in your browser’s local storage. This preview has no accounts, no analytics, and doesn’t send your habits, moods, or chats anywhere.',
    tags: ['privacy', 'data', 'stored', 'where', 'tracking'],
  },
  {
    id: 'privacy-delete',
    category: 'Privacy & data',
    q: 'How do I export or delete my data?',
    a: 'Settings → Your data. “Export my data” downloads everything as a JSON file; “Delete all data” erases every Mallow Days item from this device. Deletion can’t be undone, so export first if you want a copy.',
    tags: ['delete', 'export', 'download', 'erase', 'remove', 'data', 'gdpr'],
  },
  {
    // Little Sprouts was retired (D-098).
    id: 'kids-retired',
    category: 'Privacy & data',
    q: 'Where did Little Sprouts go?',
    a: 'Little Sprouts has been retired. Everything else works as before. If it was played on this device, what it saved stays here until you remove it: Settings → Your data → Little Sprouts saved data → Remove from this device. “Delete all data” removes it too.',
    tags: ['kids', 'toddler', 'little sprouts', 'child', 'parent', 'retired'],
  },
  {
    id: 'privacy-mood',
    category: 'Privacy & data',
    q: 'Who can see my mood notes?',
    a: 'Only you, on this device. Mood notes are never included in logs, analytics, or notifications.',
    tags: ['mood', 'notes', 'journal', 'private'],
  },
  {
    id: 'no-ai',
    category: 'Privacy & data',
    q: 'Does the app use AI or a chatbot?',
    a: 'No. There is no chat and no AI. Mallow’s lines are written by people, and everything you add stays on your device. The app isn’t a therapist, doctor, or emergency service.',
    tags: ['ai', 'coach', 'chat', 'chatbot', 'gpt', 'claude'],
  },
  // Billing (b11: one optional Supporter pack, paid once)
  {
    id: 'billing-none',
    category: 'The Supporter pack & billing',
    q: 'Do I have a subscription?',
    a: 'No. There is no subscription, and this preview has no purchases, so nothing can be charged. When the app launches, there will be one optional Supporter pack, paid once, with cosmetic extras for your island. Everything that helps you do things stays free.',
    tags: ['subscription', 'premium', 'billing', 'charge', 'payment', 'supporter', 'pack', 'buy', 'purchase'],
  },
  {
    id: 'billing-refund',
    category: 'The Supporter pack & billing',
    q: 'How do refunds work?',
    a: 'There’s nothing to refund in this preview. Once the Supporter pack can be bought, it is bought through the App Store, and refunds go through the App Store too, the same way as for any app purchase.',
    tags: ['refund', 'money', 'cancel'],
  },
  {
    id: 'pack-what',
    category: 'The Supporter pack & billing',
    q: 'What’s in the Supporter pack?',
    a: 'Cosmetic extras for your island: each later form’s own world (the Honey bloom garden, the Starlight grove and Prism isle), looks for every form (seasonal and night versions), extra hats, decor sets, island themes and room styles for Mallow’s house. Growing into every form is free, and so is every habit, routine, timer and helper, Calm mode, your data and these help pages. In this preview, everything in the pack is open to try. Settings → Supporter pack shows it all.',
    tags: ['supporter', 'pack', 'extras', 'premium', 'worlds', 'looks', 'hats', 'decor', 'themes', 'rooms', 'free'],
  },
  {
    id: 'pack-keep',
    category: 'The Supporter pack & billing',
    q: 'Will anything I have now be locked?',
    a: 'No. Anything you have stays yours. The worlds of the forms your companion has already reached, and everything you got with Dewdrops, stay yours for good.',
    tags: ['locked', 'lose', 'keep', 'supporter', 'pack', 'owned', 'worlds'],
  },
  // Safety
  {
    id: 'safety-crisis',
    category: 'Safety',
    q: 'I’m not okay right now. Can support help?',
    a: 'Please reach out to a real person now. If you’re in danger, call your local emergency number. In the US, call or text 988 (Suicide & Crisis Lifeline). Elsewhere, findahelpline.com lists free helplines. Mallow Days support is not a crisis service and can’t monitor emergencies.',
    tags: ['crisis', 'help', 'emergency', 'suicide', 'unsafe', 'danger'],
  },
];

export function searchFaq(query: string): FaqItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return FAQ;
  const words = q.split(/\s+/).filter((w) => w.length > 1);
  const scored = FAQ.map((item) => {
    const hay = `${item.q} ${item.a} ${item.tags.join(' ')} ${item.category}`.toLowerCase();
    let score = 0;
    for (const w of words) {
      if (item.tags.some((t) => t.includes(w))) score += 3;
      if (item.q.toLowerCase().includes(w)) score += 2;
      if (hay.includes(w)) score += 1;
    }
    return { item, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.map((x) => x.item);
}

/** Provider-independent knowledge export (for a future support agent). */
export function exportKnowledgeBase() {
  return { version: 1, generatedFor: 'tiny-coach-support', items: FAQ };
}
