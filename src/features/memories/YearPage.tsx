/**
 * Memories → Our year: the time together on one page, kept on this device (rules: year.ts). The days you showed up,
 * month by month (only what happened; a quiet month simply isn't there), the forms reached and when, what was
 * collected, the favorite kind of care and the first paper in the Memory Jar. Loaded on its own (MemoriesScreen).
 */
import { useMemo, type ReactNode } from 'react';
import clsx from 'clsx';
import { StoryArt, type StorySticker } from '@/design-system/stickers/story';
import { careLabel } from '@/game/rules/bond';
import type { CareAction } from '@/game/rules/care';
import { stageDef } from '@/game/rules/evolution';
import { withoutRiding } from '@/game/rules/postcards';
import { todayKey } from '@/game/services/progression';
import { StagePortrait } from '@/features/home/StagePortrait';
import { useBond } from '@/stores/bondStore';
import { ridingPostcardId, useExpeditions } from '@/stores/expeditionStore';
import { noteDate, useMemories } from '@/stores/memoryStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { useVisitors } from '@/stores/visitorStore';
import { dateKey } from '@/utils/time';
import { MemoryPaper } from './MemoryJar';
import { YEAR_DAYS, yearSummary } from './year';

const CARE_ART: Record<CareAction, StorySticker> = { water: 'watering-can', sunlight: 'sun', play: 'balloon', tuck: 'moon', pat: 'hearts', feed: 'strawberry' };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5">
      <h3 className="mb-2 text-[0.75rem] font-extrabold tracking-[0.08em] text-[#7d5f22] uppercase dark:text-[#e6c77a]">{title}</h3>
      {children}
    </section>
  );
}

function Tile({ sticker, n, one, many }: { sticker: StorySticker; n: number; one: string; many: string }) {
  return (
    <li className="flex min-w-0 items-center gap-2 rounded-2xl bg-white/65 px-3 py-2 dark:bg-white/5">
      <StoryArt sticker={sticker} size={30} className="-my-1 shrink-0" />
      <span className="min-w-0 leading-tight">
        <span className="block font-display text-lg font-semibold tabular-nums">{n}</span>
        <span className="block text-[0.74rem] font-bold opacity-80">{n === 1 ? one : many}</span>
      </span>
    </li>
  );
}

