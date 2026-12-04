/**
 * A plant's story (b8 stories): one sheet, opened from a tap on the plant on the island, a row of the journal's Plants
 * page or "Its story" on the habit page (storyStore.ts; mounted once by PlantStoryHost.tsx, a lazy chunk). The same
 * sections in the same order every time (plantStory.ts): the plant, Mallow's line, today and next, the stages, what it
 * has now, its story, a note for it, and what to do next.
 *
 * Built for ADHD and autistic people first: literal words, progress you can count, nothing about days missed and no
 * time pressure; every input optional, one-tap notes plus an optional line, and no text field takes focus by itself
 * (the sheet focuses its Close button: no surprise keyboard); a removal asks first, in place; nothing is said by
 * animation alone. And a small keepsake: the plant's own sticker, Mallow's word about it, dated milestones and the
 * person's notes, kept on this device.
 */
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import clsx from 'clsx';
import { ArrowRight, Check, MapPin, NotebookPen, Sprout } from 'lucide-react';
import { Button, focusQuietly, Sheet } from '@/design-system';
import { PlantStageArt } from '@/design-system/stickers/plants';
import { useWorldStatus } from '@/app/worldStatus';
import { StagePortrait } from '@/features/home/StagePortrait';
import { useNow } from '@/features/home/useToday';
import { storyLine } from '@/features/home/lines/plantStory';
import { plantedOn } from '@/features/plants/usePlant';
import { doneDaysByHabit, plantRows, plantSpecies, plantStage, type PlantRow } from '@/game/rules/rooted';
import { setIslandFocus } from '@/game/scene/islandFocus';
import { useStage } from '@/game/scene/stageStore';
import { useHabits } from '@/stores/habitStore';
import { useIslands } from '@/stores/islandStore';
import { cleanNote, NOTE_MAX, noteDate } from '@/stores/memoryStore';
import { notesFor, usePlantNotes, type PlantNote } from '@/stores/plantNotesStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { hashString } from '@/utils/id';
import { dateKey, type DateKey } from '@/utils/time';
import { plantStory, type PlantStory, type StoryEvent } from './plantStory';
import { closePlantStory, usePlantStory } from './storyStore';

/**
 * The one-tap notes, in the person's own words (literal; no grading): about the day it was done, offered when it was
 * done today; about the plant, offered any day (a resting plant too).
 */
export const NOTE_CHOICES_DONE: readonly string[] = ['It was easy today', 'It was hard, and I did it', 'I did a tiny version', 'It felt good'];
export const NOTE_CHOICES_ANY: readonly string[] = ['I like this plant', 'I’m glad I planted it'];

const H3 = 'font-display text-base leading-snug font-semibold text-ink';

/** The app's logical day (the Today screen's: the time zone and the hour a day starts), kept current. */
function useLogicalDay(): DateKey {
  const timeZone = useSettings((s) => s.timeZone);
  const dayStartHour = useSettings((s) => s.dayStartHour);
  const now = useNow(60_000);
  return dateKey(now, timeZone, dayStartHour);
}

