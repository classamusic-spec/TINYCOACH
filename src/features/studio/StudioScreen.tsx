/**
 * Studio — design-review route (MASTER_SPEC §6 "component preview route").
 * Preview every evolution stage, animation, accessory, environment, and
 * time of day on the live 3D companion. Drag to orbit.
 *
 * b4 r3 (arc): the panel never covers Mallow. Wide screens dock it on the right, where its sections scroll inside it;
 * narrower screens rest it at the bottom, never taller than about half the screen. The studio publishes the free band
 * the panel leaves (and, during "Evolve preview", the evolution's card), and the camera frames the whole form there
 * (studioFrame.ts), the way Home frames Mallow above its sheet. On phones the four sections are two rows of two, so
 * none scrolls sideways at any text size, and the forms' row fades at the edge where there are more.
 *
 * b11 looks: the Accessories section starts with the forms' looks (classic, the four seasons, night; "As worn" follows
 * what the companion wears), so a look is one tap away while the forms' row above changes the form.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, Moon, Sparkles } from 'lucide-react';
import clsx from 'clsx';
import { useStage, useStageView } from '@/game/scene/stageStore';
import { MAX_STAGE, STAGES } from '@/game/rules/evolution';
import { ACTION_NAMES } from '@/game/pet/PetRig';
import { HAT_IDS } from '@/game/pet/hats';
import { FORM_LOOKS, type FormLook } from '@/game/rules/looks';
import { LOOK_LABELS } from '@/game/pet/looks';
import { Segmented, Slider } from '@/design-system';
import { useMediaQuery } from '@/accessibility/useMediaQuery';
import { sound } from '@/sound/soundEngine';
import { LoopHealthPanel } from './LoopHealthPanel';
import { useEdgeFade } from './useEdgeFade';

const ENVS = [
  { id: 'env-meadow', label: 'Sunny meadow' },
  { id: 'env-moonlight', label: 'Moonlight garden' },
  { id: 'env-greenhouse', label: 'Rainy greenhouse' },
  { id: 'env-woodland', label: 'Magical woodland' },
  { id: 'env-blossom', label: 'Honey bloom garden' },
  { id: 'env-starbloom', label: 'Starlight grove' },
  { id: 'env-prism', label: 'Prism isle' },
];

/** Screens wide enough to dock the panel on the right (desktops, and tablets or phones held sideways). */
const STUDIO_DOCKED = '(min-width: 1024px), (min-width: 640px) and (min-aspect-ratio: 4/3)';
/** A bottom panel this wide shows the four sections on one row. */
const ONE_ROW = '(min-width: 640px)';

const CHIP = 'min-h-11 shrink-0 rounded-full px-4 text-sm font-bold ring-1 ring-line';

