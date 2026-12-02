/**
 * The task library (tasks batch, 2026-12-01): about 90 ready-made tiny tasks and 8 starter routines.
 *
 * Only lazy screens import this module (onboarding, the add-habit library, the demo), so its words load in their own
 * chunk, never in the first load; the eager part (categories, colours, the template type) stays in `catalog.ts`.
 *
 * Writing rules for every task: a literal title that starts with a verb, about how many minutes it takes, a tiny
 * version for a low-energy day, and 2–4 steps whose first one is tiny ("Open the dishwasher"). Every icon has a
 * drawn sticker. Ids are permanent: onboarding picks, the demo and saved drafts point at them (the first twelve are
 * the original library's).
 */
import type { Habit, HabitCategory, HabitInput, Schedule, TimeOfDay } from '@/stores/habitStore';
import { CATEGORY_META, templateToInput, type HabitTemplate } from './catalog';

export type { HabitTemplate } from './catalog';

export const HABIT_TEMPLATES: readonly HabitTemplate[] = [
  /* ----------------------------------------------------------- hydration */
  { id: 't-water', title: 'Drink a glass of water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', minutes: 1, lowEnergy: 'Take one sip', steps: ['Get a glass', 'Fill it with water', 'Drink it slowly'] },
  { id: 't-bottle', title: 'Fill my water bottle', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'anytime', minutes: 1, lowEnergy: 'Put the bottle by the tap', steps: ['Pick up my bottle', 'Fill it at the tap', 'Put it where I can see it'] },
  { id: 't-bedside-water', title: 'Put a glass of water by my bed', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'evening', minutes: 1, lowEnergy: 'Put an empty glass by my bed', steps: ['Get a glass', 'Fill it with water', 'Set it by my bed'] },
  { id: 't-water-lunch', title: 'Drink a glass of water with lunch', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'afternoon', minutes: 1, lowEnergy: 'Take a few sips with lunch', steps: ['Pour a glass of water', 'Put it next to my plate', 'Drink it while I eat'] },
  { id: 't-warm-drink', title: 'Make a warm drink', emoji: '🍵', category: 'hydration', size: 'small', timeOfDay: 'afternoon', minutes: 5, lowEnergy: 'Fill the kettle', steps: ['Fill the kettle', 'Put tea or cocoa in a cup', 'Pour in the hot water', 'Sit down with it'] },

  /* --------------------------------------------------------- food & meds */
  { id: 't-meds', title: 'Take my meds', emoji: '💊', category: 'nourish', size: 'tiny', timeOfDay: 'morning', minutes: 1, lowEnergy: 'Take them with any drink nearby', steps: ['Get my meds out', 'Pour a glass of water', 'Take them'] },
  { id: 't-meds-evening', title: 'Take my evening meds', emoji: '💊', category: 'nourish', size: 'tiny', timeOfDay: 'evening', minutes: 1, lowEnergy: 'Take them with any drink nearby', steps: ['Get my meds out', 'Pour a glass of water', 'Take them'] },
  { id: 't-eat', title: 'Eat something', emoji: '🍎', category: 'nourish', size: 'small', timeOfDay: 'anytime', minutes: 5, lowEnergy: 'Eat one bite of anything', steps: ['Open the fridge or a cupboard', 'Pick one thing that is easy', 'Sit down and eat it'] },
  { id: 't-breakfast', title: 'Eat breakfast', emoji: '🍎', category: 'nourish', size: 'small', timeOfDay: 'morning', minutes: 10, lowEnergy: 'Eat a piece of fruit or toast', steps: ['Get a bowl or a plate', 'Pick something easy', 'Sit down to eat'] },
  { id: 't-lunch', title: 'Stop to eat lunch', emoji: '🥗', category: 'nourish', size: 'small', timeOfDay: 'afternoon', minutes: 10, lowEnergy: 'Eat a handful of something', steps: ['Stop what I’m doing', 'Get something to eat', 'Sit down to eat it'] },
  { id: 't-snack', title: 'Pack a snack for later', emoji: '🍎', category: 'nourish', size: 'tiny', timeOfDay: 'morning', minutes: 2, lowEnergy: 'Put one snack in my bag', steps: ['Pick one snack', 'Put it in my bag'] },
  { id: 't-veg', title: 'Add one vegetable to a meal', emoji: '🥗', category: 'nourish', size: 'small', timeOfDay: 'evening', minutes: 5, lowEnergy: 'Eat one bite of something green', steps: ['Pick one vegetable', 'Wash or open it', 'Put it on my plate'] },
  { id: 't-dinner', title: 'Make a simple dinner', emoji: '🍽️', category: 'nourish', size: 'big', timeOfDay: 'evening', minutes: 20, lowEnergy: 'Make toast or a sandwich', steps: ['Take out one pan or one plate', 'Choose one easy meal', 'Cook it or put it together', 'Sit down to eat'] },

  /* ------------------------------------------------------ sensory & calm */
  { id: 't-headphones', title: 'Put on headphones for 5 minutes', emoji: '🎧', category: 'sensory', size: 'small', timeOfDay: 'anytime', minutes: 5, lowEnergy: 'Put on headphones for one song', steps: ['Find my headphones', 'Put them on', 'Play quiet sounds, or nothing at all'] },
  { id: 't-dim', title: 'Dim the lights', emoji: '🕯️', category: 'sensory', size: 'tiny', timeOfDay: 'evening', minutes: 1, lowEnergy: 'Turn off one bright light', steps: ['Turn off the big light', 'Turn on one small lamp'] },
  { id: 't-cold-water', title: 'Run cold water over my wrists', emoji: '💧', category: 'sensory', size: 'tiny', timeOfDay: 'anytime', minutes: 1, lowEnergy: 'Hold something cool', steps: ['Go to a tap', 'Turn on the cold water', 'Hold my wrists under it for 10 seconds'] },
  { id: 't-blanket', title: 'Rest under a heavy blanket for 5 minutes', emoji: '🛏️', category: 'sensory', size: 'small', timeOfDay: 'anytime', minutes: 5, lowEnergy: 'Put a blanket over my lap', steps: ['Get a heavy blanket', 'Sit or lie down', 'Pull it over me for 5 minutes'] },
  { id: 't-stim', title: 'Take a 2-minute stim break', emoji: '✨', category: 'sensory', size: 'tiny', timeOfDay: 'anytime', minutes: 2, lowEnergy: 'Hold a fidget for a moment', steps: ['Find a fidget or something soft', 'Move or fidget in a way that feels good', 'Stop when 2 minutes are up'] },
  { id: 't-quiet', title: 'Sit somewhere quiet for 5 minutes', emoji: '🪴', category: 'sensory', size: 'small', timeOfDay: 'anytime', minutes: 5, lowEnergy: 'Close my eyes for 30 seconds', steps: ['Pick a quiet spot', 'Sit down', 'Stay there for 5 minutes'] },
  { id: 't-silent', title: 'Put my phone on silent for an hour', emoji: '📞', category: 'sensory', size: 'tiny', timeOfDay: 'anytime', minutes: 1, lowEnergy: 'Turn the volume down', steps: ['Pick up my phone', 'Switch it to silent', 'Put it face down'] },
  { id: 't-daylight', title: 'Sit in daylight for 5 minutes', emoji: '🌞', category: 'sensory', size: 'small', timeOfDay: 'morning', minutes: 5, lowEnergy: 'Open the curtains', steps: ['Open the curtains', 'Sit near the window', 'Stay there for 5 minutes'] },
  { id: 't-comfy', title: 'Change into comfy clothes', emoji: '👕', category: 'sensory', size: 'tiny', timeOfDay: 'evening', minutes: 2, lowEnergy: 'Take off my shoes', steps: ['Take off my shoes', 'Pick something soft to wear', 'Change into it'] },

  /* --------------------------------------------------------- mindfulness */
  { id: 't-breathe', title: 'Take three slow breaths', emoji: '🫧', category: 'mindfulness', size: 'tiny', timeOfDay: 'anytime', minutes: 1, lowEnergy: 'One slow breath', steps: ['Sit or stand still', 'Breathe in slowly', 'Breathe out slowly, three times'] },
  { id: 't-see-five', title: 'Name 5 things I can see', emoji: '🧘', category: 'mindfulness', size: 'tiny', timeOfDay: 'anytime', minutes: 1, lowEnergy: 'Name one thing I can see', steps: ['Look around me', 'Say 5 things I can see, out loud or in my head'] },
  { id: 't-sit', title: 'Sit quietly for 5 minutes', emoji: '🧘', category: 'mindfulness', size: 'small', timeOfDay: 'morning', minutes: 5, lowEnergy: 'Sit quietly for 1 minute', steps: ['Set a 5-minute timer', 'Sit somewhere comfy', 'Notice my breathing until the timer ends'] },
  { id: 't-three-lines', title: 'Write 3 lines about my day', emoji: '✍️', category: 'mindfulness', size: 'small', timeOfDay: 'evening', minutes: 5, lowEnergy: 'Write one word about today', steps: ['Open a notebook or my notes', 'Write 3 short lines'] },
  { id: 't-good-thing', title: 'Write down one good thing', emoji: '🌸', category: 'mindfulness', size: 'tiny', timeOfDay: 'evening', minutes: 2, lowEnergy: 'Think of one good thing', steps: ['Open my notes', 'Write one good thing from today'] },
  { id: 't-body-check', title: 'Notice how my body feels', emoji: '🧘', category: 'mindfulness', size: 'tiny', timeOfDay: 'anytime', minutes: 1, lowEnergy: 'Let my shoulders drop', steps: ['Sit still', 'Notice my feet, my hands, then my shoulders', 'Let one part relax'] },
  { id: 't-sky', title: 'Look at the sky for 1 minute', emoji: '🌈', category: 'mindfulness', size: 'tiny', timeOfDay: 'anytime', minutes: 1, lowEnergy: 'Look out a window', steps: ['Go to a window or outside', 'Look up at the sky for 1 minute'] },

  /* ----------------------------------------------------------------- rest */
  { id: 't-lie-down', title: 'Lie down for 5 minutes', emoji: '🛏️', category: 'rest', size: 'small', timeOfDay: 'afternoon', minutes: 5, lowEnergy: 'Put my feet up for 1 minute', steps: ['Find a place to lie down', 'Set a 5-minute timer', 'Lie still until it ends'] },
  { id: 't-nothing', title: 'Do nothing on purpose for 2 minutes', emoji: '🫧', category: 'rest', size: 'tiny', timeOfDay: 'anytime', minutes: 2, lowEnergy: 'Sit still for 30 seconds', steps: ['Put my phone down', 'Sit or lie somewhere comfy', 'Do nothing until 2 minutes pass'] },
  { id: 't-nap', title: 'Take a 20-minute nap', emoji: '😴', category: 'rest', size: 'big', timeOfDay: 'afternoon', minutes: 20, lowEnergy: 'Close my eyes for 5 minutes', steps: ['Set an alarm for 20 minutes', 'Lie down somewhere quiet', 'Close my eyes'] },
  { id: 't-phone-away', title: 'Put my phone away before bed', emoji: '😴', category: 'rest', size: 'tiny', timeOfDay: 'evening', minutes: 1, lowEnergy: 'Turn the screen brightness down', steps: ['Plug my phone in to charge', 'Put it out of reach', 'Pick something calm to do'] },
  { id: 't-bedtime', title: 'Get into bed at my bedtime', emoji: '🛏️', category: 'rest', size: 'small', timeOfDay: 'evening', minutes: 5, lowEnergy: 'Sit on my bed', steps: ['Change into sleep clothes', 'Turn off the big light', 'Get into bed'] },
  { id: 't-break', title: 'Take a 5-minute break', emoji: '☕', category: 'rest', size: 'small', timeOfDay: 'afternoon', minutes: 5, lowEnergy: 'Look away from the screen for 20 seconds', steps: ['Finish the sentence or step I’m on', 'Stand up', 'Rest for 5 minutes'] },

  /* ------------------------------------------------------------- movement */
  { id: 't-stretch', title: 'Stretch for 2 minutes', emoji: '🤸', category: 'movement', size: 'small', timeOfDay: 'morning', minutes: 2, lowEnergy: 'One big reach to the sky', steps: ['Stand up', 'Reach up high', 'Bend down slowly', 'Roll my shoulders'] },
  { id: 't-outside', title: 'Step outside', emoji: '🌤️', category: 'movement', size: 'small', timeOfDay: 'afternoon', minutes: 5, lowEnergy: 'Open a window', steps: ['Put on my shoes', 'Open the door', 'Stand outside for a few minutes'] },
  { id: 't-walk', title: 'Take a 10-minute walk', emoji: '🚶', category: 'movement', size: 'big', timeOfDay: 'afternoon', minutes: 10, lowEnergy: 'Walk to the end of the hall', steps: ['Put on my shoes', 'Walk for 5 minutes in one direction', 'Turn around and walk back'] },
  { id: 't-dance', title: 'Dance to one song', emoji: '💃', category: 'movement', size: 'small', timeOfDay: 'anytime', minutes: 3, lowEnergy: 'Tap my feet to a song', steps: ['Pick one song', 'Press play', 'Move however I like'] },
  { id: 't-squats', title: 'Do 5 slow squats', emoji: '🏋️', category: 'movement', size: 'tiny', timeOfDay: 'morning', minutes: 1, lowEnergy: 'Stand up and sit down once', steps: ['Stand with my feet apart', 'Bend my knees slowly, 5 times'] },
  { id: 't-shoulders', title: 'Roll my shoulders 10 times', emoji: '🤸', category: 'movement', size: 'tiny', timeOfDay: 'anytime', minutes: 1, lowEnergy: 'Roll them once', steps: ['Sit or stand tall', 'Roll my shoulders back 10 times'] },
  { id: 't-yoga', title: 'Follow a short yoga video', emoji: '🧘', category: 'movement', size: 'small', timeOfDay: 'morning', minutes: 10, lowEnergy: 'Hold one easy pose', steps: ['Put down a mat or a towel', 'Pick a short video', 'Follow along'] },
  { id: 't-stairs', title: 'Walk up and down the stairs', emoji: '🏃', category: 'movement', size: 'tiny', timeOfDay: 'anytime', minutes: 2, lowEnergy: 'Walk to the next room and back', steps: ['Go to the stairs', 'Walk up', 'Walk back down'] },
  { id: 't-bike', title: 'Go for a bike ride', emoji: '🚴', category: 'movement', size: 'big', timeOfDay: 'afternoon', minutes: 20, lowEnergy: 'Ride for 5 minutes', steps: ['Put on my helmet', 'Ride for 10 minutes one way', 'Ride back home'] },

  /* --------------------------------------------------------- organization */
  { id: 't-inbox', title: 'Clear 5 emails', emoji: '📬', category: 'organization', size: 'small', timeOfDay: 'afternoon', minutes: 5, lowEnergy: 'Open the inbox', steps: ['Open my inbox', 'Answer, file or delete 5 emails'] },
  { id: 't-plan', title: 'Plan tomorrow’s top 3', emoji: '🗒️', category: 'organization', size: 'small', timeOfDay: 'evening', minutes: 3, lowEnergy: 'Write just one thing', steps: ['Get paper or open my notes', 'Write 3 things for tomorrow', 'Put a star by the most important one'] },
  { id: 't-keys', title: 'Put my keys in the bowl', emoji: '🔑', category: 'organization', size: 'tiny', timeOfDay: 'evening', minutes: 1, lowEnergy: 'Put my keys by the door', steps: ['Pick up my keys', 'Drop them in the bowl'] },
  { id: 't-clothes', title: 'Lay out tomorrow’s clothes', emoji: '👕', category: 'organization', size: 'small', timeOfDay: 'evening', minutes: 3, lowEnergy: 'Pick one piece of clothing', steps: ['Open my closet or drawer', 'Pick an outfit', 'Put it on a chair'] },
  { id: 't-timer', title: 'Set a 10-minute timer for one task', emoji: '⏲️', category: 'organization', size: 'small', timeOfDay: 'anytime', minutes: 10, lowEnergy: 'Set a 2-minute timer', steps: ['Pick one task', 'Set a timer for 10 minutes', 'Work on it until the timer ends'] },
  { id: 't-put-back', title: 'Put 5 things back where they belong', emoji: '🧺', category: 'organization', size: 'tiny', timeOfDay: 'anytime', minutes: 2, lowEnergy: 'Put one thing back', steps: ['Pick up one thing that is out', 'Put it back right away', 'Do the same with 4 more things'] },
  { id: 't-bag', title: 'Pack my bag for tomorrow', emoji: '📦', category: 'organization', size: 'small', timeOfDay: 'evening', minutes: 3, lowEnergy: 'Put my bag by the door', steps: ['Put my bag by the door', 'Add what I need for tomorrow', 'Close it'] },
  { id: 't-calendar', title: 'Check my calendar for tomorrow', emoji: '🗂️', category: 'organization', size: 'tiny', timeOfDay: 'evening', minutes: 2, lowEnergy: 'Look at the first thing tomorrow', steps: ['Open my calendar', 'Read tomorrow’s plans'] },
  { id: 't-charge', title: 'Charge my phone', emoji: '📞', category: 'organization', size: 'tiny', timeOfDay: 'evening', minutes: 1, lowEnergy: 'Put the charger by my phone', steps: ['Find the charger', 'Plug in my phone'] },
  { id: 't-first-step', title: 'Write the first step of a big task', emoji: '✍️', category: 'organization', size: 'tiny', timeOfDay: 'anytime', minutes: 2, lowEnergy: 'Write the task’s name', steps: ['Pick one big task', 'Write its very first small step'] },
  { id: 't-plan-week', title: 'Plan the week ahead', emoji: '🗂️', category: 'organization', size: 'small', timeOfDay: 'afternoon', minutes: 10, lowEnergy: 'Look at this week’s calendar', steps: ['Open my calendar', 'Write the 3 most important things this week', 'Pick a day for each one'] },

  /* ------------------------------------------------------------ household */
  { id: 't-bed', title: 'Make the bed', emoji: '🛏️', category: 'household', size: 'small', timeOfDay: 'morning', minutes: 2, lowEnergy: 'Straighten the pillow', steps: ['Straighten the pillow', 'Pull up the covers'] },
  { id: 't-tidy', title: 'Tidy one surface', emoji: '🧺', category: 'household', size: 'small', timeOfDay: 'evening', minutes: 5, lowEnergy: 'Put away one item', steps: ['Pick one surface', 'Clear what doesn’t belong', 'Wipe it down'] },
  { id: 't-room', title: 'Clean my room', emoji: '🧹', category: 'household', size: 'big', timeOfDay: 'anytime', minutes: 15, lowEnergy: 'Collect any trash', steps: ['Collect any trash', 'Put clothes away', 'Clear one surface'] },
  { id: 't-dishwasher', title: 'Load the dishwasher', emoji: '🍽️', category: 'household', size: 'small', timeOfDay: 'evening', minutes: 5, lowEnergy: 'Put one dish in', steps: ['Open the dishwasher', 'Put the dishes in', 'Start it'] },
  { id: 't-wash-up', title: 'Wash 5 dishes', emoji: '🧽', category: 'household', size: 'small', timeOfDay: 'evening', minutes: 5, lowEnergy: 'Wash one cup', steps: ['Run warm water', 'Wash 5 dishes', 'Put them on the rack'] },
  { id: 't-laundry', title: 'Start a load of laundry', emoji: '🧺', category: 'household', size: 'small', timeOfDay: 'morning', minutes: 5, lowEnergy: 'Put dirty clothes in the basket', steps: ['Carry the basket to the machine', 'Put the clothes in', 'Add soap and press start'] },
  { id: 't-fold', title: 'Fold one load of laundry', emoji: '👕', category: 'household', size: 'small', timeOfDay: 'evening', minutes: 10, lowEnergy: 'Fold 3 things', steps: ['Put the clean clothes on the bed', 'Fold 3 things', 'Fold the rest', 'Put them away'] },
  { id: 't-trash', title: 'Take out the trash', emoji: '🗑️', category: 'household', size: 'tiny', timeOfDay: 'evening', minutes: 2, lowEnergy: 'Tie up the bag', steps: ['Tie up the bag', 'Carry it outside', 'Put in a new bag'] },
  { id: 't-plants', title: 'Water the plants', emoji: '🪴', category: 'household', size: 'tiny', timeOfDay: 'morning', minutes: 2, lowEnergy: 'Water one plant', steps: ['Fill a cup or a watering can', 'Give each plant a little water'] },
  { id: 't-wipe', title: 'Wipe the kitchen counter', emoji: '🧽', category: 'household', size: 'tiny', timeOfDay: 'evening', minutes: 2, lowEnergy: 'Wipe one spot', steps: ['Get a cloth', 'Wipe the counter', 'Rinse the cloth'] },
  { id: 't-shopping', title: 'Write a shopping list', emoji: '🛒', category: 'household', size: 'tiny', timeOfDay: 'anytime', minutes: 2, lowEnergy: 'Write one thing I need', steps: ['Look in the fridge and cupboards', 'Write what I need to buy'] },
  { id: 't-fresh-air', title: 'Open a window for fresh air', emoji: '🪟', category: 'household', size: 'tiny', timeOfDay: 'morning', minutes: 1, lowEnergy: 'Open the curtains', steps: ['Go to a window', 'Open it for 5 minutes'] },

  /* -------------------------------------------------------- personal care */
  { id: 't-teeth', title: 'Brush teeth', emoji: '🪥', category: 'personal-care', size: 'tiny', timeOfDay: 'evening', minutes: 2, lowEnergy: 'Rinse with water', steps: ['Put toothpaste on the brush', 'Brush for 2 minutes', 'Rinse'] },
  { id: 't-teeth-morning', title: 'Brush my teeth in the morning', emoji: '🪥', category: 'personal-care', size: 'tiny', timeOfDay: 'morning', minutes: 2, lowEnergy: 'Rinse with water', steps: ['Put toothpaste on the brush', 'Brush for 2 minutes', 'Rinse'] },
  { id: 't-shower', title: 'Take a shower', emoji: '🛁', category: 'personal-care', size: 'small', timeOfDay: 'morning', minutes: 10, lowEnergy: 'Wash my face and hands', steps: ['Put a towel by the shower', 'Turn on the water', 'Wash and rinse'] },
  { id: 't-face', title: 'Wash my face', emoji: '🧴', category: 'personal-care', size: 'tiny', timeOfDay: 'evening', minutes: 2, lowEnergy: 'Splash water on my face', steps: ['Run warm water', 'Wash my face', 'Pat it dry'] },
  { id: 't-hand-cream', title: 'Put on hand cream', emoji: '🧴', category: 'personal-care', size: 'tiny', timeOfDay: 'evening', minutes: 1, lowEnergy: 'Put a little on one hand', steps: ['Open the cream', 'Rub it into my hands'] },
  { id: 't-floss', title: 'Floss my teeth', emoji: '🪥', category: 'personal-care', size: 'tiny', timeOfDay: 'evening', minutes: 2, lowEnergy: 'Floss one tooth', steps: ['Pull out some floss', 'Floss between each tooth'] },
  { id: 't-dressed', title: 'Get dressed for the day', emoji: '👕', category: 'personal-care', size: 'small', timeOfDay: 'morning', minutes: 5, lowEnergy: 'Change my top', steps: ['Take off my sleep clothes', 'Put on the clothes for today'] },
  { id: 't-sunscreen', title: 'Put on sunscreen', emoji: '🌞', category: 'personal-care', size: 'tiny', timeOfDay: 'morning', minutes: 1, lowEnergy: 'Put some on my face', steps: ['Open the sunscreen', 'Rub it on my face and hands'] },

  /* ------------------------------------------------------------- learning */
  { id: 't-read', title: 'Read 5 pages', emoji: '📖', category: 'learning', size: 'small', timeOfDay: 'evening', minutes: 5, lowEnergy: 'Read one paragraph', steps: ['Pick up my book', 'Open it at my bookmark', 'Read 5 pages'] },
  { id: 't-language', title: 'Practice a language for 5 minutes', emoji: '🌍', category: 'learning', size: 'small', timeOfDay: 'anytime', minutes: 5, lowEnergy: 'Learn one new word', steps: ['Open my language app or book', 'Do one short lesson'] },
  { id: 't-podcast', title: 'Listen to a podcast episode', emoji: '🎧', category: 'learning', size: 'big', timeOfDay: 'anytime', minutes: 20, lowEnergy: 'Listen for 2 minutes', steps: ['Pick an episode', 'Put on my headphones', 'Press play'] },
  { id: 't-instrument', title: 'Practice an instrument for 10 minutes', emoji: '🎹', category: 'learning', size: 'small', timeOfDay: 'anytime', minutes: 10, lowEnergy: 'Play one note or one chord', steps: ['Take out my instrument', 'Play one easy song', 'Practice one hard part'] },
  { id: 't-look-up', title: 'Look up one thing I’m curious about', emoji: '🧠', category: 'learning', size: 'tiny', timeOfDay: 'anytime', minutes: 2, lowEnergy: 'Write down a question', steps: ['Think of one question', 'Look it up', 'Read the answer'] },
  { id: 't-lesson', title: 'Do one lesson of a course', emoji: '💻', category: 'learning', size: 'small', timeOfDay: 'afternoon', minutes: 10, lowEnergy: 'Open the course page', steps: ['Open the course', 'Watch or read one lesson'] },

  /* ----------------------------------------------------------- connection */
  { id: 't-emoji', title: 'Send someone an emoji', emoji: '💌', category: 'connection', size: 'tiny', timeOfDay: 'anytime', minutes: 1, lowEnergy: 'Open my messages', steps: ['Open my messages', 'Pick a person', 'Send one emoji'] },
  { id: 't-voice-note', title: 'Send a voice note to a friend', emoji: '📞', category: 'connection', size: 'tiny', timeOfDay: 'anytime', minutes: 2, lowEnergy: 'Send a short text instead', steps: ['Pick a friend', 'Press record', 'Say hello and one thing about my day'] },
  { id: 't-call', title: 'Call someone I like', emoji: '📞', category: 'connection', size: 'small', timeOfDay: 'evening', minutes: 10, lowEnergy: 'Text them hello', steps: ['Pick a person', 'Press call', 'Talk for a few minutes'] },
  { id: 't-thanks', title: 'Thank someone', emoji: '💌', category: 'connection', size: 'tiny', timeOfDay: 'anytime', minutes: 1, lowEnergy: 'Think of someone to thank', steps: ['Think of one person', 'Send them a thank-you message'] },
  { id: 't-pet', title: 'Play with my pet', emoji: '🐾', category: 'connection', size: 'small', timeOfDay: 'anytime', minutes: 5, lowEnergy: 'Give my pet one pat', steps: ['Find my pet', 'Play or cuddle for 5 minutes'] },
  { id: 't-ask', title: 'Ask a friend how they are', emoji: '💌', category: 'connection', size: 'tiny', timeOfDay: 'anytime', minutes: 2, lowEnergy: 'Send a heart', steps: ['Open my messages', 'Pick one friend', 'Ask how they are'] },
  { id: 't-meetup', title: 'Plan a meetup with someone', emoji: '🗒️', category: 'connection', size: 'small', timeOfDay: 'anytime', minutes: 5, lowEnergy: 'Write down who I want to see', steps: ['Pick one person', 'Suggest a day and a place'] },

  /* ------------------------------------------------------------- creative */
  { id: 't-doodle', title: 'Doodle for 1 minute', emoji: '🎨', category: 'creative', size: 'tiny', timeOfDay: 'anytime', minutes: 1, lowEnergy: 'Draw one line', steps: ['Get a pen and paper', 'Draw anything for 1 minute'] },
  { id: 't-write', title: 'Write for 5 minutes', emoji: '✍️', category: 'creative', size: 'small', timeOfDay: 'anytime', minutes: 5, lowEnergy: 'Write one sentence', steps: ['Open a notebook or my notes', 'Set a 5-minute timer', 'Write until it ends'] },
  { id: 't-photo', title: 'Take a photo of something nice', emoji: '🌈', category: 'creative', size: 'tiny', timeOfDay: 'anytime', minutes: 1, lowEnergy: 'Look for one nice thing', steps: ['Look around for something nice', 'Take a photo of it'] },
  { id: 't-sing', title: 'Sing along to one song', emoji: '🎸', category: 'creative', size: 'small', timeOfDay: 'anytime', minutes: 3, lowEnergy: 'Hum along for a moment', steps: ['Pick a song I like', 'Press play', 'Sing along'] },
  { id: 't-craft', title: 'Work on a craft for 10 minutes', emoji: '✨', category: 'creative', size: 'small', timeOfDay: 'evening', minutes: 10, lowEnergy: 'Take out my craft things', steps: ['Take out my craft things', 'Work on it for 10 minutes', 'Put things back in the box'] },
  { id: 't-color', title: 'Color in one picture', emoji: '🎨', category: 'creative', size: 'small', timeOfDay: 'evening', minutes: 5, lowEnergy: 'Color one shape', steps: ['Get a coloring page and pens', 'Color one part at a time'] },
  { id: 't-idea', title: 'Write down one idea', emoji: '🗒️', category: 'creative', size: 'tiny', timeOfDay: 'anytime', minutes: 1, lowEnergy: 'Say the idea out loud', steps: ['Open my notes', 'Write one idea, any idea'] },
];

