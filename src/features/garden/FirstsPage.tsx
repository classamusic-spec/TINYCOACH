/**
 * Island journal → Firsts (the page body): the firsts you and the companion have done (the old achievements), as
 * cards with their drawings. Only the ones done; the next one, if any, is one plain line, never a locked list.
 */
import { ACHIEVEMENT_STICKERS } from '@/design-system/stickers/achievements';
import { ItemCard, ItemGrid, PageNote } from './journal/kit';
import { firstsDone, nextFirst } from './journal/pages';
import { useFirstsInput } from './journal/useJournalCounts';

export function FirstsPage() {
  const input = useFirstsInput();
  const done = firstsDone(input);
  const next = nextFirst(input);
  return (
    <div>
      <ItemGrid label="Firsts done">
        {done.map((f) => {
          const Art = ACHIEVEMENT_STICKERS[f.sticker];
          return <ItemCard key={f.id} art={<Art size={48} />} name={f.title} meta={f.body} />;
        })}
      </ItemGrid>
      {next && <PageNote>Next: {next.how}</PageNote>}
    </div>
  );
}

export default FirstsPage;
