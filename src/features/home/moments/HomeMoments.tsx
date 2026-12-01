/**
 * Home's quiet milestones, in one lazy chunk (HomeScreen loads it after the first screen; never in the first load):
 * - MorningWake: a tucked-in companion wakes by itself in the morning;
 * - VisitorArrivals: a garden visitor's first arrival gets a line and a toast;
 * - CollectionMoment: a postcard set, the album or the keepsake shelf completed;
 * - AnniversaryMoment: 50, 100, 200 and 365 days together.
 * Each waits its turn (calm.ts). First-load pieces come from Home's `host` (host.ts). Nothing here runs in Little
 * Sprouts.
 *
 * QA (`window.__TC_MOMENTS__`, also on production builds like the world's test hooks): `say(text)`, `wake()`, and
 * previews that change nothing saved: `visitor(id)`, `collection(key, ...more)`, `anniversary(days)`.
 */
import { useEffect, useState } from 'react';
import { ANNIVERSARIES, COLLECTION_KEYS, type CollectionKey } from '@/game/rules/moments';
import { VISITOR_IDS, type VisitorId } from '@/game/rules/visitors';
import { AnniversaryCard, AnniversaryMoment } from './AnniversaryMoment';
import { CollectionCard, CollectionMoment, type CollectionShow } from './CollectionMoment';
import { setHost, type MomentsHost } from './host';
import { MorningWake, wakeUp } from './MorningWake';
import { greetVisitor, VisitorArrivals } from './VisitorArrivals';

interface Preview {
  collection: CollectionShow | null;
  anniversary: number | null;
}

export function HomeMoments({ host }: { host: MomentsHost }) {
  setHost(host);
  const navigate = host.useNavigate();
  const [preview, setPreview] = useState<Preview>({ collection: null, anniversary: null });

  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__TC_MOMENTS__ = {
      say: (text: string) => host.usePetLineStore.getState().say(String(text)),
      wake: () => wakeUp(),
      visitor: (id: VisitorId) => VISITOR_IDS.includes(id) && greetVisitor(id, navigate, true),
      collection: (key: CollectionKey, ...more: CollectionKey[]) =>
        COLLECTION_KEYS.includes(key) && setPreview((p) => ({ ...p, collection: { lead: key, keys: [key, ...more] } })),
      anniversary: (days: number) => ANNIVERSARIES.includes(days) && setPreview((p) => ({ ...p, anniversary: days })),
    };
    return () => {
      delete w.__TC_MOMENTS__;
    };
  }, [navigate, host]);

  if (host.littleSproutsActive(window.location.pathname)) return null;
  return (
    <>
      <MorningWake />
      <VisitorArrivals />
      <CollectionMoment />
      <AnniversaryMoment />
      <CollectionCard show={preview.collection} onClose={() => setPreview((p) => ({ ...p, collection: null }))} />
      <AnniversaryCard days={preview.anniversary} onClose={() => setPreview((p) => ({ ...p, anniversary: null }))} />
    </>
  );
}
