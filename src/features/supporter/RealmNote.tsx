/**
 * The calm note after an evolution without the Supporter pack (b11; evolutionWorld.tsx decides when): the new form's own
 * world, its picture and name, that it comes with the pack, and where the companion is (it stayed put). "See the pack"
 * or "Not now"; shown once per form, on the celebration's own turn, never on top of anything else.
 */
import { Link } from 'react-router';
import { Button, Dialog, buttonClassName } from '@/design-system';
import { LazyStoryArt as StoryArt } from '@/design-system/stickers/storyLazy';
import { itemById, worldForStage } from '@/features/garden/catalog';
import { stageDef } from '@/game/rules/evolution';
import { sound } from '@/sound/soundEngine';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { COMES_WITH_PACK } from './LockedCard';
import { SUPPORTER_PACK_PATH, SupporterLabel } from './SupporterLabel';

/** The note's words for a form (pure, for the tests): its title and its one plain line. */
export function realmNoteCopy(stage: number): { title: string; line: string } | null {
  const world = worldForStage(stage);
  if (!world) return null;
  const form = stageDef(stage).name;
  return { title: `${form}’s own world`, line: `${form} has its own world, the ${world.name}. ${COMES_WITH_PACK}` };
}

export default function RealmNote({ stage, onClose }: { stage: number | null; onClose: () => void }) {
  const petName = useProfile((s) => s.petName).trim() || 'Mallow';
  const here = usePet((s) => itemById(s.environment)?.name);
  const copy = stage === null ? null : realmNoteCopy(stage);
  const world = stage === null ? undefined : worldForStage(stage);
  return (
    <Dialog
      open={!!copy}
      onClose={onClose}
      title={copy?.title ?? ''}
      actions={
        <>
          <Link
            to={SUPPORTER_PACK_PATH}
            className={buttonClassName('secondary', 'lg', true)}
            onClick={() => {
              sound.play('ui_tap_soft');
              onClose();
            }}
          >
            See the pack
          </Link>
          <Button block variant="ghost" onClick={onClose}>
            Not now
          </Button>
        </>
      }
    >
      {copy && world && (
        <>
          <div className="mx-auto mb-3 grid size-32 place-items-center rounded-[1.6rem] bg-surface-2 ring-1 ring-line">
            <StoryArt sticker={world.sticker} size={96} />
          </div>
          <p className="mb-2 flex justify-center">
            <SupporterLabel />
          </p>
          <p>{copy.line}</p>
          {here && <p className="mt-2 text-sm">{`${petName} stays in the ${here}.`}</p>}
        </>
      )}
    </Dialog>
  );
}
