/**
 * Studio → Loop health: the on-device loop ledger at a glance (game/services/loopMetrics.ts).
 * Facts only, nothing is sent anywhere. "Copy anonymous summary" puts aggregates (no content, no IDs,
 * no dates) on the clipboard for a person to share on purpose.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { Check, ClipboardCopy, Hourglass, Minus, RotateCcw, ShieldCheck } from 'lucide-react';
import { Button } from '@/design-system';
import { STAGES } from '@/game/rules/evolution';
import { SUNBEAM_GOAL } from '@/game/rules/economy';
import { todayKey } from '@/game/services/progression';
import {
  activityStrip,
  anonymousSummary,
  computeLoopHealth,
  GUARDRAIL_BEDTIME_SHARE,
  GUARDRAIL_SESSIONS_P95,
  KEEP_DAYS,
  resetLoopLedger,
  STRIP_DAYS,
  SUNBEAM_TARGET_BAND,
  WINDOW_DAYS,
  type StripLevel,
} from '@/game/services/loopMetrics';
import { useMetrics, type FirstStepBucket, type MetricsLedger } from '@/stores/metricsStore';
import { useExpeditions } from '@/stores/expeditionStore';
import { useProgress } from '@/stores/progressStore';
import { momentFacts } from './momentFacts';
import { diffDays } from '@/utils/time';
import { tripDays } from './tripHealth';

const pct = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)}%`);
const dec = (v: number | null) => (v === null ? '—' : v.toFixed(1));

type Tone = 'good' | 'watch' | 'quiet';
const TONE: Record<Tone, string> = {
  good: 'bg-leaf/20 text-forest dark:bg-leaf/25 dark:text-lime',
  watch: 'bg-honey/25 text-[#7a5306] dark:bg-honey/20 dark:text-sun',
  quiet: 'bg-surface-3 text-ink-soft',
};

function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={clsx('rounded-full px-2 py-0.5 text-[0.68rem] font-extrabold whitespace-nowrap', TONE[tone])}>
      {children}
    </span>
  );
}

function Stat({
  label,
  value,
  hint,
  badge,
  className,
}: {
  label: string;
  value: ReactNode;
  hint: ReactNode;
  badge?: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx('min-w-0 rounded-2xl bg-surface/85 p-3 ring-1 ring-line', className)}>
      <p className="truncate text-[0.68rem] font-extrabold tracking-wider text-ink-faint uppercase">{label}</p>
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-display text-2xl leading-none font-semibold text-ink">{value}</span>
        {badge}
      </div>
      <p className="mt-1.5 text-xs leading-snug font-semibold text-ink-soft">{hint}</p>
    </div>
  );
}

function RetentionChip({ label, value }: { label: string; value: boolean | null }) {
  const Icon = value === null ? Hourglass : value ? Check : Minus;
  return (
    <span
      className={clsx(
        'inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 text-sm font-extrabold',
        value === true && TONE.good,
        value === false && TONE.quiet,
        value === null && 'text-ink-faint ring-1 ring-line',
      )}
    >
      <Icon size={14} strokeWidth={3} aria-hidden />
      {label}
      <span className="sr-only">: {value === null ? 'not yet' : value ? 'active' : 'not active'}</span>
    </span>
  );
}

const STRIP_STYLE: Record<StripLevel, string> = {
  none: 'bg-ink/10',
  opened: 'bg-dew/55',
  rest: 'bg-violet/55',
  step: 'bg-leaf',
  sunbeam: 'bg-honey',
};
const STRIP_LABEL: Record<StripLevel, string> = {
  none: 'not opened',
  opened: 'opened',
  rest: 'rest day',
  step: 'a step',
  sunbeam: 'full Sunbeam',
};
const LEGEND: StripLevel[] = ['opened', 'step', 'sunbeam', 'rest'];

const BUCKET_LABEL: Record<FirstStepBucket, string> = {
  'same-session': 'same session as hatch',
  'same-day': 'later on hatch day',
  later: 'a later day',
};

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export function LoopHealthPanel() {
  const install = useMetrics((s) => s.install);
  const days = useMetrics((s) => s.days);
  const milestones = useMetrics((s) => s.milestones);
  const ledger: MetricsLedger = useMemo(() => ({ install, days, milestones }), [install, days, milestones]);
  const today = todayKey();
  const h = useMemo(() => computeLoopHealth(ledger, today), [ledger, today]);
  const strip = useMemo(() => activityStrip(ledger, today), [ledger, today]);
  // Trips: every step day should pack a bag (one at a time: a dream or an earlier bag out is the only gap).
  const showedUp = useProgress((s) => s.showedUpDays);
  const current = useExpeditions((s) => s.current);
  const waiting = useExpeditions((s) => s.stories);
  const told = useExpeditions((s) => s.history);
  const trips = useMemo(() => {
    const days = [current, ...waiting, ...told].flatMap((e) => (e && e.kind === 'trip' ? [e.dateKey] : []));
    return tripDays(showedUp, days, today, WINDOW_DAYS);
  }, [showedUp, current, waiting, told, today]);
  const moments = useMemo(() => momentFacts(ledger, today), [ledger, today]);
  const [status, setStatus] = useState<'idle' | 'copied' | 'copy-failed' | 'reset'>('idle');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (status === 'idle') return undefined;
    const t = window.setTimeout(() => setStatus('idle'), 2400);
    return () => window.clearTimeout(t);
  }, [status]);
  useEffect(() => {
    if (!confirmReset) return undefined;
    const t = window.setTimeout(() => setConfirmReset(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirmReset]);

  const counts = strip.reduce(
    (c, cell) => ({
      opened: c.opened + (cell.opened ? 1 : 0),
      step: c.step + (cell.level === 'step' || cell.level === 'sunbeam' ? 1 : 0),
      sunbeam: c.sunbeam + (cell.level === 'sunbeam' ? 1 : 0),
      rest: c.rest + (cell.restDay ? 1 : 0),
    }),
    { opened: 0, step: 0, sunbeam: 0, rest: 0 },
  );
  const [low, high] = SUNBEAM_TARGET_BAND;
  const forms = Object.entries(milestones.formDays)
    .map(([stage, day]) => ({ stage: Number(stage), day }))
    .sort((a, b) => a.stage - b.stage);
  const anchor = install?.hatchDay ?? null;
  const dayN = (day: string | null) => (!day ? '—' : anchor ? `day ${diffDays(day, anchor)}` : day);

  return (
    <div
      // (b4 r3, arc: the studio's section area scrolls it, inside the panel, so the panel never grows over Mallow; its
      // stats are four to a row only where the panel is that wide, not in the narrow column docked on wide screens)
      className="@container rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-focus"
      role="region"
      aria-label="Loop health"
      tabIndex={0}
    >
      <p className="mb-2 flex items-center gap-1.5 text-xs font-bold text-ink-soft">
        <ShieldCheck size={15} className="shrink-0 text-primary" aria-hidden />
        On this device only · facts, never content
      </p>

      <div className="grid grid-cols-2 gap-2 @xl:grid-cols-4">
        <Stat
          className="col-span-2"
          label="Retention · active on day 1, 7, 30"
          value={
            <span className="flex flex-wrap gap-1.5 font-sans text-base">
              <RetentionChip label="D1" value={h.retention.d1} />
              <RetentionChip label="D7" value={h.retention.d7} />
              <RetentionChip label="D30" value={h.retention.d30} />
            </span>
          }
          hint={
            h.dayIndex === null
              ? 'Starts when the companion hatches (day 0).'
              : h.dayZero === 'ledger-start'
                ? `Today is day ${h.dayIndex}. Day 0 is when this ledger began (hatched earlier).`
                : `Today is day ${h.dayIndex} since hatch. Active = opened the app that day.`
          }
        />
        <Stat
          label="Active days"
          value={
            <>
              {h.activeDays7}
              <span className="text-base text-ink-soft">/7</span>
            </>
          }
          hint={`${h.activeDays28} of the last ${WINDOW_DAYS} days`}
        />
        <Stat
          label="Sunbeam fill"
          value={pct(h.sunbeamFillRate)}
          badge={
            h.sunbeamBand && (
              <Badge tone={h.sunbeamBand === 'in' ? 'good' : 'watch'}>
                {h.sunbeamBand === 'in' ? 'in band' : h.sunbeamBand === 'below' ? 'below band' : 'above band'}
              </Badge>
            )
          }
          hint={`of active days · target ${Math.round(low * 100)}–${Math.round(high * 100)}% · its postcard rides along`}
        />
        <Stat
          label="Trip days"
          value={
            <>
              {trips.withBag}
              <span className="text-base text-ink-soft">/{trips.stepDays}</span>
            </>
          }
          badge={trips.share !== null && trips.share < 0.9 && <Badge tone="watch">look closer</Badge>}
          hint={`step days that packed a bag · ${waiting.length} in the mailbox`}
        />
        <Stat
          label="Steps / active day"
          value={dec(h.stepsPerActiveDay)}
          hint={`habit check-offs · a Sunbeam needs 1–${SUNBEAM_GOAL}`}
        />
        <Stat label="Low-energy share" value={pct(h.lowEnergyShare)} hint="of steps were the gentle version" />
        <Stat label="Rest days" value={h.restDays28} hint={`used in the last ${WINDOW_DAYS} days`} />
        <Stat label="Comebacks" value={h.comebacks} hint="returns after 7–30 quiet days" />
        <Stat
          label="Sessions / day"
          value={h.sessionsP95 ?? '—'}
          badge={h.sessionsP95 !== null && h.sessionsP95 > GUARDRAIL_SESSIONS_P95 && <Badge tone="watch">look closer</Badge>}
          hint={`95th percentile · guardrail ${GUARDRAIL_SESSIONS_P95}`}
        />
        <Stat
          label="Bedtime opens"
          value={pct(h.bedtimeOpenShare)}
          badge={
            h.bedtimeOpenShare !== null &&
            h.bedtimeOpenShare > GUARDRAIL_BEDTIME_SHARE && <Badge tone="watch">look closer</Badge>
          }
          hint={`of opens 23:00–05:00 · guardrail ${Math.round(GUARDRAIL_BEDTIME_SHARE * 100)}%`}
        />
      </div>
      <p className="mt-2 px-1 text-xs font-semibold text-ink-soft">
        Last {WINDOW_DAYS} days: {h.totals28.moodDays} check-in days · {h.totals28.focusSessions} focus · {h.totals28.careActions}{' '}
        care · {h.totals28.postcards} postcards · {h.totals28.levelUps} level-ups
      </p>

      <section className="mt-3 rounded-2xl bg-surface/85 p-3 ring-1 ring-line" aria-labelledby="loop-strip-title">
        <h3 id="loop-strip-title" className="text-[0.68rem] font-extrabold tracking-wider text-ink-faint uppercase">
          Last {STRIP_DAYS} days
        </h3>
        <div
          role="img"
          aria-label={`Last ${STRIP_DAYS} days: opened on ${counts.opened}, a step on ${counts.step}, full Sunbeam on ${counts.sunbeam}, ${counts.rest} rest days.`}
          className="mt-2 flex h-8 items-stretch gap-[2px]"
        >
          {strip.map((cell, i) => (
            <span
              key={cell.day}
              title={`${cell.day} · ${STRIP_LABEL[cell.level]}${cell.restDay && cell.level !== 'rest' ? ' · rest day' : ''}`}
              className={clsx(
                'min-w-0 flex-1 rounded-[3px]',
                STRIP_STYLE[cell.level],
                cell.restDay && cell.level !== 'rest' && 'ring-2 ring-violet/70 ring-inset',
                i === strip.length - 1 && 'outline-2 outline-offset-1 outline-ink/40',
              )}
            />
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[0.68rem] font-bold text-ink-faint">
          <span>{STRIP_DAYS - 1} days ago</span>
          <span>Today</span>
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-ink-soft" aria-label="Legend">
          {LEGEND.map((level) => (
            <li key={level} className="flex items-center gap-1.5">
              <span className={clsx('size-2.5 rounded-[3px]', STRIP_STYLE[level])} aria-hidden />
              {level === 'opened' ? 'Opened' : level === 'step' ? 'Step' : level === 'sunbeam' ? 'Sunbeam' : 'Rest day'}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-3 rounded-2xl bg-surface/85 p-3 ring-1 ring-line" aria-labelledby="loop-milestones-title">
        <h3 id="loop-milestones-title" className="text-[0.68rem] font-extrabold tracking-wider text-ink-faint uppercase">
          Milestones
        </h3>
        <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="font-semibold text-ink-soft">First step</dt>
          <dd className="font-bold text-ink">
            {dayN(milestones.firstStepDay)}
            {milestones.firstStepBucket && (
              <span className="font-semibold text-ink-soft"> · {BUCKET_LABEL[milestones.firstStepBucket]}</span>
            )}
          </dd>
          <dt className="font-semibold text-ink-soft">First full Sunbeam</dt>
          <dd className="font-bold text-ink">{dayN(milestones.firstFullSunbeamDay)}</dd>
          <dt className="font-semibold text-ink-soft">Forms reached</dt>
          <dd className="font-bold text-ink">
            {forms.length === 0
              ? '—'
              : forms.map((f) => `${STAGES[f.stage]?.name ?? `Stage ${f.stage}`} ${dayN(f.day)}`).join(' · ')}
          </dd>
          <dt className="font-semibold text-ink-soft">Device</dt>
          <dd className="font-bold text-ink">
            {install ? `${install.display === 'standalone' ? 'Installed app' : 'Browser'} · ${install.platform}` : '—'}
            {milestones.demoUsed && <span className="font-semibold text-ink-soft"> · demo used</span>}
          </dd>
        </dl>
      </section>

      <section className="mt-3 rounded-2xl bg-surface/85 p-3 ring-1 ring-line" aria-labelledby="loop-moments-title">
        <h3 id="loop-moments-title" className="text-[0.68rem] font-extrabold tracking-wider text-ink-faint uppercase">
          Moments · last {WINDOW_DAYS} days
        </h3>
        <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
          <dt className="font-semibold text-ink-soft">Story waiting at open</dt>
          <dd className="font-bold text-ink">{moments.storyAtOpenDays} days</dd>
          <dt className="font-semibold text-ink-soft">Week in bloom shown</dt>
          <dd className="font-bold text-ink">{moments.weekCardDays} days</dd>
          <dt className="font-semibold text-ink-soft">Welcome back · fresh start</dt>
          <dd className="font-bold text-ink">
            {moments.welcomeBackDays} · {moments.freshStartDays} days
          </dd>
          <dt className="font-semibold text-ink-soft">First-time finds</dt>
          <dd className="font-bold text-ink">{moments.firstTimes}</dd>
          <dt className="font-semibold text-ink-soft">Calendar reminder</dt>
          <dd className="font-bold text-ink">
            {milestones.reminderAddedDay ? `added ${dayN(milestones.reminderAddedDay)}` : 'not added'}
            <span className="font-semibold text-ink-soft"> · Today card shown {moments.todayCardShows}×</span>
          </dd>
        </dl>
      </section>

      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          icon={status === 'copied' ? <Check size={16} aria-hidden /> : <ClipboardCopy size={16} aria-hidden />}
          onClick={async () => {
            const day = todayKey();
            const facts = momentFacts(ledger, day);
            const { reminderAddedOnDay, todayCardShows, ...moments28 } = facts;
            const json = JSON.stringify({ ...anonymousSummary(ledger, day), moments28, reminders: { addedOnDay: reminderAddedOnDay, todayCardShows } }, null, 2);
            setStatus((await copyText(json)) ? 'copied' : 'copy-failed');
          }}
        >
          {status === 'copied' ? 'Copied' : 'Copy anonymous summary'}
        </Button>
        <Button
          variant={confirmReset ? 'danger' : 'ghost'}
          size="sm"
          icon={<RotateCcw size={16} aria-hidden />}
          onClick={() => {
            if (!confirmReset) {
              setConfirmReset(true);
              return;
            }
            setConfirmReset(false);
            resetLoopLedger();
            setStatus('reset');
          }}
        >
          {confirmReset ? 'Tap again to erase' : 'Reset ledger'}
        </Button>
      </div>
      <p className="mt-2 px-1 text-xs font-semibold text-ink-soft" aria-live="polite">
        {status === 'copied'
          ? 'Copied: aggregates only, no content, no IDs, no dates.'
          : status === 'copy-failed'
            ? 'Copy was blocked by the browser.'
            : status === 'reset'
              ? 'Ledger erased. Today starts a fresh one.'
              : `Day records are kept ${KEEP_DAYS} days on this device. Delete all data in Settings erases them.`}
      </p>
    </div>
  );
}
