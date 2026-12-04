/**
 * Home's quiet milestones, in one lazy chunk (HomeScreen loads it after the first screen; never in the first load):
 * - MorningWake: a tucked-in companion wakes by itself in the morning;
 * - VisitorArrivals: a garden visitor's first arrival gets a line and a toast;
 * - CollectionMoment: a postcard set, the album or the keepsake shelf completed;
 * - AnniversaryMoment: 50, 100, 200 and 365 days together;
 * - TomorrowLine: on the first day, after a tiny step, Mallow's plan for tomorrow (once ever);
 * - MonthRecapMoment (arc): on the first calm visit of a new month, last month's recap card (once a month);
 * - MorningReveal (b7 morning): on the first calm open of a day, what changed on the island overnight (once a day).
 * Each waits its turn (calm.ts). First-load pieces come from Home's `host` (host.ts). Nothing here runs in Little
 * Sprouts.
 *
 * QA (`window.__TC_MOMENTS__`, also on production builds like the world's test hooks): `say(text)`, `wake()`, and
 * previews that change nothing saved: `visitor(id)`, `collection(key, ...more)`, `anniversary(days)`, `recap(month?)`
 * (arc: a month's recap card, `YYYY-MM`, last month by default, shown even with fewer than 3 things). `away(days)`
 * does change the save: it reloads as if your last visit was `days` ago, with the week's card, the weekly gift and the
 * monthly fresh start all unmarked (3 → the gift and its pressed flower, 9 → Week in bloom too, 20 → "A fresh start?").
 * b7 energy: `energy()` shows the day's energy question now (only an answer is saved).
 * (b7 morning) `morning(kind?)` previews the morning reveal now (nothing saved): what it would show today, or one kind
 * (`weather`, `plant`, `visitor`, `find`, `mailbox`, `night`, `frost`, `dew`, `flower`); it returns what it showed.
 */
import { useEffect, useState } from 'react';
import { ANNIVERSARIES, COLLECTION_KEYS, type CollectionKey } from '@/game/rules/moments';
import { addDays } from '@/utils/time';
import { VISITOR_IDS, type VisitorId } from '@/game/rules/visitors';
import { AnniversaryCard, AnniversaryMoment } from './AnniversaryMoment';
import { CollectionCard, CollectionMoment, type CollectionShow } from './CollectionMoment';
import { setHost, type MomentsHost } from './host';
import { MorningWake, wakeUp } from './MorningWake';
import { greetVisitor, VisitorArrivals } from './VisitorArrivals';
import { TomorrowLine } from './TomorrowLine';
// arc: the monthly recap (its card loads in its own chunk when due)
import { loadRecap, MonthRecapMoment, type RecapCardComponent } from './MonthRecapMoment';
import { monthBeforeDay, type MonthRecap } from '@/features/memories/monthRecap';
// flavor pass (shell): the quiet note when parts of the app appear, the "what moved" note (features/disclosure), and
// the first-run tour with its "Show me" spotlights (not part of every first load any more)
import { IntroNotes } from '@/features/disclosure/IntroNotes';
import { CoachMarks } from '../CoachMarks';
// b7 energy: the day's question ("How’s your energy today?"), the `energy` turn after the morning reveal
import { EnergyMoment, previewEnergy } from '@/features/energy/EnergyMoment';
// b7 morning: the morning reveal (what changed on the island overnight)
import { MorningReveal, previewReveal } from './MorningReveal';

/** QA: edit the saved envelopes directly (no store is mid-write on a QA call), then start Home again. */
function away(days: number, today: string) {
  const edit = (key: string, patch: Record<string, unknown>) => {
    const env = JSON.parse(localStorage.getItem(key) ?? 'null') as { state?: object } | null;
    if (env?.state) localStorage.setItem(key, JSON.stringify({ ...env, state: { ...env.state, ...patch } }));
  };
  edit('tc.profile.v1', { lastActiveDay: addDays(today, -Math.max(2, Math.floor(days) || 2)), welcomedOn: null, freshStartOn: null });
  edit('tc.memories.v1', { weekCardWeek: null });
  window.location.assign('/');
}

interface Preview {
  collection: CollectionShow | null;
  anniversary: number | null;
  /** arc: a recap card preview (QA). */
  recap: { recap: MonthRecap; Card: RecapCardComponent } | null;
}

export function HomeMoments({ host }: { host: MomentsHost }) {
  setHost(host);
  const navigate = host.useNavigate();
  const [preview, setPreview] = useState<Preview>({ collection: null, anniversary: null, recap: null });

  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__TC_MOMENTS__ = {
      say: (text: string) => host.usePetLineStore.getState().say(String(text)),
      wake: () => wakeUp(),
      visitor: (id: VisitorId) => VISITOR_IDS.includes(id) && greetVisitor(id, navigate, true),
      collection: (key: CollectionKey, ...more: CollectionKey[]) =>
        COLLECTION_KEYS.includes(key) && setPreview((p) => ({ ...p, collection: { lead: key, keys: [key, ...more] } })),
      anniversary: (days: number) => ANNIVERSARIES.includes(days) && setPreview((p) => ({ ...p, anniversary: days })),
      recap: (month?: string) =>
        void loadRecap(typeof month === 'string' && /^\d{4}-\d{2}$/.test(month) ? month : monthBeforeDay(host.todayKey())).then(
          (r) => r && setPreview((p) => ({ ...p, recap: { recap: r.recap, Card: r.Card } })),
        ),
      away: (days: number) => away(Number(days), host.todayKey()),
      energy: () => previewEnergy(),
      morning: (kind?: string) => {
        const r = previewReveal(typeof kind === 'string' ? kind : undefined);
        return r ? { kind: r.kind, weather: r.weather ?? null, line: r.line } : null;
      },
    };
    return () => {
      delete w.__TC_MOMENTS__;
    };
  }, [navigate, host]);

  if (host.littleSproutsActive(window.location.pathname)) return null;
  return (
    <>
      <MorningWake />
      <MorningReveal />
      <EnergyMoment />
      <VisitorArrivals />
      <CollectionMoment />
      <AnniversaryMoment />
      <TomorrowLine />
      <MonthRecapMoment />
      <IntroNotes />
      <CoachMarks />
      <CollectionCard show={preview.collection} onClose={() => setPreview((p) => ({ ...p, collection: null }))} />
      <AnniversaryCard days={preview.anniversary} onClose={() => setPreview((p) => ({ ...p, anniversary: null }))} />
      {preview.recap && <preview.recap.Card recap={preview.recap.recap} onClose={() => setPreview((p) => ({ ...p, recap: null }))} />}
    </>
  );
}
