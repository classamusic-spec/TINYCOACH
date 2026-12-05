import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import clsx from 'clsx';
import { ChevronLeft, ChevronRight, Download, Lock, Trash2, HeartHandshake } from 'lucide-react';
import { Button, Dialog, DewdropIcon, IconButton, LeafXpIcon, Segmented, toast } from '@/design-system';
import { UiArt } from '@/design-system/stickers/ui';
import { MOOD_IDS, useMood, type MoodEntry, type MoodId } from '@/stores/moodStore';
import { useSettings } from '@/stores/settingsStore';
import { deleteMoodEntry, exportMoodJson, LOW_MOODS, logMood, type LogMoodResult } from '@/game/services/moodService';
import { todayKey } from '@/game/services/progression';
import { downloadJson } from '@/features/settings/dataTools';
import { TopBar, useGoBack, Portal } from '@/features/settings/chrome';
import { sound } from '@/sound/soundEngine';
import { addDays, weekdayOfKey } from '@/utils/time';
import { MoodFace } from './MoodFace';
import { INTENSITY_LABELS, MOODS } from './moods';
import { openTool } from '@/features/focus/todayTools';
// calm: the optional sensory check-in after a mood check-in (features/calm)
import { SenseCheck } from '@/features/calm/SenseCheck';
// b7 energy: the day's energy, as a plain fact beside the day's check-ins
import { useEnergy } from '@/stores/energyStore';
import { ENERGY_WORDS } from '@/features/energy/actions';

type Tab = 'checkin' | 'history';

/** Literal language (calm batch): each suggestion's button says exactly what it does (it used to be "Try it"). */
const ACTION_LABEL: Record<string, string> = {
  'focus-breathe': 'Breathe for 2 minutes',
  'focus-2': 'Start a 2-minute timer',
  dump: 'Open the brain dump',
  water: 'Open Habits',
  habits: 'Open Habits',
};

export default function MoodScreen() {
  const goBack = useGoBack('/');
  const [tab, setTab] = useState<Tab>('checkin');
  return (
    <main className="relative z-10 min-h-dvh bg-bg safe-px pt-[calc(var(--safe-top)+10px)] pb-[calc(var(--safe-bottom)+28px)]">
      <div className="mx-auto w-full max-w-xl">
        <TopBar onBack={goBack} title="Check in" />
        <div className="mt-2 mb-5">
          <Segmented<Tab>
            label="Mood views"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'checkin', label: 'How I feel' },
              { value: 'history', label: 'My mood garden' },
            ]}
          />
        </div>
        {tab === 'checkin' ? <CheckIn onSeeHistory={() => setTab('history')} /> : <History />}
      </div>
    </main>
  );
}

