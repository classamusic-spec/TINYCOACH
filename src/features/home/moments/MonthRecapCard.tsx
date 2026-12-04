/**
 * The monthly recap card (arc batch): "Your November on the island", 3–5 plain observations from this device and one
 * line from the companion (rules: features/memories/monthRecap.ts; lines: features/home/lines/recap.ts). Its own lazy
 * chunk, loaded only when a recap is due (MonthRecapMoment.tsx), so the stores it reads (finds, islands, visitors)
 * never join Home's moments chunk or the first load. First-load pieces come from Home's `host` (host.ts).
 */
import { useEffect } from 'react';
import { gameEvents } from '@/game/core/events';
import { stageDef } from '@/game/rules/evolution';
import { findById } from '@/game/rules/finds';
import { isletDef } from '@/game/rules/islets';
import { postcardById, withoutRiding } from '@/game/rules/postcards';
import { VISITORS } from '@/game/rules/visitors';
import { seasonFor } from '@/game/world/seasons';
import { useFinds } from '@/stores/findsStore';
import { useHabits } from '@/stores/habitStore';
import { useIslands } from '@/stores/islandStore';
import { useMemories } from '@/stores/memoryStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSeasons } from '@/stores/seasonStore';
import { effectiveTimeZone, useSettings } from '@/stores/settingsStore';
import { useVisitors } from '@/stores/visitorStore';
// b7 energy: the month's low-energy days
import { useEnergy } from '@/stores/energyStore';
import { dateKey } from '@/utils/time';
import { monthRecap, seasonBeganIn, type MonthKey, type MonthRecap, type RecapKind } from '@/features/memories/monthRecap';
import { recapLine } from '@/features/home/lines/recap';
// (b7 marks) "Play your month": the island replays the month's marks (features/marks, its own lazy chunk)
import { startTimelapse } from '@/features/marks/timelapseStore';
import { preloadTimelapse } from '@/features/marks/TimelapseHost';
import { host } from './host';

/** Everything the recap reads, gathered from this device's stores (counts and names only; nothing leaves it). */
export function buildRecap(month: MonthKey): MonthRecap {
  const h = host();
  const s = useSettings.getState();
  const tz = effectiveTimeZone(s);
  const p = useProgress.getState();
  const habits = useHabits.getState();
  const day = (iso: string) => {
    const d = new Date(iso);
    return Number.isFinite(d.getTime()) ? dateKey(d, tz, s.dayStartHour) : '';
  };
  const first = Math.min(...p.evolutionHistory.map((e) => e.stage), Infinity);
  const riding = h.ridingPostcardId(h.useExpeditions.getState());
  const islands = useIslands.getState();
  const firstVisits = useVisitors.getState().firstVisits;
  return monthRecap({
    month,
    petName: useProfile.getState().petName,
    showedUpDays: p.showedUpDays,
    steps: Object.values(habits.completions),
    habits: habits.habits.filter((x) => !x.archived),
    forms: p.evolutionHistory.map((e) => ({ stage: e.stage, name: stageDef(e.stage).name, day: day(e.at), hatched: e.stage === first && e.stage <= 1 })),
    postcards: withoutRiding(p.postcards, riding).flatMap((c) => {
      const card = postcardById(c.id);
      return card ? [{ title: card.title, dateKey: c.dateKey }] : [];
    }),
    finds: useFinds.getState().found.flatMap((f) => {
      const find = findById(f.id);
      return find ? [{ name: find.name, dateKey: f.dateKey }] : [];
    }),
    islets: islands.islets.map((i) => ({ name: isletDef(i.id).name, day: i.day })),
    plants: islands.plants.map((x) => ({ name: x.name, rootedOn: x.rootedOn, bloomedOn: x.bloomedOn })),
    visitors: VISITORS.flatMap((v) => {
      const d = firstVisits[v.id];
      return d ? [{ name: v.name.toLowerCase(), day: d }] : [];
    }),
    notes: useMemories.getState().notes,
    // (the season line only when the island wears its seasons: the "Seasons on the island" setting)
    seasonBegan: useSeasons.getState().island ? seasonBeganIn(month, (d) => seasonFor(d, tz)) : null,
    lowDays: Object.entries(useEnergy.getState().days).flatMap(([d, e]) => (e === 'low' ? [d] : [])),
  });
}

/** A small drawn mark for each kind of observation (the app's own lucide icons, decorative). */
const DOT: Record<RecapKind, string> = {
  days: '#7bc043',
  energy: '#9fd468',
  form: '#f5b829',
  islet: '#5fa8e8',
  rooted: '#5fae4e',
  bloomed: '#f38db0',
  season: '#9ab8f0',
  habit: '#7bc043',
  postcards: '#f2a65a',
  finds: '#c9a26a',
  visitors: '#b58ad8',
  notes: '#e8b54a',
};

export function MonthRecapCard({ recap, onClose }: { recap: MonthRecap | null; onClose: () => void }) {
  const { Button, Dialog, StagePortrait, useNavigate } = host();
  const navigate = useNavigate();
  const pet = useProfile((s) => s.petName) || 'Mallow';
  const stage = useProgress((s) => s.stage);
  // (b7 marks) a month with tiny steps left marks on the island: it can play them back
  const month = recap?.month ?? null;
  const marked = useHabits((s) => !!month && Object.values(s.completions).some((c) => c.dateKey.startsWith(month)));
  useEffect(() => {
    if (marked) preloadTimelapse();
  }, [marked]);
  return (
    <Dialog
      open={!!recap}
      onClose={onClose}
      title={recap?.title ?? ''}
      actions={
        <>
          {marked && month && (
            <Button
              block
              onClick={() => {
                onClose();
                startTimelapse(month, 'recap', 'play', pet);
              }}
              sfx="ui_tap_confirm"
            >
              Play your month
            </Button>
          )}
          <Button block variant={marked ? 'secondary' : 'primary'} onClick={onClose} sfx="ui_tap_confirm">
            Close
          </Button>
          <Button
            block
            variant="soft"
            onClick={() => {
              const month = recap?.month;
              onClose();
              navigate(month ? `/memories?tab=book&month=${month}` : '/memories?tab=book');
            }}
          >
            Open the Memory Book
          </Button>
        </>
      }
    >
      {recap && (
        <div data-testid="month-recap">
          <div className="mt-1 mb-3 flex items-center gap-3 rounded-2xl bg-[radial-gradient(circle_at_30%_35%,#fffdf5,#f6ead0)] px-3 py-2.5 ring-1 ring-[#efdcb0] dark:bg-[radial-gradient(circle_at_30%_35%,#35503d,#22382a)] dark:ring-[#3c4e3f] hc:bg-surface hc:ring-ink">
            <StagePortrait stage={Math.max(1, stage)} size={64} />
            <p className="min-w-0 text-[0.95rem] font-semibold text-ink">
              <span className="sr-only">{pet} says: </span>“{recapLine(recap.month, recap.name)}”
            </p>
          </div>
          <ul className="flex flex-col gap-2" aria-label={`${recap.name} on the island`}>
            {recap.lines.map((l) => (
              <li key={l.kind} className="flex items-start gap-2.5 text-[0.95rem] leading-snug text-ink">
                <span className="mt-[0.42em] size-2.5 shrink-0 rounded-full ring-1 ring-black/10 hc:ring-ink" style={{ background: DOT[l.kind] }} aria-hidden />
                <span>{l.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Dialog>
  );
}

/** The card was shown: count it as a first-time moment for the on-device health ledger (Studio → Health). */
export function noteRecapShown(): void {
  gameEvents.emit('moment:shown', { kind: 'first-time' });
}
