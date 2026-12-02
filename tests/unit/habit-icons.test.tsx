/**
 * Habit icons: every emoji a habit can carry (picker, templates, categories, coach suggestions, the breakdown
 * ladder, part-of-day marks) has a drawn sticker; '🛏️' and '🛏' are the same icon; unknown emoji fall back to
 * text; the art loads lazily behind an empty box (never emoji text); the picker still hands back the emoji string.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { HabitIcon, habitIconsReady } from '@/design-system/stickers/HabitIcon';
import { HABIT_STICKERS, habitIconLabel, habitSticker } from '@/design-system/stickers/habits';
import { habitIconKey, sameHabitIcon } from '@/design-system/stickers/habitIconKey';
import { CATEGORY_META, HABIT_ICON_GROUPS } from '@/features/habits/catalog';
import { HABIT_TEMPLATES, ROUTINES } from '@/features/habits/library';
import { QUESTS } from '@/game/rules/questPool';
import { EmojiPicker } from '@/features/habits/EmojiPicker';
import { PART_EMOJI } from '@/features/habits/habitInsights';
import { BREAKDOWN_EMOJI } from '@/features/coach/coachActions';
import { COACH_SUGGESTIONS } from '@/game/services/coachService';

afterEach(cleanup);

const PICKER = HABIT_ICON_GROUPS.flatMap((g) => g.emojis);
const VS15 = '\uFE0E';
const VS16 = '\uFE0F';

describe('habit icon coverage', () => {
  it('draws every icon in the picker (60, in five groups of twelve)', () => {
    expect(HABIT_ICON_GROUPS.map((g) => g.emojis.length)).toEqual([12, 12, 12, 12, 12]);
    expect(new Set(PICKER).size).toBe(60);
    expect(PICKER.filter((e) => !habitSticker(e))).toEqual([]);
  });

  it('draws every template, category, coach suggestion and the breakdown ladder', () => {
    const used = [
      ...HABIT_TEMPLATES.map((t) => t.emoji),
      // tasks batch: the routines and the bonus quests draw from the same set
      ...ROUTINES.map((r) => r.emoji),
      ...QUESTS.map((q) => q.emoji),
      ...Object.values(CATEGORY_META).map((c) => c.emoji),
      ...COACH_SUGGESTIONS.map((s) => s.emoji),
      BREAKDOWN_EMOJI,
    ];
    expect(COACH_SUGGESTIONS.length).toBeGreaterThan(0);
    expect(used.filter((e) => !habitSticker(e))).toEqual([]);
  });

  it('draws the part-of-day and Today marks', () => {
    const marks = [...Object.values(PART_EMOJI), '🌅', '🌤️', '🌙', '🍃', '🌷', '🌸', '🍂', '🗃️'];
    expect(marks.filter((e) => !habitSticker(e))).toEqual([]);
  });

  it('gives every icon a plain-words label', () => {
    for (const [key, icon] of Object.entries(HABIT_STICKERS)) {
      expect(icon.label, key).toMatch(/^[A-Z][a-z -]+$/i);
      expect(icon.label).not.toMatch(/\p{Extended_Pictographic}/u);
    }
    expect(habitIconLabel('💧')).toBe('Water drop');
    expect(habitIconLabel('🦄')).toBe('🦄');
  });
});

describe('variation selectors', () => {
  it('treats emoji with and without U+FE0F as the same icon', () => {
    for (const base of ['🛏', '🌤', '🍽', '🏋', '✍', '🕯', '☀']) {
      const withVs = `${base}${VS16}`;
      expect(habitSticker(withVs), withVs).toBeDefined();
      expect(habitSticker(base)).toBe(habitSticker(withVs));
      expect(sameHabitIcon(withVs, base)).toBe(true);
    }
    expect(habitIconKey(` 🛏${VS15} `)).toBe('🛏');
    expect(sameHabitIcon('💧', '🫧')).toBe(false);
  });

  it('never resolves object-prototype names', () => {
    expect(habitSticker('toString')).toBeUndefined();
    expect(habitSticker('constructor')).toBeUndefined();
    expect(habitSticker('__proto__')).toBeUndefined();
  });
});

describe('<HabitIcon> once the art has loaded', () => {
  beforeAll(async () => {
    await habitIconsReady;
  });

  it('draws a decorative sticker for a known emoji', () => {
    const { container } = render(<HabitIcon emoji="🛏" size={40} />);
    const svg = container.querySelector('svg')!;
    expect(svg).toBeInTheDocument();
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('width', '40');
    expect(svg.childElementCount).toBeGreaterThan(0);
    expect(container.textContent).toBe('');
  });

  it('falls back to the emoji as text for anything unknown', () => {
    const { container } = render(<HabitIcon emoji="🦄" size={30} />);
    expect(container.querySelector('svg')).toBeNull();
    const span = container.querySelector('span')!;
    expect(span).toHaveTextContent('🦄');
    expect(span).toHaveAttribute('aria-hidden', 'true');
    expect(span.style.width).toBe('30px');
  });

  it('shows the drawn icons in the picker, same groups, and hands back the emoji string', () => {
    const onPick = vi.fn();
    const onClose = vi.fn();
    render(<EmojiPicker open value="🛏" onClose={onClose} onPick={onPick} />);
    const choices = [...screen.getAllByRole('button', { pressed: false }), ...screen.getAllByRole('button', { pressed: true })];
    expect(choices).toHaveLength(60);
    expect(choices.every((b) => b.querySelector('svg[aria-hidden="true"] path'))).toBe(true);
    // a saved '🛏' (no variation selector) still marks the picker's '🛏️' as chosen
    expect(screen.getByRole('button', { name: 'Bed' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Water drop' }));
    expect(onPick).toHaveBeenCalledWith('💧');
    expect(onClose).toHaveBeenCalled();
  });
});

describe('<HabitIcon> while the art is still loading', () => {
  afterEach(() => {
    vi.doUnmock('@/design-system/stickers/habits');
    vi.resetModules();
  });

  it('draws an empty box of the same size (no emoji text), then the sticker when the art lands', async () => {
    vi.resetModules();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    vi.doMock('@/design-system/stickers/habits', async () => {
      await gate;
      return vi.importActual('@/design-system/stickers/habits');
    });
    const fresh = await import('@/design-system/stickers/HabitIcon');
    const { container } = render(
      <>
        <fresh.HabitIcon emoji="🛏" size={40} className="block" />
        <fresh.HabitIcon emoji="🦄" size={24} />
      </>,
    );
    const boxes = container.querySelectorAll('svg');
    expect(boxes).toHaveLength(2);
    expect(boxes[0]).toHaveAttribute('width', '40');
    expect(boxes[0]).toHaveAttribute('height', '40');
    expect(boxes[0]).toHaveAttribute('aria-hidden', 'true');
    expect(boxes[0]).toHaveClass('block');
    expect(boxes[1]).toHaveAttribute('width', '24');
    expect([...boxes].every((b) => b.childElementCount === 0)).toBe(true);
    expect(container.textContent).toBe('');

    release();
    await act(async () => {
      await fresh.habitIconsReady;
    });
    expect(container.querySelector('svg')!.childElementCount).toBeGreaterThan(0);
    expect(container.textContent).toBe('🦄');
  });
});
