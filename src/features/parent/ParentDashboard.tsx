/**
 * Parent dashboard for Little Sprouts — adult-only, behind the parental gate.
 * Everything here is stored on this device only (tc.littleSprouts.v1).
 */
import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { ArrowLeft, Clock, KeyRound, LockOpen, Play, ShieldCheck, Sparkles, Trash2, Volume2 } from 'lucide-react';
import { Page } from '@/app/AppShell';
import { Button, Dialog, Segmented, Slider, Toggle, toast } from '@/design-system';
import { UiArt } from '@/design-system/stickers/ui';
import { sound } from '@/sound/soundEngine';
import { useLittleSprouts } from '@/game/toddler/local-storage/toddlerStore';
import { ACTIVITIES, activityDef } from '@/game/toddler/engine/activities';
import { WORLDS } from '@/game/toddler/worlds/worlds';
import { STICKERS } from '@/game/toddler/rewards/rewards';
import { ArtIcon } from '@/game/toddler/art/registry';
import { Sprout } from '@/game/toddler/art/Sprout';
import { Island } from '@/game/toddler/art/Island';
import { sayLine } from '@/game/toddler/engine/audio';
import { clearParentVerified } from '@/game/toddler/engine/gate';
import { listLittleSproutsKeys } from '@/game/toddler/local-storage/storage';
import { PinDialog } from './PinManager';