export default function StudioScreen() {
  useStageView('studio');
  const setOverride = useStage((s) => s.setOverride);
  const trigger = useStage((s) => s.trigger);
  const startCinematic = useStage((s) => s.startCinematic);
  const endCinematic = useStage((s) => s.endCinematic);
  const cinematic = useStage((s) => s.cinematic);
  const setBand = useStage((s) => s.setBand);
  const [stage, setStage] = useState(1);
  const [hour, setHour] = useState(11);
  const [env, setEnv] = useState('env-meadow');
  const [hat, setHat] = useState<string | null>(null);
  const [asleep, setAsleep] = useState(false);
  // b11 looks: a look previewed on the form (null: the look it wears)
  const [look, setLook] = useState<FormLook | null>(null);
  const [tab, setTab] = useState<'pose' | 'look' | 'world' | 'health'>('pose');
  const docked = useMediaQuery(STUDIO_DOCKED);
  const oneRow = useMediaQuery(ONE_ROW) && !docked;

  useEffect(() => {
    setOverride({ stage, hour, environment: env, hat, asleep, ...(look ? { look } : {}) });
  }, [stage, hour, env, hat, asleep, look, setOverride]);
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
  // (b4 r3: from the evolution's swap on, the new form is the one on screen: the title and the forms' row say so)
  const evolvedTo = cinematic?.kind === 'evolve' && cinematic.phase !== 'charging' ? cinematic.to : null;
  const shown = evolvedTo ?? (rendered >= 0 ? rendered : stage);
  const def = STAGES[shown]!;

  // ---- the free band the camera frames Mallow in: under the header, above the panel (docked: left of it), and while
  // the evolution's card shows, above it (phones) or left of it too, where it rests (its offset: the slide-in moves it
  // with a transform)
  const header = useRef<HTMLElement>(null);
  const panel = useRef<HTMLElement>(null);
  const revealing = cinematic?.phase === 'reveal';
  useLayoutEffect(() => {
    const publish = () => {
      const h = header.current;
      const p = panel.current;
      if (!h || !p) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const r = p.getBoundingClientRect();
      const card = document.querySelector<HTMLElement>('[data-home-card]');
      const top = Math.min(0.4, (h.getBoundingClientRect().bottom + 8) / vh);
      if (docked) {
        const left = Math.min(r.left, card ? card.offsetLeft : Infinity);
        setBand({ top, bottom: 1 - 16 / vh, left: 0.02, right: Math.max(0.15, (left - 16) / vw) });
      } else {
        const bottom = Math.min(r.top, card ? card.offsetTop : Infinity);
        setBand({ top, bottom: Math.max(top + 0.15, (bottom - 8) / vh), left: 0, right: 1 });
      }
    };
    publish();
    // (the card comes in a portal of its own: measured again once it's there, and once it's gone)
    const t1 = window.setTimeout(publish, 60);
    const t2 = window.setTimeout(publish, 400);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(publish);
    if (header.current) ro?.observe(header.current);
    if (panel.current) ro?.observe(panel.current);
    window.addEventListener('resize', publish);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro?.disconnect();
      window.removeEventListener('resize', publish);
    };
  }, [docked, revealing, setBand]);
  useEffect(() => () => setBand(null), [setBand]);

  // ---- the forms' row scrolls on phones: it fades where there are more, and keeps the form shown in view
  const forms = useEdgeFade<HTMLDivElement>('x', docked);
  const row = forms.el;
  useEffect(() => {
    const on = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!row || !on || docked) return;
    const left = on.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft;
    if (left < row.scrollLeft || left + on.offsetWidth > row.scrollLeft + row.clientWidth) row.scrollTo({ left: Math.max(0, left - 24) });
  }, [row, shown, docked]);
  // ---- each section scrolls inside the panel (from its top), and fades at the bottom while there is more below
  const area = useEdgeFade<HTMLDivElement>('y', `${tab}:${docked}`);
  const areaEl = area.el;
  useEffect(() => {
    areaEl?.scrollTo({ top: 0 });
  }, [areaEl, tab]);

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col">
      <header ref={header} className="pointer-events-auto flex shrink-0 items-center gap-3 px-4 pt-[calc(var(--safe-top)+12px)]">
        <Link to="/settings" className="glass grid size-12 shrink-0 place-items-center rounded-full" aria-label="Back to settings">
          <ArrowLeft size={22} />
        </Link>
        <div className="glass min-w-0 rounded-2xl px-4 py-2">
          <p className="font-display text-lg leading-tight font-semibold text-ink">
            {def.name} <span className="text-sm font-bold whitespace-nowrap text-ink-soft">· Stage {shown}</span>
          </p>
          <p className="truncate text-xs font-semibold text-ink-soft">{def.tagline}</p>
        </div>
        <span className="glass ml-auto hidden shrink-0 rounded-full px-3 py-1.5 text-xs font-bold text-ink-soft sm:inline">Design studio · drag to orbit</span>
      </header>

      <div className={clsx('flex min-h-0 flex-1', docked ? 'justify-end px-4 pt-3 pb-[max(16px,var(--safe-bottom))]' : 'flex-col justify-end')}>
        <section
          ref={panel}
          data-studio-panel=""
          aria-label="Studio controls"
          className={clsx(
            // (on a short screen at a large text size, the whole panel scrolls once its section has shrunk to one row)
            'glass pointer-events-auto flex flex-col overflow-y-auto overscroll-contain rounded-[1.75rem]',
            docked ? 'h-full w-[min(26rem,40vw)] p-4' : 'mx-auto mb-[max(12px,var(--safe-bottom))] max-h-[46dvh] w-[min(100%-24px,760px)] p-3 sm:p-4',
          )}
        >
          <div
            ref={forms.ref}
            style={forms.style}
            className={clsx('mb-3 flex shrink-0 gap-2', docked ? 'flex-wrap' : 'no-scrollbar overflow-x-auto')}
          >
            {STAGES.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={shown === s.index}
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
          <div className="shrink-0">
            <Segmented
              label="Studio section"
              value={tab}
              onChange={setTab}
              grid={!oneRow}
              options={[
                { value: 'pose', label: 'Animations' },
                { value: 'look', label: 'Accessories' },
                { value: 'world', label: 'World' },
                { value: 'health', label: 'Health' },
              ]}
            />
          </div>
          <div
            ref={area.ref}
            style={area.style}
            data-studio-section=""
            className={clsx('mt-3 min-h-12 overflow-y-auto overscroll-contain', docked ? 'flex-1' : 'no-scrollbar h-[136px] shrink')}
          >
            {tab === 'pose' && (
              <div className="flex flex-wrap gap-2 pb-1">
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
                <button
                  type="button"
                  onClick={() => setAsleep((v) => !v)}
                  className={clsx('flex items-center gap-1.5', CHIP, asleep ? 'bg-cosmic text-white' : 'bg-surface text-ink')}
                >
                  <Moon size={16} /> {asleep ? 'Sleeping' : 'Sleep'}
                </button>
                {ACTION_NAMES.map((a) => (
                  <button
                    key={a}
                    type="button"
                    onClick={() => {
                      setAsleep(false);
                      trigger(a);
                    }}
                    className={clsx(CHIP, 'bg-surface text-ink capitalize active:scale-95')}
                  >
                    {a}
                  </button>
                ))}
              </div>
            )}
            {tab === 'look' && (
              <div className="pb-1">
                {/* b11 looks: the forms' looks (pet/looks.ts), then the hats */}
                <div role="group" aria-label="Look" className="flex flex-wrap gap-2">
                  {([null, ...FORM_LOOKS] as const).map((l) => (
                    <button
                      key={l ?? 'worn'}
                      type="button"
                      aria-pressed={look === l}
                      onClick={() => {
                        sound.play('ui_tap_soft');
                        setLook(l);
                      }}
                      className={clsx(CHIP, look === l ? 'bg-forest text-cream' : 'bg-surface text-ink')}
                    >
                      {l ? LOOK_LABELS[l] : 'As worn'}
                    </button>
                  ))}
                </div>
                <div role="group" aria-label="Accessory" className="mt-3 flex flex-wrap gap-2">
                  {[null, ...HAT_IDS].map((h) => (
                    <button
                      key={h ?? 'none'}
                      type="button"
                      aria-pressed={hat === h}
                      onClick={() => setHat(h)}
                      className={clsx(CHIP, 'capitalize', hat === h ? 'bg-forest text-cream' : 'bg-surface text-ink')}
                    >
                      {h ? h.replace('hat-', '').replace('-', ' ') : 'No accessory'}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {tab === 'world' && (
              <div className="pb-1">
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
                      aria-pressed={env === e.id}
                      onClick={() => setEnv(e.id)}
                      className={clsx(CHIP, env === e.id ? 'bg-forest text-cream' : 'bg-surface text-ink')}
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
    </div>
  );
}