/** "Dec 2" (with the year when it isn't this year's). */
const dateWriter = (today: DateKey) => (day: DateKey) =>
  noteDate(day, day.slice(0, 4) === today.slice(0, 4) ? { month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' });

/** The story of one plant, from the stores (null: no such plant). */
function useStory(habitId: string | null, today: DateKey): PlantStory | null {
  const habits = useHabits((s) => s.habits);
  const completions = useHabits((s) => s.completions);
  const rooted = useIslands((s) => s.plants);
  const young = useIslands((s) => s.young);
  const notes = usePlantNotes((s) => s.notes);
  const timeZone = useSettings((s) => s.timeZone);
  const dayStartHour = useSettings((s) => s.dayStartHour);
  return useMemo(() => {
    if (!habitId) return null;
    const habit = habits.find((h) => h.id === habitId) ?? null;
    const doneDays = doneDaysByHabit(completions).get(habitId) ?? [];
    // (every habit has a plant once the islands store has placed it; a live habit is never left without one)
    const row: PlantRow | null =
      plantRows(habits, completions, rooted, young).find((r) => r.habitId === habitId) ??
      (habit
        ? { habitId, name: habit.title, species: plantSpecies(habit), stage: plantStage(doneDays.length), days: doneDays.length, place: habit.archived ? 'resting' : 'waiting', spot: -1, rooted: false, habitGone: habit.archived ? 'archived' : null }
        : null);
    if (!row) return null;
    const planted = habit?.createdAt ? new Date(habit.createdAt) : null;
    const plantedDay = planted && Number.isFinite(planted.getTime()) ? dateKey(planted, timeZone, dayStartHour) : null;
    return plantStory({
      row,
      rooted: rooted.find((p) => p.habitId === habitId) ?? null,
      doneDays,
      notes: notesFor(notes, habitId),
      today,
      plantedDay,
      plantedText: habit?.createdAt ? plantedOn(habit.createdAt) || null : null,
      dateText: dateWriter(today),
    });
  }, [habitId, habits, completions, rooted, young, notes, today, timeZone, dayStartHour]);
}

export function PlantStorySheet() {
  const open = usePlantStory((s) => s.habitId);
  // (the last plant stays drawn while the sheet slides away)
  const last = useRef<string | null>(open);
  if (open) last.current = open;
  const habitId = open ?? last.current;
  const today = useLogicalDay();
  const story = useStory(habitId, today);
  // a plant that is gone (another tab deleted a never-done habit, say) has no story to show
  useEffect(() => {
    if (open && !story) closePlantStory();
  }, [open, story]);
  if (!story) return null;
  return (
    <Sheet open={!!open} onClose={closePlantStory} title={story.name} tall>
      <StoryBody key={story.habitId} story={story} today={today} />
    </Sheet>
  );
}

function StoryBody({ story, today }: { story: PlantStory; today: DateKey }) {
  const ids = { next: useId(), stages: useId(), has: useId(), story: useId(), note: useId() };
  const storyHeading = useRef<HTMLHeadingElement>(null);
  const [said, setSaid] = useState('');
  return (
    <div className="flex flex-col gap-5 pb-2" data-testid="plant-story">
      {/* a) the plant: its sticker, what it is, its days */}
      <div className="flex items-center gap-4">
        <span className="grid size-[84px] shrink-0 place-items-center rounded-2xl bg-[#eef7e2] ring-1 ring-[#d6ebc0] dark:bg-[#22382a] dark:ring-[#2f4a37] hc:ring-ink" aria-hidden>
          <PlantStageArt species={story.species} stage={story.stage} size={76} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[1.05rem] leading-snug font-semibold text-ink">{story.label}</p>
          <p className="mt-0.5 text-sm font-bold text-ink-soft">{story.daysText}</p>
        </div>
      </div>

      {/* b) Mallow's line about it */}
      <MallowLine story={story} today={today} />

      {/* c) today and next */}
      <section aria-labelledby={ids.next}>
        <h3 id={ids.next} className={H3}>
          Today and next
        </h3>
        <ul className="mt-2 flex flex-col gap-1.5 text-[0.95rem] leading-snug font-semibold text-ink">
          {story.today && (
            <li className="flex items-start gap-2">
              <Sprout size={18} aria-hidden className="mt-0.5 shrink-0 text-forest dark:text-lime" />
              <span>{story.today}</span>
            </li>
          )}
          <li className="flex items-start gap-2">
            <ArrowRight size={18} aria-hidden className="mt-0.5 shrink-0 text-ink-soft" />
            <span>{story.next}</span>
          </li>
        </ul>
      </section>

      {/* d) the stages */}
      <section aria-labelledby={ids.stages}>
        <h3 id={ids.stages} className={H3}>
          Stages
        </h3>
        <Ladder story={story} />
        <p className="mt-2 text-[0.95rem] font-bold text-ink">{story.nextStage}</p>
      </section>

      {/* e) what it has now, as the island draws it */}
      <section aria-labelledby={ids.has}>
        <h3 id={ids.has} className={H3}>
          What it has now
        </h3>
        <ul className="mt-2 grid grid-cols-3 gap-2">
          {story.hasLines.map((line, i) => {
            const h = story.has[i];
            return (
              <li key={line} className="rounded-2xl bg-surface-2 px-3 py-2.5 ring-1 ring-line">
                {h ? (
                  <>
                    <span className="block font-display text-2xl leading-none font-semibold text-ink tabular-nums">{h.n}</span>{' '}
                    <span className="mt-1 block text-sm leading-tight font-bold text-ink-soft">{h.n === 1 ? h.one : h.many}</span>
                  </>
                ) : (
                  <span className="block text-sm font-bold text-ink">{line}</span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {/* f) its story, oldest first */}
      <section aria-labelledby={ids.story}>
        <h3 id={ids.story} ref={storyHeading} tabIndex={-1} className={clsx(H3, 'outline-none')}>
          Its story
        </h3>
        <ol className="mt-2 flex flex-col">
          {story.events.map((e) => (
            <StoryItem key={e.kind === 'note' ? e.note.id : `${e.kind}-${e.day}-${e.kind === 'done' ? e.n : 0}`} event={e} species={story.species} onRemoved={(date) => {
              setSaid(`Your note from ${date} is removed.`);
              focusQuietly(storyHeading.current);
            }} />
          ))}
        </ol>
      </section>

      {/* g) a note for it */}
      <NoteForPlant story={story} today={today} headingId={ids.note} onSaid={setSaid} />

      {/* h) what to do next */}
      <Actions story={story} />

      <p role="status" className="sr-only">
        {said}
      </p>
    </div>
  );
}

/** b) One line from the companion about this plant (the same line all day), with its portrait. */
function MallowLine({ story, today }: { story: PlantStory; today: DateKey }) {
  const petName = useProfile((s) => s.petName).trim() || 'Mallow';
  const form = useProgress((s) => (s.hatched ? s.stage : 0));
  const line = storyLine({ name: story.name, species: story.species, stage: story.stage, place: story.place, grewToday: story.grewToday, has: story.has, pick: hashString(`${story.habitId}|${today}`) });
  return (
    <div className="flex items-end gap-2.5">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[radial-gradient(circle_at_50%_40%,#fffdf5,#e9f6d6)] dark:bg-[radial-gradient(circle_at_50%_40%,#35513d,#22382a)]" aria-hidden>
        <StagePortrait stage={Math.max(1, form)} size={42} />
      </span>
      <p className="min-w-0 flex-1 rounded-2xl rounded-bl-md bg-surface-2 px-3.5 py-2.5 text-[0.95rem] leading-snug font-semibold text-ink ring-1 ring-line" data-testid="plant-story-line">
        <span className="sr-only">{petName} says: </span>
        {line}
      </p>
    </div>
  );
}

/** d) seedling → leafy (7) → in bud (14) → rooted (21) → in bloom (66): each with this plant's own sticker. */
function Ladder({ story }: { story: PlantStory }) {
  return (
    <div className="relative mt-2">
      {/* (the rail behind the stickers) */}
      <span aria-hidden className="absolute inset-x-[10%] top-[23px] h-0.5 rounded-full bg-line hc:bg-ink" />
      <ol className="relative grid grid-cols-5 gap-1">
        {story.ladder.map((step) => (
          <li key={step.stage} aria-current={step.current ? 'step' : undefined} className="flex min-w-0 flex-col items-center text-center" data-stage={step.stage}>
            <span
              className={clsx(
                'relative grid size-[48px] shrink-0 place-items-center rounded-full',
                step.current ? 'bg-[#eef7e2] ring-[3px] ring-forest dark:bg-[#22382a] dark:ring-lime' : step.reached ? 'bg-surface-2 ring-1 ring-line' : 'border-2 border-dashed border-line bg-surface hc:border-ink',
              )}
            >
              <PlantStageArt species={story.species} stage={step.stage} size={40} tag={false} />
              {step.reached && !step.current && (
                <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-forest text-cream dark:bg-lime dark:text-forest" aria-hidden>
                  <Check size={12} strokeWidth={3.2} />
                </span>
              )}
            </span>
            <span className={clsx('mt-1.5 text-[0.78rem] leading-tight', step.current ? 'font-extrabold text-ink' : 'font-bold text-ink-soft')}>
              {step.name}
              <span className="sr-only">{step.current ? ', now' : step.reached ? ', reached' : ''}</span>
            </span>
            <span className="text-[0.7rem] font-bold text-ink-soft tabular-nums">{step.at === 0 ? 'Start' : `${step.at} days`}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** f) One dated line of its story; a note can be removed (it asks first, in place). */
function StoryItem({ event: e, species, onRemoved }: { event: StoryEvent; species: PlantStory['species']; onRemoved: (date: string) => void }) {
  const [asking, setAsking] = useState(false);
  const keepRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (asking) focusQuietly(keepRef.current);
  }, [asking]);
  let title: ReactNode;
  let body: ReactNode;
  let art: ReactNode = null;
  if (e.kind === 'note') {
    title = 'Your note';
    body = <span className="break-words">“{e.note.text}”</span>;
  } else {
    title = e.title;
    body = e.text;
    if (e.kind === 'done' && e.stage) art = <PlantStageArt species={species} stage={e.stage} size={30} tag={false} />;
    if (e.kind === 'planted') art = <PlantStageArt species={species} stage="seedling" size={30} tag={false} />;
  }
  const caption = e.kind === 'done' && e.title !== `Day ${e.n}` ? `Day ${e.n}` : null;
  return (
    <li className="flex gap-3 border-t border-line py-2.5 first:border-t-0" data-event={e.kind}>
      <span className="w-[4.6rem] shrink-0 pt-0.5 text-[0.8rem] leading-snug font-extrabold text-ink-soft tabular-nums">{e.date}</span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-[0.95rem] leading-snug font-bold text-ink">
          {art && (
            <span aria-hidden className="-my-1 shrink-0">
              {art}
            </span>
          )}
          <span>{title}</span>
          {caption && <span className="text-[0.78rem] font-bold text-ink-soft">· {caption}</span>}
        </p>
        <p className={clsx('mt-0.5 text-[0.9rem] leading-snug text-ink-soft', e.kind === 'note' ? 'font-semibold text-ink' : 'font-medium')}>{body}</p>
        {e.kind === 'note' &&
          (asking ? (
            <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Remove this note?">
              <span className="text-sm font-bold text-ink">Remove this note?</span>
              <Button ref={keepRef} size="sm" variant="secondary" onClick={() => setAsking(false)}>
                Keep it
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  usePlantNotes.getState().removeNote(e.note.id);
                  onRemoved(e.date);
                }}
              >
                Remove
              </Button>
            </div>
          ) : (
            <Button size="sm" variant="ghost" className="mt-1 -ml-2 px-3" aria-label={`Remove your note from ${e.date}`} onClick={() => setAsking(true)}>
              Remove
            </Button>
          ))}
      </div>
    </li>
  );
}

/** g) A note for this plant: one tap, or a line in your own words. Optional; kept on this device. */
function NoteForPlant({ story, today, headingId, onSaid }: { story: PlantStory; today: DateKey; headingId: string; onSaid: (s: string) => void }) {
  const inputId = useId();
  const hintId = useId();
  const [text, setText] = useState('');
  const todayNote = usePlantNotes((s) => s.notes.find((n) => n.habitId === story.habitId && n.day === today) ?? null);
  const choices = story.doneToday ? NOTE_CHOICES_DONE : NOTE_CHOICES_ANY;
  const keep = (words: string) => {
    const note: PlantNote | null = usePlantNotes.getState().addNote(story.habitId, today, words);
    if (note) onSaid(`Kept for today: “${note.text}”`);
  };
  const clean = cleanNote(text);
  const left = NOTE_MAX - text.length;
  return (
    <section aria-labelledby={headingId} className="rounded-2xl bg-surface-2 p-4 ring-1 ring-line">
      <h3 id={headingId} className={clsx(H3, 'flex items-center gap-2')}>
        <NotebookPen size={18} aria-hidden className="shrink-0 text-forest dark:text-lime" /> A note for this plant
      </h3>
      <p id={hintId} className="mt-0.5 text-sm font-semibold text-ink-soft">
        Optional. Notes stay on this device.
      </p>
      {todayNote && (
        <p className="mt-2 text-sm leading-snug text-ink" data-testid="plant-story-today-note">
          <span className="font-extrabold">Today’s note:</span> <span className="font-semibold break-words">“{todayNote.text}”</span>{' '}
          <span className="text-ink-soft">A new note today takes its place.</span>
        </p>
      )}
      <ul className="mt-3 flex flex-wrap gap-2" aria-label="Notes you can keep with one tap">
        {choices.map((c) => (
          <li key={c} className="list-none">
            <Button size="sm" variant="secondary" className="text-left" onClick={() => keep(`${c}.`)}>
              {c}
            </Button>
          </li>
        ))}
      </ul>
      <form
        className="mt-3"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!clean) return;
          keep(clean);
          setText('');
        }}
      >
        <label htmlFor={inputId} className="block text-sm font-bold text-ink">
          In your own words
        </label>
        <div className="mt-1.5 flex items-stretch gap-2">
          <input
            id={inputId}
            value={text}
            maxLength={NOTE_MAX}
            onChange={(ev) => setText(ev.target.value)}
            placeholder="A few words about it…"
            autoComplete="off"
            enterKeyHint="done"
            aria-describedby={hintId}
            className="min-h-12 w-full min-w-0 flex-1 rounded-2xl bg-surface px-4 py-2.5 text-base text-ink ring-1 ring-line outline-none transition placeholder:text-ink-faint focus:ring-2 focus:ring-primary"
          />
          <Button type="submit" size="sm" className="min-h-12 shrink-0" disabled={!clean} sfx={false}>
            Keep it
          </Button>
        </div>
        {left <= 30 && (
          <span className="mt-1 block text-xs font-bold text-ink-soft tabular-nums" aria-live="polite">
            {left} left
          </span>
        )}
      </form>
    </section>
  );
}

/** h) Show it on the island, open its habit, or say plainly where it is. */
function Actions({ story }: { story: PlantStory }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // without the 3D world there is no island to show
  const world = useWorldStatus((s) => !s.failed);
  const habitPage = `/habits/${story.habitId}`;
  const show = () => {
    setIslandFocus({ kind: 'plant', id: story.habitId });
    closePlantStory();
    // (the Island screen and Home show the island; anywhere else, Home does)
    const view = useStage.getState().view;
    if (view !== 'garden' && view !== 'home') navigate('/');
  };
  const canShow = world && story.place === 'island';
  const canOpen = story.habitExists && pathname !== habitPage;
  if (!story.where && !canShow && !canOpen) return null;
  return (
    <div className="flex flex-col gap-2">
      {story.where && (
        <p className="text-sm font-semibold text-ink-soft" data-testid="plant-story-where">
          {story.where}
        </p>
      )}
      {canShow && (
        <Button variant="secondary" block icon={<MapPin size={18} aria-hidden />} onClick={show}>
          Show me on the island
        </Button>
      )}
      {canOpen && (
        <Button
          variant="ghost"
          block
          onClick={() => {
            closePlantStory();
            navigate(habitPage);
          }}
        >
          Open its habit
        </Button>
      )}
    </div>
  );
}

export default PlantStorySheet;
