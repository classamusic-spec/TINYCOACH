/**
 * The Island journal's pages, the Wardrobe and Places, in one lazy chunk (with their art and rules), so the screen and
 * its landing stay light. (One chunk rather than two: a separate Wardrobe chunk split the first load's shared store
 * chunk in two and cost +0.4 KB gz there.)
 * Every page is the same template (./kit.tsx: back, sticker, noun title, one literal sentence) around its body.
 * Bodies other tracks own are mounted as they are: Plants (`RootedHabits`, plants track), Finds (the Curiosity
 * cabinet, explore track), Snacks (the care batch's Snack book) and Friendship (the bond card); they bring their own
 * sentence, so the template leaves its own out.
 */
import type { ReactNode } from 'react';
import { LazySnackBook } from '@/features/care/lazy';
import { LazyCuriosityCabinet } from '@/features/home/FindMoment';
import { BondCard } from '@/features/memories/BondCard';
import { useProfile } from '@/stores/profileStore';
import { FirstsPage } from '../FirstsPage';
import { FormsPage } from '../FormsPage';
import { KeepsakeShelf } from '../KeepsakeShelf';
import { PostcardAlbum } from '../PostcardAlbum';
import { PressedFlowers } from '../PressedFlowers';
import { RootedHabits } from '../RootedHabits';
import { VisitorBook } from '../VisitorBook';
import { WaysToPlay } from '../WaysToPlay';
import { JournalPage, PageNote } from './kit';
import { pageHasItems, type JournalPageId } from './pages';
import { useJournalCounts } from './useJournalCounts';

export { Places } from '../Places';
export { Wardrobe } from '../Wardrobe';

type PageId = Exclude<JournalPageId, 'memories'>;

/** Each page's one literal sentence (null: the body brings its own) and its body. */
function pageParts(id: PageId, name: string): { intro: ReactNode; body: ReactNode } {
  switch (id) {
    case 'plants':
      // plants: the page template carries the "Plants" title; the body keeps its one sentence and its groups
      return { intro: null, body: <RootedHabits heading={false} /> };
    case 'finds':
      // explore: the page template carries the "Finds" title (and is the region); the cabinet keeps its count and sentence
      return { intro: null, body: <LazyCuriosityCabinet heading={false} /> };
    case 'keepsakes':
      return { intro: `The keepsakes ${name} brought home, and every story told.`, body: <KeepsakeShelf /> };
    case 'postcards':
      return { intro: 'A postcard comes home with each full Sunbeam. Tap one to read it.', body: <PostcardAlbum /> };
    case 'flowers':
      return { intro: `A flower for every welcome back, pressed flat in ${name}’s big book.`, body: <PressedFlowers /> };
    case 'visitors':
      return { intro: 'Little visitors come by because of what you did this week.', body: <VisitorBook /> };
    case 'snacks':
      // care: the page template carries the "Snacks" title; the book keeps its sentence and lists only what was tried
      return { intro: null, body: <LazySnackBook heading={false} /> };
    case 'play':
      return { intro: `Ways ${name} reacts to your touch, kept as you find them.`, body: <WaysToPlay /> };
    case 'forms':
      return { intro: `${name}’s forms so far. Tap one to see it on the island.`, body: <FormsPage /> };
    case 'friendship':
      return { intro: null, body: <BondCard /> };
    case 'firsts':
      return { intro: `Things you and ${name} did for the first time.`, body: <FirstsPage /> };
  }
}

export function JournalPageBody({ id }: { id: PageId }) {
  const counts = useJournalCounts();
  const name = useProfile((s) => s.petName).trim() || 'Mallow';
  const { intro, body } = pageParts(id, name);
  // (reached by an address before it has anything: say so plainly instead of showing an empty page)
  const empty = !pageHasItems(id, counts);
  return (
    <JournalPage id={id} intro={intro ?? undefined}>
      {empty ? <PageNote className="mt-0">Nothing here yet. This page fills in as you and {name} spend days together.</PageNote> : body}
    </JournalPage>
  );
}
