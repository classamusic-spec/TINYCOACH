/**
 * Story art: every trip and dream panel, visitor, bond trick and week theme names a drawn sticker (no platform
 * emoji as art), and every sticker renders as one inline, die-cut 64-unit SVG with no network references.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { STAMP_STICKERS } from '@/design-system/stickers';
import { isStorySticker, STORY_NEW_STICKERS, STORY_STICKERS, StoryArt, type StorySticker } from '@/design-system/stickers/story';
import { LazyStoryArt, storyIcon } from '@/design-system/stickers/storyLazy';
import { CATALOG } from '@/features/garden/catalog';
import { WEEK_THEMES } from '@/features/memories/recap';
import { BOND_TRICKS, TRICKS } from '@/game/rules/bond';
import { allStories, DREAM_STORIES, KEEPSAKES, TRIP_STORIES, WINTER_STORIES, WORLD_IDS } from '@/game/rules/expeditionStories';
import { withText } from '@/game/rules/expeditionStoryText';
import { VISITORS } from '@/game/rules/visitors';

const markup = (sticker: StorySticker, title?: string) => renderToStaticMarkup(createElement(StoryArt, { sticker, size: 32, title }));
const EMOJI = /\p{Extended_Pictographic}/u;

/** Drawn, inline and decorative: one 64-unit svg, no text, no emoji, nothing fetched. */
function expectDrawn(sticker: StorySticker) {
  const html = markup(sticker);
  expect(html.startsWith('<svg')).toBe(true);
  expect(html).toContain('viewBox="0 0 64 64"');
  expect(html).toContain('aria-hidden="true"');
  expect(html).not.toMatch(EMOJI);
  expect(html).not.toMatch(/<text|<image|<foreignObject|https?:|url\((?!#)/);
}

describe('story stickers', () => {
  it('gives every trip and dream panel its own drawn sticker (and keeps its emoji for share text)', () => {
    // Stories batch: the panels live with the words in their own chunk (expeditionStoryText.ts); the winter set joined.
    const stories = allStories().map((m) => withText(m)!);
    expect(stories.length).toBe(WORLD_IDS.reduce((n, w) => n + TRIP_STORIES[w].length, 0) + WINTER_STORIES.length + DREAM_STORIES.length);
    let panels = 0;
    for (const s of stories) {
      for (const p of s.panels) {
        panels += 1;
        expect(isStorySticker(p.sticker), `${s.id}: ${p.sticker}`).toBe(true);
        expect(p.emoji).toMatch(EMOJI);
        expectDrawn(p.sticker);
      }
      // a story's three pages never show one picture three times
      expect(new Set(s.panels.map((p) => p.sticker)).size, s.id).toBeGreaterThanOrEqual(2);
    }
    expect(panels).toBe(stories.length * 3);
  });

  it('draws every visitor, bond trick and week theme', () => {
    expect(VISITORS.map((v) => v.sticker)).toEqual(['frog', 'owl', 'hedgehog', 'bird', 'bunny', 'ladybug', 'snail']);
    for (const v of VISITORS) expectDrawn(v.sticker);
    for (const t of BOND_TRICKS) expectDrawn(TRICKS[t].sticker);
    expect(new Set(BOND_TRICKS.map((t) => TRICKS[t].sticker)).size).toBe(BOND_TRICKS.length);
    for (const t of WEEK_THEMES) expectDrawn(t.sticker);
  });

  it('reaches every stamp motif, keepsake and place badge by the same key', () => {
    for (const key of Object.keys(STAMP_STICKERS)) {
      expect(isStorySticker(key), key).toBe(true);
      expect(STORY_STICKERS[key as StorySticker]).toBe(STAMP_STICKERS[key as keyof typeof STAMP_STICKERS]);
    }
    for (const k of KEEPSAKES) expect(isStorySticker(k.sticker), k.id).toBe(true);
    for (const item of CATALOG.filter((i) => i.kind === 'environment')) expectDrawn(item.sticker);
    expect(isStorySticker('not-a-sticker')).toBe(false);
    expect(isStorySticker('toString')).toBe(false);
  });

  it('renders every new sticker cleanly, decorative by default and named when given a title', () => {
    const keys = Object.keys(STORY_NEW_STICKERS) as StorySticker[];
    expect(keys.length).toBeGreaterThanOrEqual(40);
    for (const key of keys) {
      expectDrawn(key);
      const named = markup(key, 'A label');
      expect(named).toContain('role="img"');
      expect(named).toContain('aria-label="A label"');
      expect(named).not.toContain('aria-hidden');
    }
  });

  it('loads lazily for screens that come with the app', async () => {
    render(createElement('div', { 'data-testid': 'box' }, createElement(LazyStoryArt, { sticker: 'backpack', size: 40, title: 'A little bag' }), storyIcon('moon')));
    const bag = await screen.findByRole('img', { name: 'A little bag' });
    expect(bag.getAttribute('width')).toBe('40');
    expect(screen.getByTestId('box').querySelectorAll('svg')).toHaveLength(2);
  });
});
