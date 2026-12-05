/**
 * b11, the Supporter pack around the shelves:
 * - keep what people have: once per device, a garden keeps the worlds of the forms it has reached (stage 0/2/3/5
 *   saves), never twice, and nothing it owns goes away;
 * - an evolution: with the pack (everyone, while the lock is off) the world is granted and moved to, as before; without
 *   it the form still grows, the companion stays where it is, and one calm note comes on the place's turn, once;
 * - the pack's page in its three states (preview, lock on, unlocked) with no price anywhere, and its Settings row;
 * - the FAQ and the Supporter Pack Policy say the one-time pack.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { usePet } from '@/stores/petStore';
import { useProgress } from '@/stores/progressStore';
import { useProfile } from '@/stores/profileStore';
import { useSupporter } from '@/stores/supporterStore';
import { useStage } from '@/game/scene/stageStore';
import { SUPPORTER_PARTS } from '@/game/rules/supporter';
import { __resetLayers } from '@/design-system';
import { CelebrationLayer } from '@/features/home/CelebrationLayer';
import { keepReachedRealms, REALMS } from '@/features/supporter/keep';
import { __resetRealmNotes, evolutionWorld, noteRealmLater, useRealmNote } from '@/features/supporter/evolutionWorld';
import RealmNote, { realmNoteCopy } from '@/features/supporter/RealmNote';
import SupporterScreen from '@/features/supporter/SupporterScreen';
import { packPageState, partCopy } from '@/features/supporter/packPage';
import SettingsScreen from '@/features/settings/SettingsScreen';
import { FAQ, searchFaq } from '@/features/support/faq';
import { LEGAL_DOCS, legalDocBody } from '@/features/legal/documents';

beforeAll(() => {
  (Element.prototype as unknown as { scrollTo: () => void }).scrollTo = () => {};
  (Element.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {};
  window.scrollTo = (() => {}) as typeof window.scrollTo;
});

let root: HTMLDivElement;
beforeEach(() => {
  localStorage.clear();
  // (gameEvents is not cleared here: the celebration sequencer's own listener, which starts the new form's breath after
  // "Wonderful!", is registered once as the module loads)
  useProgress.getState().reset();
  usePet.getState().reset();
  useProfile.getState().reset();
  useSupporter.getState().reset();
  __resetRealmNotes();
  useStage.setState({ view: 'hidden', cinematic: null, ready: false });
  root = document.createElement('div');
  root.id = 'root';
  document.body.appendChild(root);
});
afterEach(() => {
  cleanup();
  __resetLayers();
  root.remove();
  vi.useRealTimers();
});

describe('keep what people have (once per device)', () => {
  const garden = (stage: number, owned = ['env-meadow', 'decor-lanterns']) => {
    useProgress.setState({ hatched: stage > 0, stage });
    usePet.setState({ owned });
  };

  it('the realms are the three later forms’ worlds', () => {
    expect(REALMS.map((r) => r.id)).toEqual(['env-blossom', 'env-starbloom', 'env-prism']);
  });

  it('a stage-5 save keeps all three worlds, and the device remembers it kept', () => {
    garden(5);
    expect(keepReachedRealms()).toEqual(['env-blossom', 'env-starbloom', 'env-prism']);
    expect(usePet.getState().owned).toEqual(['env-meadow', 'decor-lanterns', 'env-blossom', 'env-starbloom', 'env-prism']);
    expect(useSupporter.getState().kept).toBe(true);
  });

  it('a stage-3 save keeps the Honey bloom garden only; stage 2 and an unhatched garden keep none', () => {
    garden(3);
    expect(keepReachedRealms()).toEqual(['env-blossom']);
    useSupporter.getState().reset();
    garden(2);
    expect(keepReachedRealms()).toEqual([]);
    expect(usePet.getState().owned).toEqual(['env-meadow', 'decor-lanterns']);
    expect(useSupporter.getState().kept).toBe(true);
    useSupporter.getState().reset();
    garden(0, []);
    expect(keepReachedRealms()).toEqual([]);
    expect(useSupporter.getState().kept).toBe(true);
  });

  it('never runs twice: a later evolution opens its world with the pack, not by this pass', () => {
    garden(2);
    keepReachedRealms();
    garden(4);
    expect(keepReachedRealms()).toEqual([]);
    expect(usePet.getState().owned).not.toContain('env-blossom');
  });

  it('what a garden already owns stays, and is never added twice', () => {
    garden(4, ['env-meadow', 'env-blossom', 'hat-bow']);
    expect(keepReachedRealms()).toEqual(['env-starbloom']);
    expect(usePet.getState().owned).toEqual(['env-meadow', 'env-blossom', 'hat-bow', 'env-starbloom']);
  });

  it('a device that kept before the save loaded (tc.supporter.v1 saved) does nothing', () => {
    useSupporter.setState({ kept: true });
    garden(5);
    expect(keepReachedRealms()).toEqual([]);
    expect(usePet.getState().owned).toEqual(['env-meadow', 'decor-lanterns']);
  });
});

describe('an evolution and its form’s world', () => {
  it('decides: with the pack, move; without it, the note; a preview, a second press or a form with no world, nothing', () => {
    expect(evolutionWorld({ grown: true, world: true, supporter: true })).toBe('move');
    expect(evolutionWorld({ grown: true, world: true, supporter: false })).toBe('note');
    expect(evolutionWorld({ grown: false, world: true, supporter: false })).toBe('none');
    expect(evolutionWorld({ grown: true, world: false, supporter: false })).toBe('none');
  });

  const fakeClock = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  /** A Budling due to grow into a Blossom, on Home, its reveal on screen. */
  function evolveToBlossom() {
    useStage.setState({ view: 'home', cinematic: null, ready: true });
    useProgress.getState().hatch();
    useProgress.setState({ stage: 2, pendingEvolution: 3 });
    usePet.setState({ owned: ['env-meadow'], environment: 'env-meadow' });
    render(
      <MemoryRouter initialEntries={['/']}>
        <CelebrationLayer />
      </MemoryRouter>,
      { container: root },
    );
    act(() => useStage.getState().startCinematic('evolve', 2, 3));
    act(() => useStage.getState().setCinematicPhase('reveal'));
    return screen.getByRole('dialog', { name: /evolved into/ });
  }

  it('with the pack (the lock off): the world is granted and the companion moves there, as before; no note', () => {
    fakeClock();
    const reveal = evolveToBlossom();
    expect(reveal).toHaveTextContent('A new place opens: Honey bloom garden');
    fireEvent.click(within(reveal).getByRole('button', { name: 'Wonderful!' }));
    expect(useProgress.getState().stage).toBe(3);
    expect(usePet.getState().owned).toContain('env-blossom');
    expect(usePet.getState().environment).toBe('env-blossom');
    act(() => vi.advanceTimersByTime(12_000));
    expect(useRealmNote.getState().stage).toBeNull();
  });

  it('without the pack: the form grows, the companion stays home, and the note comes on the place’s turn, once', () => {
    fakeClock();
    useSupporter.setState({ gateQa: true });
    const reveal = evolveToBlossom();
    expect(reveal).not.toHaveTextContent('A new place opens');
    fireEvent.click(within(reveal).getByRole('button', { name: 'Wonderful!' }));
    expect(useProgress.getState().stage).toBe(3);
    expect(usePet.getState().environment).toBe('env-meadow');
    expect(usePet.getState().owned).not.toContain('env-blossom');
    // the new form breathes first (nothing on top for 7 s), then the note has the place's turn
    act(() => vi.advanceTimersByTime(4000));
    expect(useRealmNote.getState().stage).toBeNull();
    act(() => vi.advanceTimersByTime(8000));
    expect(useRealmNote.getState().stage).toBe(3);
    act(() => useRealmNote.getState().close());
    // once per form: asking again never brings it back
    noteRealmLater(3);
    act(() => vi.advanceTimersByTime(12_000));
    expect(useRealmNote.getState().stage).toBeNull();
  });

  it('the note: the world’s picture and name, that it comes with the pack, where the companion stays; See the pack / Not now', () => {
    expect(realmNoteCopy(3)).toEqual({ title: 'Blossom’s own world', line: 'Blossom has its own world, the Honey bloom garden. It comes with the Supporter pack.' });
    expect(realmNoteCopy(4)?.line).toBe('Starbloom has its own world, the Starlight grove. It comes with the Supporter pack.');
    expect(realmNoteCopy(2)).toBeNull();
    useProfile.setState({ petName: 'Pip' });
    usePet.setState({ environment: 'env-moonlight' });
    const onClose = vi.fn();
    render(
      <MemoryRouter>
        <RealmNote stage={5} onClose={onClose} />
      </MemoryRouter>,
    );
    const note = screen.getByRole('alertdialog', { name: 'Prism Guardian’s own world' });
    expect(note).toHaveTextContent('Prism Guardian has its own world, the Prism isle. It comes with the Supporter pack.');
    expect(note).toHaveTextContent('Pip stays in the Moonlight garden.');
    expect(within(note).getByRole('link', { name: 'See the pack' })).toHaveAttribute('href', '/supporter');
    expect(note.textContent!.toLowerCase()).not.toMatch(/\$|€|price|limited|today only/);
    fireEvent.click(within(note).getByRole('button', { name: 'Not now' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('the pack’s page', () => {
  const page = () =>
    render(
      <MemoryRouter>
        <SupporterScreen />
      </MemoryRouter>,
    );
  const noPrice = () => {
    const text = document.body.textContent!.toLowerCase();
    for (const bad of ['$', '€', '£', 'price', 'limited', 'countdown', 'only today', 'buy now']) expect(text).not.toContain(bad);
  };

  it('knows its three states', () => {
    expect(packPageState({ gate: false, unlocked: false })).toBe('preview');
    expect(packPageState({ gate: false, unlocked: true })).toBe('preview');
    expect(packPageState({ gate: true, unlocked: false })).toBe('locked');
    expect(packPageState({ gate: true, unlocked: true })).toBe('thanks');
  });

  it('the preview (lock off): the title, the plain line, every part in order with pictures, what’s free, no button', async () => {
    useProfile.setState({ petName: 'Pip' });
    page();
    expect(screen.getByRole('heading', { level: 1, name: 'The Supporter pack' })).toBeInTheDocument();
    expect(screen.getByText('Extras for your island, paid once. Everything that helps you do things stays free.')).toBeInTheDocument();
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(SUPPORTER_PARTS.map((p) => partCopy(p, 'Pip').title));
    expect(headings.at(-1)).toBe('Room styles for Pip’s house');
    // (b11 merge: the decor sets' stickers are a lazy chunk, so their pictures arrive a moment later)
    for (const part of SUPPORTER_PARTS) await waitFor(() => expect(document.querySelector(`section[data-part="${part}"] svg`)).not.toBeNull());
    expect(screen.getByRole('region', { name: 'Free forever' })).toHaveTextContent(
      'Free forever: every habit, routine, timer and helper, Calm mode, every form Pip grows into, your data and the help pages.',
    );
    expect(screen.getByText('In this preview, everything in the pack is open to try.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Coming with the app' })).toBeNull();
    noPrice();
  });

  it('the lock on without the pack: a disabled “Coming with the app”, no preview line, no price', () => {
    useSupporter.setState({ gateQa: true });
    page();
    expect(screen.getByRole('button', { name: 'Coming with the app' })).toBeDisabled();
    expect(screen.queryByText('In this preview, everything in the pack is open to try.')).toBeNull();
    noPrice();
  });

  it('the pack unlocked: the thank-you, no button, no price', () => {
    useSupporter.setState({ gateQa: true });
    useSupporter.getState().setUnlocked(true);
    page();
    expect(screen.getByText('Thank you for supporting the island.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Coming with the app' })).toBeNull();
    noPrice();
  });

  it('Settings has one calm row that opens it', () => {
    render(
      <MemoryRouter>
        <SettingsScreen />
      </MemoryRouter>,
    );
    const row = screen.getByRole('link', { name: /^Supporter pack/ });
    expect(row).toHaveAttribute('href', '/supporter');
    expect(row).toHaveTextContent('Optional extras for your island, paid once.');
  });
});

describe('help and the policy say the one-time pack', () => {
  const answer = (id: string) => FAQ.find((f) => f.id === id)!;

  it('billing: no subscription, no purchases in the preview, one optional pack paid once; refunds through the App Store', () => {
    expect(answer('billing-none').a).toContain('There is no subscription, and this preview has no purchases');
    expect(answer('billing-none').a).toContain('one optional Supporter pack, paid once');
    expect(answer('billing-refund').a).toContain('refunds go through the App Store');
    for (const f of FAQ.filter((x) => x.category === 'The Supporter pack & billing')) {
      expect(f.a).not.toMatch(/premium|paid plans|\$|€/i);
    }
  });

  it('what’s in the pack, and nothing anyone has is locked', () => {
    expect(answer('pack-what').q).toBe('What’s in the Supporter pack?');
    expect(answer('pack-what').a).toContain('each later form’s own world');
    expect(answer('pack-what').a).toContain('Growing into every form is free');
    expect(answer('pack-keep').q).toBe('Will anything I have now be locked?');
    expect(answer('pack-keep').a.startsWith('No. Anything you have stays yours.')).toBe(true);
    expect(searchFaq('supporter pack')[0]!.id).toBe('pack-what');
  });

  it('the Supporter Pack Policy is a draft about one pack, paid once, with no price', () => {
    expect(LEGAL_DOCS.find((d) => d.slug === 'subscription')!.title).toBe('Supporter Pack Policy');
    const body = legalDocBody('subscription')!;
    expect(body).toContain('# Supporter Pack Policy');
    expect(body).toContain('Draft — requires qualified legal review before publication.');
    expect(body).toContain('One optional purchase, paid once.');
    expect(body).not.toMatch(/premium|\$|€|£|\d+\.\d\d/i);
  });
});
