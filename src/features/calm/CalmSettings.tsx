/**
 * Settings → Calm mode (two switches, each with one literal line) and What helps you (short steps, timers: the
 * onboarding step's preferences that live in `tc.prefs.v1`). While the sensory check-in has dimmed the screen for this
 * session, a note says so, with an Undo.
 */
import { Leaf, ListChecks } from 'lucide-react';
import { Button, Toggle } from '@/design-system';
import { usePrefs } from '@/stores/prefsStore';
import { useSettings } from '@/stores/settingsStore';
import { SectionCard } from '@/features/settings/chrome';

export const CALM_SETTINGS_COPY = {
  title: 'Calm mode',
  description: 'Makes the app quieter and more predictable. Each switch works on its own.',
  lowStim: 'Low stimulation',
  lowStimBody: 'Softer colours, fewer moving sparkles, quieter celebration sounds and no flashing.',
  fewer: 'Fewer surprises',
  fewerBody: 'New moments wait on your Today list until you tap “Show me”.',
  dimmed: 'The screen is dimmed until you close the app.',
  undo: 'Undo',
  helpsTitle: 'What helps you',
  helpsDescription: 'Saved on this device. Change them any time.',
  shortSteps: 'Short steps',
  shortStepsBody: '“Pick one for me” starts with small tasks.',
  timers: 'Timers help me',
  timersBody: '“Pick one for me” starts with a timer.',
} as const;

const C = CALM_SETTINGS_COPY;

export function CalmSettings() {
  const calm = useSettings((s) => s.calm);
  const setCalm = useSettings((s) => s.setCalm);
  const dimmed = useSettings((s) => s.sessionDim !== null);
  const shortSteps = usePrefs((s) => s.shortSteps);
  const timers = usePrefs((s) => s.timers);
  const setPrefs = usePrefs((s) => s.setPrefs);
  return (
    <>
      <SectionCard id="calm-mode" title={C.title} icon={<Leaf size={18} />} description={C.description}>
        {dimmed && (
          <div className="mb-2 flex items-center gap-2 rounded-2xl bg-surface-2 p-3" role="status">
            <p className="min-w-0 flex-1 text-sm font-semibold text-ink">{C.dimmed}</p>
            <Button size="sm" variant="secondary" onClick={() => useSettings.getState().undoDim()}>
              {C.undo}
            </Button>
          </div>
        )}
        <Toggle checked={calm.lowStim} onChange={(lowStim) => setCalm({ lowStim })} label={C.lowStim} description={C.lowStimBody} />
        <Toggle checked={calm.fewerSurprises} onChange={(fewerSurprises) => setCalm({ fewerSurprises })} label={C.fewer} description={C.fewerBody} />
      </SectionCard>
      <SectionCard title={C.helpsTitle} icon={<ListChecks size={18} />} description={C.helpsDescription}>
        <Toggle checked={shortSteps} onChange={(v) => setPrefs({ shortSteps: v })} label={C.shortSteps} description={C.shortStepsBody} />
        <Toggle checked={timers} onChange={(v) => setPrefs({ timers: v })} label={C.timers} description={C.timersBody} />
      </SectionCard>
    </>
  );
}