const BY_ID: ReadonlyMap<string, HabitTemplate> = new Map(HABIT_TEMPLATES.map((t) => [t.id, t]));

export function templateById(id: string): HabitTemplate | undefined {
  return BY_ID.get(id);
}

/** The categories that have tasks, in display order (CATEGORY_META's). */
export const LIBRARY_CATEGORIES: readonly HabitCategory[] = (Object.keys(CATEGORY_META) as HabitCategory[]).filter((c) =>
  HABIT_TEMPLATES.some((t) => t.category === c),
);

export function templatesIn(category: HabitCategory): HabitTemplate[] {
  return HABIT_TEMPLATES.filter((t) => t.category === category);
}

/* --------------------------------------------------------------- the plan */

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’‘`]/g, "'")
    .toLowerCase()
    .trim();

/** Two habit titles name the same task (case, accents and curly quotes ignored). */
export function sameTitle(a: string, b: string): boolean {
  return fold(a) === fold(b);
}

/** Is a task with this title already in the plan (a habit that isn't archived)? */
export function inPlan(habits: readonly Pick<Habit, 'title' | 'archived'>[], title: string): boolean {
  return habits.some((h) => !h.archived && sameTitle(h.title, title));
}

/* --------------------------------------------------------------- search */

/**
 * Tasks matching a search, best first: titles that start with it, then titles that contain it, then titles holding
 * every word, then tasks whose tiny version, steps or shelf mention every word. Library order breaks ties.
 */
export function searchTemplates(query: string): HabitTemplate[] {
  const q = fold(query).replace(/\s+/g, ' ');
  if (!q) return [];
  const words = q.split(' ');
  const scored: { t: HabitTemplate; rank: number; i: number }[] = [];
  HABIT_TEMPLATES.forEach((t, i) => {
    const title = fold(t.title);
    const rest = fold([t.lowEnergy, ...t.steps, CATEGORY_META[t.category].label].join(' '));
    let rank = -1;
    if (title.startsWith(q)) rank = 0;
    else if (title.includes(q)) rank = 1;
    else if (words.every((w) => title.includes(w))) rank = 2;
    else if (words.every((w) => title.includes(w) || rest.includes(w))) rank = 3;
    if (rank >= 0) scored.push({ t, rank, i });
  });
  return scored.sort((a, b) => a.rank - b.rank || a.i - b.i).map((s) => s.t);
}

/* ------------------------------------------------------------- routines */

export type RoutineGroup = 'daily' | 'when-needed' | 'weekly';

export interface Routine {
  id: string;
  title: string;
  emoji: string;
  /** One plain sentence: what it is for. */
  blurb: string;
  /** Every task in the routine is planted at this time of day (so they sit together on Today). */
  timeOfDay: TimeOfDay;
  /** Daily when absent. */
  schedule?: Schedule;
  group: RoutineGroup;
  /** Template ids, in the order they are done. */
  tasks: readonly string[];
}

export const ROUTINE_GROUPS: readonly { id: RoutineGroup; label: string }[] = [
  { id: 'daily', label: 'Every day' },
  { id: 'when-needed', label: 'When you need it' },
  { id: 'weekly', label: 'Once a week' },
];

export const ROUTINES: readonly Routine[] = [
  { id: 'r-morning', title: 'Morning launch', emoji: '🌅', blurb: 'Four small steps to start the day.', timeOfDay: 'morning', group: 'daily', tasks: ['t-water', 't-meds', 't-teeth-morning', 't-dressed'] },
  { id: 'r-body', title: 'Body basics', emoji: '🍎', blurb: 'Water, food, meds and a stretch.', timeOfDay: 'anytime', group: 'daily', tasks: ['t-water', 't-eat', 't-meds', 't-stretch'] },
  { id: 'r-tidy', title: '5-minute tidy', emoji: '🧺', blurb: 'Three quick jobs. About 5 minutes in all.', timeOfDay: 'evening', group: 'daily', tasks: ['t-put-back', 't-wipe', 't-keys'] },
  { id: 'r-wind-down', title: 'Wind-down', emoji: '🌙', blurb: 'Four calm steps before bed.', timeOfDay: 'evening', group: 'daily', tasks: ['t-dim', 't-phone-away', 't-teeth', 't-bedside-water'] },
  { id: 'r-sensory', title: 'Sensory reset', emoji: '🎧', blurb: 'For when noise, light or people feel like too much.', timeOfDay: 'anytime', group: 'when-needed', tasks: ['t-headphones', 't-cold-water', 't-blanket', 't-breathe'] },
  { id: 'r-focus', title: 'Focus warm-up', emoji: '🎯', blurb: 'Get ready to start one task.', timeOfDay: 'anytime', group: 'when-needed', tasks: ['t-silent', 't-bottle', 't-first-step', 't-timer'] },
  { id: 'r-social', title: 'Social battery recharge', emoji: '🕯️', blurb: 'Quiet time after being with people.', timeOfDay: 'evening', group: 'when-needed', tasks: ['t-comfy', 't-headphones', 't-quiet', 't-nothing'] },
  {
    id: 'r-sunday',
    title: 'Sunday reset',
    emoji: '🌱',
    blurb: 'Get the week ready. These show up on Sundays.',
    timeOfDay: 'anytime',
    schedule: { kind: 'days', days: [0] },
    group: 'weekly',
    tasks: ['t-laundry', 't-plan-week', 't-shopping', 't-plants', 't-tidy'],
  },
];

const ROUTINE_BY_ID: ReadonlyMap<string, Routine> = new Map(ROUTINES.map((r) => [r.id, r]));

export function routineById(id: string): Routine | undefined {
  return ROUTINE_BY_ID.get(id);
}

/** A routine's tasks, in order. */
export function routineTasks(r: Routine): HabitTemplate[] {
  return r.tasks.map((id) => BY_ID.get(id)).filter((t): t is HabitTemplate => !!t);
}

/** About how long the whole routine takes. */
export function routineMinutes(r: Routine, ids: readonly string[] = r.tasks): number {
  return routineTasks(r)
    .filter((t) => ids.includes(t.id))
    .reduce((n, t) => n + t.minutes, 0);
}

/** One of a routine's tasks as a new habit: the routine's time of day (and its schedule, e.g. Sundays). */
export function routineInput(r: Routine, t: HabitTemplate): HabitInput {
  return templateToInput(t, { timeOfDay: r.timeOfDay, schedule: r.schedule });
}

/** "Every Sunday" for a routine on set days; null for a daily one. */
export function routineDaysLabel(r: Pick<Routine, 'schedule'>): string | null {
  const s = r.schedule;
  if (!s || s.kind !== 'days') return null;
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return `Every ${s.days.map((d) => names[d]).join(' and ')}`;
}

/* ------------------------------------------------- picks (onboarding) */

/**
 * A pick names a template, or one of a routine's tasks ("r-sunday/t-laundry"), which is planted with the routine's
 * time of day and schedule.
 */
export function routinePickId(routineId: string, templateId: string): string {
  return `${routineId}/${templateId}`;
}

export interface ResolvedPick {
  template: HabitTemplate;
  routine: Routine | null;
}

export function resolvePick(pick: string): ResolvedPick | null {
  const slash = pick.indexOf('/');
  if (slash < 0) {
    const template = BY_ID.get(pick);
    return template ? { template, routine: null } : null;
  }
  const routine = ROUTINE_BY_ID.get(pick.slice(0, slash));
  const template = BY_ID.get(pick.slice(slash + 1));
  return routine && template && routine.tasks.includes(template.id) ? { template, routine } : null;
}

/** A pick as a new habit (null for an unknown id). */
export function pickInput(pick: string): HabitInput | null {
  const r = resolvePick(pick);
  if (!r) return null;
  return r.routine ? routineInput(r.routine, r.template) : templateToInput(r.template);
}
