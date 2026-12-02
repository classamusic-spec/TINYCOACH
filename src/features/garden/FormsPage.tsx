/**
 * Island journal → Forms (the page body): the companion's forms so far, as cards (its portrait, the form's name, the
 * day it grew); tap one to see that form on the island in 3D (tap the pill, the form again, or leave the page to come
 * back). The next form is one plain line in days you show up, never a locked list. After Prism Guardian the islets
 * follow (IsletShelf).
 */
import { STAGES } from '@/game/rules/evolution';
import { StagePortrait } from '@/features/home/StagePortrait';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { IsletShelf } from './IsletShelf';
import { isoDayLabel, ItemCard, ItemGrid, PageNote } from './journal/kit';
import { useIslandScreen } from './screenContext';

/** The one line about the next form (no name, no countdown: what brings it). */
export function nextFormLine(stage: number, petName: string): string | null {
  const next = STAGES[stage + 1];
  if (!next || stage < 1) return null;
  return `${petName} grows into a new form after ${next.minDays} days you show up.`;
}

export function FormsPage() {
  const stage = useProgress((s) => s.stage);
  const history = useProgress((s) => s.evolutionHistory);
  const petName = useProfile((s) => s.petName).trim() || 'Mallow';
  const { preview, setPreview } = useIslandScreen();
  const grownOn = (index: number) => {
    const at = history.find((h) => h.stage === index)?.at;
    return at ? isoDayLabel(at) : '';
  };
  const forms = STAGES.filter((s) => s.index <= stage);
  const line = nextFormLine(stage, petName);
  return (
    <div>
      <ItemGrid label="Forms so far">
        {forms.map((s) => {
          const now = s.index === stage;
          const day = grownOn(s.index);
          return (
            <ItemCard
              key={s.id}
              art={<StagePortrait stage={s.index} size={56} />}
              name={s.name}
              meta={now ? 'Now' : s.index === 1 && day ? `Hatched ${day}` : day ? `Grew ${day}` : 'First form'}
              label={now ? `${s.name}, ${petName}’s form now` : `${s.name}: show this form on the island`}
              pressed={preview === s.index}
              onOpen={() => setPreview(now || preview === s.index ? null : s.index)}
            />
          );
        })}
      </ItemGrid>
      {line && <PageNote>{line}</PageNote>}
      <IsletShelf className="mt-5" />
    </div>
  );
}

export default FormsPage;