export function YearPage() {
  const pet = useProfile((s) => s.petName) || 'Mallow';
  const flowers = useProfile((s) => s.pressedFlowers);
  const showedUpDays = useProgress((s) => s.showedUpDays);
  const evolutionHistory = useProgress((s) => s.evolutionHistory);
  const allPostcards = useProgress((s) => s.postcards);
  const stage = useProgress((s) => s.stage);
  const riding = useExpeditions(ridingPostcardId);
  const finds = useExpeditions((s) => s.keepsakes);
  const told = useExpeditions((s) => s.history);
  const notes = useMemories((s) => s.notes);
  const favorite = useBond((s) => s.favorite);
  const firstVisits = useVisitors((s) => s.firstVisits);
  const timeZone = useSettings((s) => s.timeZone);
  const dayStartHour = useSettings((s) => s.dayStartHour);
  const today = todayKey();

  const year = useMemo(() => {
    const evolution = evolutionHistory.flatMap((e) => {
      const d = new Date(e.at);
      return Number.isFinite(d.getTime()) ? [{ stage: e.stage, day: dateKey(d, timeZone, dayStartHour) }] : [];
    });
    return yearSummary({
      today,
      hatchDay: evolution[0]?.day ?? null,
      showedUpDays,
      evolution,
      postcards: withoutRiding(allPostcards, riding),
      keepsakes: finds,
      stories: told,
      notes,
      favoriteCare: favorite,
      visitors: Object.values(firstVisits),
      flowers,
    });
  }, [today, evolutionHistory, timeZone, dayStartHour, showedUpDays, allPostcards, riding, finds, told, notes, favorite, firstVisits, flowers]);

  const most = Math.max(1, ...year.months.map((m) => m.days));
  const multiYear = year.from.slice(0, 4) !== year.to.slice(0, 4);
  const tiles = (
    [
      ['envelope-heart', year.postcards, 'postcard', 'postcards'],
      ['backpack', year.keepsakes, 'keepsake', 'keepsakes'],
      ['book', year.stories, 'story told', 'stories told'],
      ['flower-pink', year.flowers, 'pressed flower', 'pressed flowers'],
      ['bunny', year.visitors, 'visitor met', 'visitors met'],
    ] as const
  ).filter(([, n]) => n > 0);
  const long = { month: 'long', day: 'numeric', year: 'numeric' } as const;
  const since = noteDate(year.from, long);
  // The first year, once it's whole, is dated by its own days (the page is about that year, not the days since).
  const span =
    year.daysTogether >= YEAR_DAYS
      ? `${since} – ${noteDate(year.to, long)}`
      : `Since ${since} · ${year.daysTogether} ${year.daysTogether === 1 ? 'day' : 'days'} together`;

  return (
    <article
      aria-labelledby="year-title"
      className="relative overflow-hidden rounded-[1.75rem] bg-[linear-gradient(180deg,#fffdf7_0%,#fff5e0_100%)] px-5 pt-6 pb-6 text-[#3f3420] shadow-[0_18px_40px_-26px_rgba(80,60,20,0.6),inset_10px_0_18px_-14px_rgba(120,90,40,0.35)] ring-1 ring-[#efdcb0] dark:bg-[linear-gradient(180deg,#1f2c22_0%,#192419_100%)] dark:text-cream dark:ring-[#3c4e3f] dark:shadow-[0_18px_40px_-26px_rgba(0,0,0,0.8),inset_10px_0_18px_-14px_rgba(0,0,0,0.6)]"
    >
      <header className="flex flex-col items-center text-center">
        <div className="grid size-28 place-items-center rounded-full bg-[radial-gradient(circle_at_50%_40%,#ffffff_0%,#fff1c9_70%,transparent_72%)] dark:bg-[radial-gradient(circle_at_50%_40%,#35503d_0%,#22362a_70%,transparent_72%)]">
          <StagePortrait stage={Math.max(1, stage)} size={96} title={`${pet} the ${stageDef(Math.max(1, stage)).name}`} />
        </div>
        <p className="mt-1 text-[0.75rem] font-extrabold tracking-[0.08em] text-[#7d5f22] uppercase dark:text-[#e6c77a]">{pet} and you</p>
        <h2 id="year-title" className="font-display text-[1.75rem] leading-tight font-semibold">
          {year.title}
        </h2>
        <p className="mt-1 text-sm font-bold opacity-80">{span}</p>
        {year.showedUp > 0 && (
          <p className="mt-3 max-w-[22rem] font-display text-[1.2rem] leading-snug font-semibold text-balance">
            You showed up on {year.showedUp} {year.showedUp === 1 ? 'day' : 'days'}. Every one of them counted.
          </p>
        )}
      </header>

      {year.months.length > 0 && (
        <Section title="Days you showed up">
          <ul className="flex flex-col gap-1.5" aria-label="Days you showed up, by month">
            {year.months.map((m) => (
              <li key={m.month} className="flex items-center gap-3">
                <span className="w-24 shrink-0 text-sm leading-tight font-bold">
                  {m.name}
                  {multiYear && <span className="block text-[0.7rem] opacity-75">{m.year}</span>}
                </span>
                <span className="h-3 min-w-0 flex-1" aria-hidden>
                  <span className="block h-3 rounded-full bg-[linear-gradient(90deg,#b8ec7c,#6fc04a)]" style={{ width: `${Math.max(8, (m.days / most) * 100)}%` }} />
                </span>
                <span className="w-16 shrink-0 text-right text-sm font-extrabold tabular-nums">
                  {m.days} {m.days === 1 ? 'day' : 'days'}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {year.forms.length > 0 && (
        <Section title={year.forms.length === 1 ? 'A form' : 'Forms along the way'}>
          <ul className="flex flex-col gap-2">
            {year.forms.map((f) => (
              <li key={`${f.stage}-${f.day}`} className="flex items-center gap-3 rounded-2xl bg-white/65 px-3 py-2 dark:bg-white/5">
                <StagePortrait stage={f.stage} size={40} />
                <span className="min-w-0 flex-1 font-bold">{f.hatched ? `Hatched as a ${f.name}` : `Grew into a ${f.name}`}</span>
                <span className="shrink-0 text-sm font-semibold opacity-75">
                  {noteDate(f.day, multiYear ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' })}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {tiles.length > 0 && (
        <Section title="Gathered together">
          <ul className={clsx('grid gap-2', tiles.length === 1 ? 'grid-cols-1' : 'grid-cols-2')}>
            {tiles.map(([sticker, n, one, many]) => (
              <Tile key={sticker} sticker={sticker} n={n} one={one} many={many} />
            ))}
          </ul>
        </Section>
      )}

      {year.favoriteCare && (
        <Section title="Favorite care">
          <p className="flex items-center gap-2.5 font-bold">
            <StoryArt sticker={CARE_ART[year.favoriteCare]} size={34} className="-my-1 shrink-0" />
            {careLabel(year.favoriteCare)}, {pet}’s favorite.
          </p>
        </Section>
      )}

      {year.firstNote && (
        <Section title="The first paper in the jar">
          <MemoryPaper note={year.firstNote} tilt={-0.6} />
        </Section>
      )}

      <p className="mt-6 text-center text-xs font-bold opacity-70">Kept on this device, just for you.</p>
    </article>
  );
}

export default YearPage;
