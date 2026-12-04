/**
 * Mounts a plant's story (b8 stories) wherever the app shell is: Home, the Island screen and its journal, the habit
 * page. This is the first-load part, so it stays tiny: the sheet (and the notes store it reads) is its own chunk,
 * fetched on the first open, or ahead when a page that offers stories shows (`preloadPlantStory`). If that chunk can't
 * load, the open request is let go, so nothing waits to pop up later. A story belongs to the screen it was opened on:
 * moving to another address (Back, say) closes it.
 */
import { useEffect } from 'react';
import { useLocation } from 'react-router';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { closePlantStory, usePlantStory } from './storyStore';

const sheet = lazyModule(() => import('./PlantStorySheet'));

/** Fetch the story sheet ahead (the journal's Plants page and the habit page call this). Never rejects. */
export function preloadPlantStory(): void {
  void sheet.load();
}

function Layer() {
  const mod = sheet.use();
  useEffect(() => {
    void sheet.load().then((m) => !m && closePlantStory());
  }, []);
  return mod ? <mod.PlantStorySheet /> : null;
}

export function PlantStoryHost() {
  // (mounted from the first open on, so the sheet can slide away when it closes)
  const opened = usePlantStory((s) => s.n > 0);
  const { pathname } = useLocation();
  useEffect(() => () => closePlantStory(), [pathname]);
  return opened ? <Layer /> : null;
}