function CheckIn({ onSeeHistory }: { onSeeHistory: () => void }) {
  const reduce = useReducedMotion();
  const [mood, setMood] = useState<MoodId | null>(null);
  const [intensity, setIntensity] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [result, setResult] = useState<LogMoodResult | null>(null);

  const save = () => {
    if (!mood) return;
    setResult(logMood({ mood, intensity, note }));
  };

  if (result) {
    return <Response result={result} onAgain={() => { setResult(null); setMood(null); setIntensity(null); setNote(''); }} onSeeHistory={onSeeHistory} />;
  }

  return (
    <div className="space-y-5">
      <section className="card-soft p-5">
        <h1 className="text-[1.6rem] leading-tight font-semibold text-ink">How do you feel right now?</h1>
        <p className="mt-1 text-ink-soft">No right answers. Just notice.</p>
        <div className="mt-4 grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Mood">
          {MOOD_IDS.map((id) => {
            const selected = mood === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => {
                  setMood(id);
                  sound.play('ui_tap_soft');
                }}
                className={clsx(
                  'flex min-w-0 flex-col items-center gap-1 rounded-[1.4rem] px-0.5 pt-2 pb-2.5 transition active:scale-95',
                  selected ? 'bg-surface-2 ring-2 ring-leaf' : 'hover:bg-surface-2',
                )}
              >
                <motion.span
                  animate={selected && !reduce ? { y: [0, -6, 0], rotate: [0, -4, 4, 0] } : { y: 0 }}
                  transition={{ duration: 0.5 }}
                >
                  <MoodFace mood={id} size={60} className="max-[360px]:!size-12" />
                </motion.span>
                <span className="max-w-full text-center text-[0.72rem] leading-tight font-bold hyphens-auto text-ink [overflow-wrap:anywhere] max-[360px]:text-[0.66rem]" lang="en">
                  {MOODS[id].label.replace('Overwhelmed', 'Over\u00ADwhelmed')}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <AnimatePresence>
        {mood && (
          <motion.section
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="card-soft space-y-4 p-5"
          >
            <div>
              <h2 className="text-lg font-semibold text-ink">How strong is it? <span className="text-sm font-normal text-ink-soft">(optional)</span></h2>
              <div className="mt-3 flex items-center justify-between gap-2" role="radiogroup" aria-label="Intensity">
                {INTENSITY_LABELS.map((label, i) => {
                  const v = i + 1;
                  const on = intensity === v;
                  return (
                    <button
                      key={label}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      aria-label={label}
                      onClick={() => {
                        setIntensity(on ? null : v);
                        sound.play('ui_tap_soft');
                      }}
                      className="flex flex-1 flex-col items-center gap-1"
                    >
                      <span
                        className={clsx(
                          'grid size-11 place-items-center rounded-full transition',
                          on ? 'bg-forest text-cream dark:bg-lime dark:text-forest' : 'bg-surface-2 ring-1 ring-line',
                        )}
                      >
                        <span
                          className="rounded-full bg-current"
                          style={{ width: 6 + i * 3, height: 6 + i * 3, opacity: on ? 1 : 0.35 }}
                        />
                      </span>
                      <span className="text-center text-[0.7rem] leading-tight font-bold text-ink-soft">{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label htmlFor="mood-note" className="flex items-center gap-1.5 font-display text-lg font-semibold text-ink">
                Anything to remember? <span className="text-sm font-normal text-ink-soft">(optional)</span>
              </label>
              <textarea
                id="mood-note"
                value={note}
                maxLength={1000}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder="A few words, just for you…"
                className="mt-2 w-full resize-none rounded-2xl bg-surface-2 px-4 py-3 text-ink ring-1 ring-line outline-none placeholder:text-ink-faint focus:ring-2 focus:ring-primary"
              />
              <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-soft">
                <Lock size={14} /> Private — stays on this device. Never shared or analyzed.
              </p>
            </div>
            <Button size="lg" block onClick={save} sfx={false}>
              Save check-in
            </Button>
          </motion.section>
        )}
      </AnimatePresence>
      <p className="px-2 text-center text-xs text-ink-faint">
        Check-ins are a gentle self-reflection tool, not a diagnosis or medical advice.
      </p>
    </div>
  );
}

function Response({
  result,
  onAgain,
  onSeeHistory,
}: {
  result: LogMoodResult;
  onAgain: () => void;
  onSeeHistory: () => void;
}) {
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const meta = MOODS[result.entry.mood];
  const low = LOW_MOODS.includes(result.entry.mood);

  const act = () => {
    switch (meta.suggestion.action) {
      case 'focus-breathe':
        navigate(`/focus?minutes=2&task=${encodeURIComponent('Slow breaths')}`);
        break;
      case 'focus-2':
        navigate(`/focus?minutes=2&task=${encodeURIComponent('A tiny kind thing for me')}`);
        break;
      case 'dump':
        // (D-192: the demo coach is gone; the brain dump is drawn over Today, so it opens there)
        openTool({ kind: 'dump' });
        navigate('/');
        break;
      case 'water':
      case 'habits':
        navigate('/habits');
        break;
      default:
        sound.play('success_soft_chime');
        toast({ title: 'Lovely idea', body: 'Take your time with it.', icon: <UiArt name="heart-gold" /> });
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
      <section className="card-soft p-6 text-center">
        <motion.div
          className="mx-auto w-fit"
          initial={reduce ? false : { scale: 0.5, rotate: -12 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 240, damping: 13 }}
        >
          <MoodFace mood={result.entry.mood} size={112} />
        </motion.div>
        <h1 className="mt-2 text-[1.5rem] leading-tight font-semibold text-ink">{meta.response}</h1>
        <p className="mt-1.5 text-ink-soft">Thanks for checking in. Would one small action help?</p>
        <div className="mt-4 flex justify-center gap-2">
          {result.awarded ? (
            <>
              <span className="inline-flex h-10 items-center gap-1.5 rounded-full bg-surface-2 px-3.5 font-display font-semibold text-ink tabular">
                <LeafXpIcon size={18} /> +{result.xp} XP
              </span>
              <span className="inline-flex h-10 items-center gap-1.5 rounded-full bg-surface-2 px-3.5 font-display font-semibold text-ink tabular">
                <DewdropIcon size={18} /> +{result.dew}
              </span>
            </>
          ) : (
            <span className="text-sm text-ink-soft">You already checked in today — coming back is lovely too.</span>
          )}
        </div>
      </section>

      <SenseCheck entryId={result.entry.id} />

      <section className="card-soft flex items-center gap-4 p-5">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-[radial-gradient(circle_at_35%_30%,#fff,#e9f6d6)] dark:bg-[radial-gradient(circle_at_35%_30%,#35513d,#22382a)]" aria-hidden>
          <UiArt name="sprout" size={36} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-semibold text-ink">{meta.suggestion.title}</p>
          <p className="text-sm text-ink-soft">{meta.suggestion.body}</p>
          {meta.suggestion.action !== 'none' && (
            <Button size="sm" className="mt-2.5" onClick={act}>
              {ACTION_LABEL[meta.suggestion.action] ?? 'Try it'}
            </Button>
          )}
        </div>
      </section>

      {low && (
        <section className="flex items-start gap-3 rounded-[1.5rem] bg-[#eeeafc] p-4 text-[#3f347d] dark:bg-[#2a2742] dark:text-lavender">
          <HeartHandshake size={22} className="mt-0.5 shrink-0" />
          <p className="text-[0.95rem]">
            If things feel too heavy, talking to someone you trust can help. Free, confidential helplines are listed at{' '}
            <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer" className="font-bold underline">
              findahelpline.com
            </a>
            . If you’re in danger, call your local emergency number.
          </p>
        </section>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={onSeeHistory}>
          My mood garden
        </Button>
        <Button variant="ghost" onClick={onAgain}>
          Check in again
        </Button>
      </div>
    </motion.div>
  );
}

function monthMatrix(year: number, month: number): (string | null)[] {
  const first = `${year}-${String(month + 1).padStart(2, '0')}-01`;
  const offset = (weekdayOfKey(first) + 6) % 7; // Monday first
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: offset }, () => null);
  for (let d = 0; d < daysInMonth; d += 1) cells.push(addDays(first, d));
  while (cells.length % 7) cells.push(null);
  return cells;
}

function History() {
  const entries = useMood((s) => s.entries);
  const clear = useMood((s) => s.clear);
  const timeZone = useSettings((s) => s.timeZone);
  const today = todayKey();
  const [cursor, setCursor] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'all' | MoodEntry | null>(null);
  const energyDays = useEnergy((s) => s.days);
  /** b7 energy: "Energy: low" for a day with an answer (a fact, never a score). */
  const energyOf = (day: string) => {
    const e = energyDays[day];
    return e ? `Energy: ${ENERGY_WORDS[e].toLowerCase()}` : null;
  };

  const byDay = useMemo(() => {
    const map = new Map<string, MoodEntry>();
    for (const e of entries) if (!map.has(e.dateKey)) map.set(e.dateKey, e); // entries are newest-first
    return map;
  }, [entries]);

  const cells = monthMatrix(cursor.y, cursor.m);
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(cursor.y, cursor.m, 1)),
  );
  const list = selectedDay ? entries.filter((e) => e.dateKey === selectedDay) : entries.slice(0, 60);
  const shift = (d: number) => {
    const m = cursor.m + d;
    setCursor({ y: cursor.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 });
    setSelectedDay(null);
    sound.play('ui_tap_soft');
  };

  return (
    <div className="space-y-5">
      <section className="card-soft p-5">
        <div className="mb-3 flex items-center justify-between">
          <IconButton label="Previous month" tone="plain" onClick={() => shift(-1)}>
            <ChevronLeft size={22} />
          </IconButton>
          <h2 className="font-display text-lg font-semibold text-ink">{monthLabel}</h2>
          <IconButton label="Next month" tone="plain" onClick={() => shift(1)}>
            <ChevronRight size={22} />
          </IconButton>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[0.7rem] font-extrabold text-ink-faint">
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
            <span key={i}>{d}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {cells.map((day, i) => {
            if (!day) return <span key={i} />;
            const e = byDay.get(day);
            const isToday = day === today;
            const sel = selectedDay === day;
            return (
              <button
                key={day}
                type="button"
                disabled={!e}
                onClick={() => setSelectedDay(sel ? null : day)}
                aria-label={`${day}${e ? `: ${MOODS[e.mood].label}` : ': no check-in'}${e && energyOf(day) ? `, ${energyOf(day)!.toLowerCase()}` : ''}`}
                className={clsx(
                  'relative grid aspect-square place-items-center rounded-xl transition',
                  e ? 'hover:bg-surface-2' : 'cursor-default',
                  sel && 'bg-surface-2 ring-2 ring-leaf',
                  isToday && !sel && 'ring-2 ring-honey',
                )}
              >
                {e ? (
                  <MoodFace mood={e.mood} size={30} />
                ) : (
                  <span className={clsx('text-xs font-bold', day > today ? 'text-ink-faint/50' : 'text-ink-faint')}>
                    {Number(day.slice(8))}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-lg font-semibold text-ink">{selectedDay ? 'That day' : 'Recent check-ins'}</h2>
          {selectedDay && (
            <button type="button" className="min-h-11 px-2 text-sm font-bold text-ink-soft" onClick={() => setSelectedDay(null)}>
              Show all
            </button>
          )}
        </div>
        {list.length === 0 ? (
          <div className="card-soft p-6 text-center text-ink-soft">Your check-ins will bloom here.</div>
        ) : (
          <ul className="space-y-2.5">
            {list.map((e) => (
              <li key={e.id} className="card-soft flex items-start gap-3 p-3.5">
                <MoodFace mood={e.mood} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="font-display font-semibold text-ink">
                    {MOODS[e.mood].label}
                    {e.intensity && <span className="ml-2 text-sm font-normal text-ink-soft">{INTENSITY_LABELS[e.intensity - 1]}</span>}
                  </p>
                  <p className="text-sm text-ink-soft">
                    {new Intl.DateTimeFormat(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone }).format(new Date(e.at))}
                  </p>
                  {energyOf(e.dateKey) && (
                    <p className="text-sm text-ink-soft" data-testid="mood-energy">
                      {energyOf(e.dateKey)}
                    </p>
                  )}
                  {e.note && (
                    <p className="mt-1.5 flex gap-1.5 rounded-xl bg-surface-2 px-3 py-2 text-[0.95rem] text-ink">
                      <Lock size={14} className="mt-1 shrink-0 text-ink-faint" />
                      <span className="break-words">{e.note}</span>
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="Delete this check-in"
                  onClick={() => setConfirm(e)}
                  className="grid size-11 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-surface-2 hover:text-[#b0453a]"
                >
                  <Trash2 size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card-soft space-y-2 p-5">
        <h2 className="text-lg font-semibold text-ink">Your mood data</h2>
        <p className="text-sm text-ink-soft">Stored only on this device. Export or delete it any time.</p>
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <Button
            variant="secondary"
            icon={<Download size={18} />}
            disabled={entries.length === 0}
            onClick={() => {
              downloadJson(`tiny-coach-moods-${today}.json`, exportMoodJson());
              toast({ title: 'Exported', body: 'Your mood history was downloaded.', icon: <UiArt name="box" /> });
            }}
          >
            Export
          </Button>
          <Button variant="ghost" icon={<Trash2 size={18} />} disabled={entries.length === 0} onClick={() => setConfirm('all')}>
            Delete all
          </Button>
        </div>
      </section>

      <Portal><Dialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        title={confirm === 'all' ? 'Delete every check-in?' : 'Delete this check-in?'}
        actions={
          <>
            <Button
              variant="danger"
              block
              onClick={() => {
                if (confirm === 'all') clear();
                else if (confirm) deleteMoodEntry(confirm.id);
                setConfirm(null);
                toast({ title: 'Deleted', icon: <UiArt name="leaf-autumn" /> });
              }}
            >
              Delete
            </Button>
            <Button variant="ghost" block onClick={() => setConfirm(null)}>
              Cancel
            </Button>
          </>
        }
      >
        {confirm === 'all' ? 'This erases your whole mood history from this device. It can’t be undone.' : 'This check-in and its note will be erased from this device.'}
      </Dialog></Portal>
    </div>
  );
}
