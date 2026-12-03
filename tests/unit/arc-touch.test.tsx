/**
 * b4 r3 (arc): touch targets and the studio's narrow panel. The design system's switch (Settings, Habits) is a 52 × 44
 * target with its 52 × 32 drawing inside; the studio's sections can sit two to a row (none scrolls sideways); a row
 * that scrolls fades only at the edges where there is more; the 2D companion (no WebGL) stands in the studio's free band
 * too. (Layout itself is measured in e2e: arc-studio.spec.ts.)
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Segmented, Toggle } from '@/design-system';
import { edgeMask } from '@/features/studio/useEdgeFade';
import { skyFraming } from '@/app/SkyCompanion';

afterEach(cleanup);

describe('the switch', () => {
  it('is a 44 px tall, 52 px wide touch target, drawn 52 × 32 inside it', () => {
    const onChange = vi.fn();
    render(<Toggle checked={false} onChange={onChange} label="Low stimulation" description="Softer colours." />);
    const sw = screen.getByRole('switch', { name: /^Low stimulation/ });
    // the target: h-11 (2.75rem = 44 px) × w-[3.25rem] (52 px)
    expect(sw.className).toMatch(/\bh-11\b/);
    expect(sw.className).toContain('w-[3.25rem]');
    // the drawing: a 32 px track (h-8) of the same width, hidden from screen readers, with the knob inside
    const track = sw.querySelector('[aria-hidden]')!;
    expect(track.className).toMatch(/\bh-8\b/);
    expect(track.className).toContain('w-[3.25rem]');
    expect(track.querySelector('span')).not.toBeNull();
    // the focus ring hugs the drawing, not the larger target
    expect(sw.className).toContain('focus-visible:outline-0');
    expect(track.className).toContain('group-focus-visible:outline-3');
    // it still names itself from its label and flips on a tap
    fireEvent.click(sw);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('a tap on its label still flips it', () => {
    const onChange = vi.fn();
    render(<Toggle checked onChange={onChange} label="Haptics" />);
    fireEvent.click(screen.getByText('Haptics'));
    expect(onChange).toHaveBeenCalledWith(false);
  });
});

describe('Segmented, two to a row', () => {
  const opts = [
    { value: 'pose', label: 'Animations' },
    { value: 'look', label: 'Accessories' },
    { value: 'world', label: 'World' },
    { value: 'health', label: 'Health' },
  ];
  it('lays the options out in two columns that never scroll sideways, and keeps the arrow keys', () => {
    const onChange = vi.fn();
    render(<Segmented label="Studio section" value="pose" options={opts} onChange={onChange} grid />);
    const group = screen.getByRole('radiogroup', { name: 'Studio section' });
    expect(group.className).toContain('grid-cols-2');
    expect(group.className).not.toContain('overflow-x-auto');
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(4);
    for (const r of radios) expect(r.className).toMatch(/\bmin-h-11\b/);
    fireEvent.keyDown(radios[0]!, { key: 'ArrowDown' });
    expect(onChange).toHaveBeenLastCalledWith('look');
  });

  it('without `grid` it is the one-row track it always was', () => {
    render(<Segmented label="Theme" value="a" options={[{ value: 'a', label: 'Auto' }, { value: 'b', label: 'Light' }]} onChange={() => {}} />);
    const group = screen.getByRole('radiogroup', { name: 'Theme' });
    expect(group.className).toContain('overflow-x-auto');
    expect(group.className).not.toContain('grid-cols-2');
  });
});

describe('edgeMask: a scrolling row shows that it scrolls', () => {
  it('fades only the edges with more beyond them', () => {
    expect(edgeMask('x', false, false)).toBeUndefined();
    const end = edgeMask('x', false, true)!;
    expect(end.maskImage).toBe('linear-gradient(to right, #000 0, #000 calc(100% - 28px), transparent 100%)');
    expect(end.WebkitMaskImage).toBe(end.maskImage);
    expect(edgeMask('x', true, false)!.maskImage).toBe('linear-gradient(to right, transparent 0, #000 28px, #000 100%)');
    expect(edgeMask('y', true, true)!.maskImage).toBe('linear-gradient(to bottom, transparent 0, #000 28px, #000 calc(100% - 28px), transparent 100%)');
  });
});

describe('the 2D companion in the Design studio', () => {
  it('stands in the band the studio leaves, like the 3D camera frames it', () => {
    const band = { top: 0.11, bottom: 0.5, left: 0, right: 1 };
    expect(skyFraming('studio', band, true)).toEqual({ x: 0.5, y: band.top + (band.bottom - band.top) * 0.56, room: band.bottom - band.top });
    const docked = { top: 0.1, bottom: 0.98, left: 0.02, right: 0.64 };
    expect(skyFraming('studio', docked, false).x).toBeCloseTo(0.33, 6);
    // (without a band, its own framing as before)
    expect(skyFraming('studio', null, false)).toMatchObject({ x: 0.5, y: 0.36 });
  });
});
