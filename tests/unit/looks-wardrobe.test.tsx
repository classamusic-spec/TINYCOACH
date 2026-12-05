/**
 * b11 looks: which look the companion wears (rules/looks.ts `lookNow`, every choice × night × season × pack) and the
 * Wardrobe's Looks section (features/garden/Looks.tsx): six picture chips (Classic, Follow the seasons, the four
 * seasons), the Follow the seasons note, the Glow at night switch; one tap chooses and saves; with the Supporter pack's
 * lock on (supporterStore `gateQa`) the pictures stay, one Supporter pack label links to the pack, nothing can be chosen
 * and one plain line says why; the pack brings choosing back. Each form's portrait repaints for every look.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { FORM_LOOKS, LOOK_CHOICES, lookNow, NIGHT_LOOK_AT, type LookChoice } from '@/game/rules/looks';
import { SEASONS, type Season } from '@/game/world/seasons';
import { Looks, portraitColors } from '@/features/garden/Looks';
import { Wardrobe } from '@/features/garden/Wardrobe';
import { StagePortrait } from '@/features/home/StagePortrait';
import { usePet } from '@/stores/petStore';
import { useProgress } from '@/stores/progressStore';
import { useSupporter } from '@/stores/supporterStore';
import { useSeasons } from '@/stores/seasonStore';

describe('lookNow: which look the companion wears', () => {
  const nights = [0, NIGHT_LOOK_AT - 0.01, NIGHT_LOOK_AT, 1];
  const seasons: (Season | null)[] = [...SEASONS, null];

  it('without the pack: always classic, whatever was chosen', () => {
    for (const choice of LOOK_CHOICES) for (const night of nights) for (const season of seasons) for (const nightLook of [false, true])
      expect(lookNow({ choice, nightLook, season, night, supporter: false })).toBe('classic');
  });

  it('with the pack: the night look after dark when it is on; otherwise the choice (Follow the seasons: the island’s season)', () => {
    for (const choice of LOOK_CHOICES)
      for (const night of nights)
        for (const season of seasons)
          for (const nightLook of [false, true]) {
            const got = lookNow({ choice, nightLook, season, night, supporter: true });
            const day: string = choice === 'seasons' ? (season ?? 'classic') : choice;
            expect(got, `${choice} night=${night} ${season} glow=${nightLook}`).toBe(nightLook && night >= NIGHT_LOOK_AT ? 'night' : day);
          }
  });

  it('every look it can return is a look every form has', () => {
    for (const choice of LOOK_CHOICES) for (const season of seasons) expect(FORM_LOOKS).toContain(lookNow({ choice, nightLook: true, season, night: 1, supporter: true }));
  });
});

describe('the portraits in each look', () => {
  it('classic draws the portrait’s own colors; every other look repaints every form', () => {
    for (let s = 0; s <= 5; s += 1) {
      expect(portraitColors(s, 'classic')).toBeUndefined();
      const classic = renderToStaticMarkup(<StagePortrait stage={s} size={56} />);
      for (const look of ['spring', 'summer', 'autumn', 'winter', 'night'] as const) {
        const c = portraitColors(s, look)!;
        for (const [k, v] of Object.entries(c)) expect(v, `${s} ${look} ${k}`).toMatch(/^#[0-9a-f]{6}$/);
        expect(renderToStaticMarkup(<StagePortrait stage={s} size={56} colors={c} />), `${s} ${look}`).not.toBe(classic);
      }
    }
  });
});

const section = () => screen.getByRole('region', { name: 'Looks' });
const chip = (name: string) => within(section()).getByRole('button', { name });
const NAMES = ['Classic', 'Follow the seasons', 'Spring', 'Summer', 'Autumn', 'Winter'];
const ui = () =>
  render(
    <MemoryRouter>
      <Looks />
    </MemoryRouter>,
  );

describe('the Wardrobe’s Looks section', () => {
  beforeEach(() => {
    localStorage.clear();
    usePet.getState().reset();
    useProgress.getState().reset();
    useProgress.setState({ hatched: true, stage: 2 });
    useSupporter.getState().reset();
    useSeasons.setState({ island: true });
  });
  afterEach(() => {
    cleanup();
    useSupporter.getState().reset();
  });

  it('six picture chips, the note, the switch; Classic is worn at first; no pack label while the lock is off', () => {
    ui();
    for (const name of NAMES) expect(chip(name).querySelector('svg')).not.toBeNull();
    expect(chip('Classic')).toHaveAttribute('aria-pressed', 'true');
    expect(within(section()).getByText(/Mallow changes with the island’s season\./)).toBeInTheDocument();
    expect(chip('Follow the seasons')).toHaveAttribute('aria-describedby');
    expect(within(section()).getByRole('switch', { name: /^Glow at night/ })).toHaveAttribute('aria-checked', 'false');
    expect(within(section()).queryByRole('link', { name: 'Supporter pack' })).toBeNull();
  });

  it('one tap chooses and saves; the switch turns the night glow on and off', () => {
    ui();
    for (const [name, id] of [
      ['Autumn', 'autumn'],
      ['Follow the seasons', 'seasons'],
      ['Winter', 'winter'],
      ['Classic', 'classic'],
    ] as [string, LookChoice][]) {
      fireEvent.click(chip(name));
      expect(usePet.getState().look).toBe(id);
      expect(chip(name)).toHaveAttribute('aria-pressed', 'true');
      for (const other of NAMES.filter((n) => n !== name)) expect(chip(other)).toHaveAttribute('aria-pressed', 'false');
    }
    const glow = within(section()).getByRole('switch', { name: /^Glow at night/ });
    fireEvent.click(glow);
    expect(usePet.getState().nightLook).toBe(true);
    fireEvent.click(glow);
    expect(usePet.getState().nightLook).toBe(false);
  });

  it('Follow the seasons with seasons off on the island says it wears classic', () => {
    useSeasons.setState({ island: false });
    usePet.getState().setLook('seasons');
    ui();
    expect(within(section()).getByText(/Seasons on the island are off in Settings, so Mallow wears its classic colors\./)).toBeInTheDocument();
  });

  it('with the lock on and no pack: pictures kept, one label to the pack, a plain reason, nothing can be chosen', () => {
    usePet.getState().setLook('autumn');
    usePet.getState().setNightLook(true);
    act(() => useSupporter.setState({ gateQa: true }));
    ui();
    const links = within(section()).getAllByRole('link', { name: 'Supporter pack' });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', '/supporter');
    expect(within(section()).getByText('Looks come with the Supporter pack. Mallow wears its classic colors.')).toBeInTheDocument();
    for (const name of NAMES) {
      expect(chip(name).querySelector('svg')).not.toBeNull();
      expect(chip(name)).toHaveAttribute('aria-disabled', 'true');
    }
    // what it wears (classic) shows as worn; a tap changes nothing; the switch is off and can't be used
    expect(chip('Classic')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Autumn')).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(chip('Winter'));
    expect(usePet.getState().look).toBe('autumn');
    const glow = within(section()).getByRole('switch', { name: /^Glow at night/ });
    expect(glow).toBeDisabled();
    expect(glow).toHaveAttribute('aria-checked', 'false');
    // no price, countdown or "limited"
    expect(section().textContent).not.toMatch(/\$|€|£|limited|only today|left/i);
    // the pack brings it all back (the saved choice included)
    act(() => useSupporter.getState().setUnlocked(true));
    expect(within(section()).queryByRole('link', { name: 'Supporter pack' })).toBeNull();
    expect(chip('Autumn')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('Autumn')).not.toHaveAttribute('aria-disabled');
    fireEvent.click(chip('Winter'));
    expect(usePet.getState().look).toBe('winter');
  });

  it('sits in the Wardrobe, under the hats', () => {
    render(
      <MemoryRouter>
        <Wardrobe />
      </MemoryRouter>,
    );
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings.indexOf('Looks')).toBeGreaterThan(headings.indexOf('Hats'));
  });
});
