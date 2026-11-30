/**
 * UI stickers: every name draws real art once its chunk lands; the art is decorative unless titled; while the chunk
 * is still loading, `UiArt` holds the sticker's exact box (and its accessible name), so nothing shifts.
 */
import { act, cleanup, render } from '@testing-library/react';
import { TOAST_ART_SIZE, UiArt, uiArtReady, type UiSticker } from '@/design-system/stickers/ui';
import { UI_STICKERS } from '@/design-system/stickers/uiArt';

afterEach(cleanup);

describe('UI stickers', () => {
  beforeAll(async () => {
    await uiArtReady;
  });

  it('draws every sticker at the toast size by default, decorative', () => {
    for (const name of Object.keys(UI_STICKERS) as UiSticker[]) {
      const { container, unmount } = render(<UiArt name={name} />);
      const svg = container.querySelector('svg')!;
      expect(svg, name).toHaveAttribute('width', String(TOAST_ART_SIZE));
      expect(svg, name).toHaveAttribute('aria-hidden', 'true');
      expect(svg.querySelectorAll('path, circle, ellipse, rect').length, name).toBeGreaterThan(2);
      unmount();
    }
  });

  it('carries a title as its accessible name', () => {
    const { getByRole } = render(<UiArt name="calendar" size={40} title="Calendar" />);
    expect(getByRole('img', { name: 'Calendar' })).toHaveAttribute('width', '40');
  });
});

describe('<UiArt> while the art is still loading', () => {
  afterEach(() => {
    vi.doUnmock('@/design-system/stickers/uiArt');
    vi.resetModules();
  });

  it('holds the exact box (and the title), then draws the sticker when the art lands', async () => {
    vi.resetModules();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.doMock('@/design-system/stickers/uiArt', async () => {
      await gate;
      return vi.importActual('@/design-system/stickers/uiArt');
    });
    const fresh = await import('@/design-system/stickers/ui');
    const { container, getByRole } = render(
      <>
        <fresh.UiArt name="sprout" size={56} />
        <fresh.UiArt name="gift" title="A gift" />
      </>,
    );
    const boxes = container.querySelectorAll('svg');
    expect(boxes).toHaveLength(2);
    expect(boxes[0]).toHaveAttribute('width', '56');
    expect(boxes[0]).toHaveAttribute('height', '56');
    expect(boxes[0]).toHaveAttribute('aria-hidden', 'true');
    expect(boxes[0]).toHaveClass('block', 'shrink-0');
    expect(getByRole('img', { name: 'A gift' })).toHaveAttribute('width', String(fresh.TOAST_ART_SIZE));
    expect([...boxes].every((b) => b.childElementCount === 0)).toBe(true);

    release();
    await act(async () => {
      await fresh.uiArtReady;
    });
    expect(container.querySelector('svg')!.childElementCount).toBeGreaterThan(0);
    expect(getByRole('img', { name: 'A gift' }).childElementCount).toBeGreaterThan(0);
  });
});