function Card({ title, icon, children, id }: { title: string; icon?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section className="card-soft p-5" aria-labelledby={id}>
      <h2 id={id} className="mb-3 flex items-center gap-2 text-lg font-semibold text-ink">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

const LIMIT_OPTIONS = [
  { value: '0', label: 'Off' },
  { value: '5', label: '5 min' },
  { value: '10', label: '10 min' },
  { value: '15', label: '15 min' },
];

export function ParentDashboard() {
  const navigate = useNavigate();
  const parent = useLittleSprouts((s) => s.parent);
  const progress = useLittleSprouts((s) => s.progress);
  const setParent = useLittleSprouts((s) => s.setParent);
  const toggleActivity = useLittleSprouts((s) => s.toggleActivity);
  const startSession = useLittleSprouts((s) => s.startSession);
  const clearPin = useLittleSprouts((s) => s.clearPin);
  const resetProgress = useLittleSprouts((s) => s.resetProgress);
  const deleteAll = useLittleSprouts((s) => s.deleteAll);
  const [pinOpen, setPinOpen] = useState(false);
  const [confirm, setConfirm] = useState<null | 'reset' | 'delete'>(null);

  const minutes = Math.round(progress.secondsPlayed / 60);
  const tried = ACTIVITIES.filter((a) => (progress.plays[a.id] ?? 0) > 0).length;
  const keys = useMemo(() => listLittleSproutsKeys(), [progress, parent]);

  const start = () => {
    // Play starts: the grown-up pass is spent and the dashboard leaves history, so Back can't reopen it.
    clearParentVerified();
    startSession();
    sayLine('toddler_voice_welcome');
    navigate('/little-sprouts', { replace: true });
  };

  return (
    <Page
      title="Little Sprouts"
      subtitle="Parent area · playtime settings"
      actions={
        <Button
          variant="soft"
          size="sm"
          icon={<ArrowLeft size={18} />}
          onClick={() => {
            clearParentVerified();
            navigate('/');
          }}
        >
          Tiny Coach
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <section className="relative overflow-hidden rounded-[var(--radius-card)] bg-[linear-gradient(160deg,#d8f2ff_0%,#eafbe0_55%,#fff4d6_100%)] p-5 ring-1 ring-line dark:bg-[linear-gradient(160deg,#1d3346,#1f3a2a)]">
          <div aria-hidden className="pointer-events-none absolute -right-6 -bottom-8 hidden w-56 opacity-95 sm:block">
            <Island world="sunny-garden" size="100%" />
          </div>
          <div className="relative flex items-center gap-3">
            <div className="w-20 shrink-0">
              <Sprout size="100%" expression="happy" />
            </div>
            <div>
              <p className="font-display text-2xl font-semibold text-ink">Ready to play?</p>
              <p className="text-sm text-ink-soft">For ages ~2–5 with a grown-up nearby. Works offline; nothing leaves this device.</p>
            </div>
          </div>
          <div className="relative mt-4 flex flex-col gap-3 sm:max-w-[60%]">
            <div>
              <p className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-ink-soft">
                <Clock size={16} /> Session limit
              </p>
              <Segmented
                label="Session limit"
                value={String(parent.sessionLimitMin)}
                options={LIMIT_OPTIONS}
                onChange={(v) => setParent({ sessionLimitMin: Number(v) })}
              />
            </div>
            <div className="rounded-2xl bg-white/60 px-3 dark:bg-white/5">
              <Toggle
                checked={parent.voice}
                onChange={(v) => setParent({ voice: v })}
                label="Spoken instructions"
                description="Uses this device’s built-in voice. Off until you turn it on."
              />
            </div>
            <Button size="xl" icon={<Play size={24} />} onClick={start} block>
              Start Little Sprouts
            </Button>
          </div>
        </section>

        <Card title="Activities" icon={<Sparkles size={20} className="text-honey" />} id="ps-acts">
          <p className="mb-2 text-sm text-ink-soft">Choose what shows up on the map. At least one stays on.</p>
          <div className="flex flex-col divide-y divide-line">
            {WORLDS.map((w) => (
              <div key={w.id} className="py-2">
                <p className="text-xs font-bold tracking-wide text-ink-faint uppercase">{w.name}</p>
                {w.activities.map((id) => {
                  const a = activityDef(id);
                  const on = parent.enabledActivities.includes(id);
                  const last = on && parent.enabledActivities.length === 1;
                  return (
                    <div key={id} className="flex items-center gap-3">
                      <span className="block w-10 shrink-0">
                        <ArtIcon art={a.icon} size={40} />
                      </span>
                      <div className="flex-1">
                        <Toggle checked={on} disabled={last} onChange={() => toggleActivity(id)} label={`${a.number} · ${a.name}`} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="mt-2 border-t border-line pt-2">
            <Toggle
              checked={parent.allWorldsOpen}
              onChange={(v) => setParent({ allWorldsOpen: v })}
              label="Open all worlds"
              description="Otherwise islands wake up as your child plays."
            />
          </div>
        </Card>

        <Card title="Difficulty" id="ps-diff">
          <div className="flex flex-col gap-4">
            <div>
              <p className="mb-1.5 text-sm font-bold text-ink-soft">Counting Garden goes up to</p>
              <Segmented
                label="Counting maximum"
                value={String(parent.countingMax)}
                options={[
                  { value: '3', label: '3' },
                  { value: '5', label: '5' },
                  { value: '10', label: '10' },
                ]}
                onChange={(v) => setParent({ countingMax: Number(v) })}
              />
            </div>
            <div>
              <p className="mb-1.5 text-sm font-bold text-ink-soft">Garden Memory pairs</p>
              <Segmented
                label="Memory pairs"
                value={String(parent.memoryPairs)}
                options={[
                  { value: '2', label: '2 pairs' },
                  { value: '3', label: '3 pairs' },
                  { value: '4', label: '4 pairs' },
                ]}
                onChange={(v) => setParent({ memoryPairs: Number(v) })}
              />
            </div>
          </div>
        </Card>

        <Card title="Sound & motion" icon={<Volume2 size={20} className="text-dew" />} id="ps-sound">
          <Slider
            label="Little Sprouts volume"
            value={parent.volume}
            onChange={(v) => setParent({ volume: v })}
            min={0}
            max={1}
            step={0.05}
          />
          {sound.isMuted && <p className="text-sm text-ink-soft">Sound is currently muted in Tiny Coach settings.</p>}
          <Toggle
            checked={parent.reducedMotion}
            onChange={(v) => setParent({ reducedMotion: v })}
            label="Reduce motion"
            description="Calmer animations, no floating or bouncing."
          />
        </Card>

        <Card title="Playtime summary" id="ps-summary">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['Minutes played', minutes],
              ['Sessions', progress.sessionsPlayed],
              ['Stars', progress.stars],
              ['Stickers', `${progress.stickers.length}/${STICKERS.length}`],
            ].map(([label, value]) => (
              <div key={label as string} className="rounded-2xl bg-surface-2 p-3 text-center">
                <dt className="text-xs font-bold text-ink-soft">{label}</dt>
                <dd className="tabular font-display text-2xl font-semibold text-ink">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-sm font-semibold text-ink">
            Activities tried: {tried} of {ACTIVITIES.length}
          </p>
          <ul className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-sm text-ink-soft sm:grid-cols-2">
            {ACTIVITIES.map((a) => (
              <li key={a.id} className="flex justify-between">
                <span>{a.name}</span>
                <span className="tabular">{progress.completions[a.id] ?? 0} finished</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-faint">Only these counts are kept — no names, feelings, recordings, photos, or location.</p>
        </Card>

        <Card title="Parent PIN" icon={<KeyRound size={20} className="text-forest dark:text-lime" />} id="ps-pin">
          <p className="text-sm text-ink-soft">
            {parent.pinHash
              ? 'A PIN is set. You’ll enter it after the press-and-hold to leave Little Sprouts.'
              : 'Without a PIN, the gate asks a grown-up math question instead.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setPinOpen(true)}>
              {parent.pinHash ? 'Change PIN' : 'Set a PIN'}
            </Button>
            {parent.pinHash && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  clearPin();
                  toast({ title: 'PIN removed', icon: <LockOpen size={22} className="block" /> });
                }}
              >
                Remove PIN
              </Button>
            )}
          </div>
        </Card>

        <Card title="Privacy" icon={<ShieldCheck size={20} className="text-moss" />} id="ps-privacy">
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-soft">
            <li>Little Sprouts runs on this device. It makes no network requests, shows no ads, and has nothing to buy.</li>
            <li>No AI, no chat, no microphone, camera, or location. No child names or profiles.</li>
            <li>Spoken instructions use your device’s built-in voice only.</li>
            <li>
              Stored here: settings, play counts, stars, and stickers under{' '}
              <code className="rounded bg-surface-2 px-1">{keys[0] ?? 'tc.littleSprouts.v1'}</code>.
            </li>
            <li>The parental gate is a convenience lock for little hands — it isn’t a legal consent tool.</li>
          </ul>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => setConfirm('reset')}>
              Reset progress
            </Button>
            <Button variant="danger" size="sm" icon={<Trash2 size={16} />} onClick={() => setConfirm('delete')}>
              Delete Little Sprouts data
            </Button>
          </div>
        </Card>
      </div>

      <PinDialog open={pinOpen} onClose={() => setPinOpen(false)} />
      <Dialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === 'delete' ? 'Delete all Little Sprouts data?' : 'Reset progress?'}
        actions={
          <>
            <Button
              variant="danger"
              block
              onClick={() => {
                if (confirm === 'delete') {
                  deleteAll();
                  toast({ title: 'Little Sprouts data deleted', icon: <UiArt name="broom" /> });
                } else {
                  resetProgress();
                  toast({ title: 'Progress reset', icon: <UiArt name="sprout" /> });
                }
                setConfirm(null);
              }}
            >
              {confirm === 'delete' ? 'Delete everything' : 'Reset progress'}
            </Button>
            <Button variant="ghost" block onClick={() => setConfirm(null)}>
              Cancel
            </Button>
          </>
        }
      >
        {confirm === 'delete'
          ? 'Stars, stickers, play counts, settings, and the parent PIN will be removed from this device. Your own Tiny Coach data is not touched.'
          : 'Stars, stickers, and play counts go back to zero. Your settings and PIN stay.'}
      </Dialog>
    </Page>
  );
}
