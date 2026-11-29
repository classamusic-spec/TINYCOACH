/**
 * Studio — design-review route (MASTER_SPEC §6 "component preview route").
 * Preview every evolution stage, animation, accessory, environment, and
 * time of day on the live 3D companion. Drag to orbit.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, Moon, Sparkles } from 'lucide-react';
import clsx from 'clsx';
import { useStage, useStageView } from '@/game/scene/stageStore';
import { MAX_STAGE, STAGES } from '@/game/rules/evolution';
import { ACTION_NAMES } from '@/game/pet/PetRig';
import { HAT_IDS } from '@/game/pet/hats';
import { Segmented, Slider } from '@/design-system';
import { sound } from '@/sound/soundEngine';
import { LoopHealthPanel } from './LoopHealthPanel';

const ENVS = [
  { id: 'env-meadow', label: 'Sunny meadow' },
  { id: 'env-moonlight', label: 'Moonlight garden' },
  { id: 'env-greenhouse', label: 'Rainy greenhouse' },
  { id: 'env-woodland', label: 'Magical woodland' },
  { id: 'env-blossom', label: 'Honey bloom garden' },
  { id: 'env-starbloom', label: 'Starlight grove' },
  { id: 'env-prism', label: 'Prism isle' },
];

export default function StudioScreen() {
  useStageView('studio');
  const setOverride = useStage((s) => s.setOverride);
  const trigger = useStage((s) => s.trigger);
  const startCinematic = useStage((s) => s.startCinematic);
  const endCinematic = useStage((s) => s.endCinematic);
  const cinematic = useStage((s) => s.cinematic);
  const [stage, setStage] = useState(1);
  const [hour, setHour] = useState(11);
  const [env, setEnv] = useState('env-meadow');
  const [hat, setHat] = useState<string | null>(null);
  const [asleep, setAsleep] = useState(false);
  const [tab, setTab] = useState<'pose' | 'look' | 'world' | 'health'>('pose');

  useEffect(() => {
    setOverride({ stage, hour, environment: env, hat, asleep });
  }, [stage, hour, env, hat, asleep, setOverride]);
  useEffect(() => () => setOverride(null), [setOverride]);
  useEffect(() => {
    if (cinematic?.phase === 'reveal') {
      const t = window.setTimeout(() => {
        setStage(cinematic.to);
        endCinematic();
      }, 2200);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [cinematic, endCinematic]);

  const rendered = useStage((s) => s.renderedStage);
  const shown = rendered >= 0 ? rendered : stage;
  const def = STAGES[shown]!;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      <header className="pointer-events-auto flex items-center gap-3 px-4 pt-[calc(var(--safe-top)+12px)]">
        <Link to="/settings" className="glass grid size-12 shrink-0 place-items-center rounded-full" aria-label="Back to settings">
          <ArrowLeft size={22} />
        </Link>
        <div className="glass min-w-0 rounded-2xl px-4 py-2">
          <p className="font-display text-lg leading-tight font-semibold text-ink">
            {def.name} <span className="text-sm font-bold text-ink-soft">· Stage {shown}</span>
          </p>
          <p className="truncate text-xs font-semibold text-ink-soft">{def.tagline}</p>
        </div>
        <span className="glass ml-auto hidden rounded-full px-3 py-1.5 text-xs font-bold text-ink-soft sm:inline">Design studio · drag to orbit</span>
      </header>

      <section className="glass pointer-events-auto mx-auto mb-[max(12px,var(--safe-bottom))] w-[min(100%-24px,760px)] rounded-[1.75rem] p-4">
        <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
          {STAGES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                sound.play('ui_tap_soft');
                setStage(s.index);
              }}
              className={clsx(
                'min-h-11 shrink-0 rounded-full px-4 text-sm font-bold transition',
                shown === s.index ? 'bg-forest text-cream' : 'bg-surface/80 text-ink ring-1 ring-line',
              )}
            >
              {s.index}. {s.name}
            </button>
          ))}
        </div>
        <Segmented
          label="Studio section"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'pose', label: 'Animations' },
            { value: 'look', label: 'Accessories' },
            { value: 'world', label: 'World' },
            { value: 'health', label: 'Health' },
          ]}
        />
        <div className="mt-3 sm:min-h-[112px]">
          {tab === 'pose' && (
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
              {ACTION_NAMES.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => {
                    setAsleep(false);
                    trigger(a);
                  }}
                  className="min-h-11 shrink-0 rounded-full bg-surface px-4 text-sm font-bold text-ink capitalize ring-1 ring-line active:scale-95"
                >
                  {a}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setAsleep((v) => !v)}
                className={clsx(
                  'flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-bold ring-1 ring-line',
                  asleep ? 'bg-cosmic text-white' : 'bg-surface text-ink',
                )}
              >
                <Moon size={16} /> {asleep ? 'Sleeping' : 'Sleep'}
              </button>
              <button
                type="button"
                disabled={stage >= MAX_STAGE || stage < 1 || !!cinematic}
                onClick={() => {
                  sound.play('evolution_charge', { force: true });
                  startCinematic('evolve', stage, stage + 1);
                }}
                className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-[linear-gradient(180deg,#ffe07a,#f5b829)] px-4 text-sm font-bold text-[#4a3205] disabled:opacity-40"
              >
                <Sparkles size={16} /> Evolve preview
              </button>
            </div>
          )}
          {tab === 'look' && (
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
              {[null, ...HAT_IDS].map((h) => (
                <button
                  key={h ?? 'none'}
                  type="button"
                  onClick={() => setHat(h)}
                  className={clsx(
                    'min-h-11 shrink-0 rounded-full px-4 text-sm font-bold capitalize ring-1 ring-line',
                    hat === h ? 'bg-forest text-cream' : 'bg-surface text-ink',
                  )}
                >
                  {h ? h.replace('hat-', '').replace('-', ' ') : 'No accessory'}
                </button>
              ))}
            </div>
          )}
          {tab === 'world' && (
            <div>
              <Slider
                label="Time of day"
                value={hour}
                min={0}
                max={23.9}
                step={0.1}
                onChange={setHour}
                format={(v) => `${String(Math.floor(v)).padStart(2, '0')}:${String(Math.floor((v % 1) * 60)).padStart(2, '0')}`}
              />
              <div className="mt-1 flex flex-wrap gap-2">
                {ENVS.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => setEnv(e.id)}
                    className={clsx(
                      'min-h-11 rounded-full px-4 text-sm font-bold ring-1 ring-line',
                      env === e.id ? 'bg-forest text-cream' : 'bg-surface text-ink',
                    )}
                  >
                    {e.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {tab === 'health' && <LoopHealthPanel />}
        </div>
      </section>
    </div>
  );
}
