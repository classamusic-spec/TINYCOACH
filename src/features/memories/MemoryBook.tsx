/**
 * Monthly Memory Book — one page per month: the companion's portrait, how many days you showed up (a count,
 * nothing more), forms reached, postcards collected, a few papers from the jar and the week's little themes.
 * Share uses the Web Share API (text only) and falls back to the clipboard; notes stay out unless switched on.
 */
import { useMemo, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, ClipboardCheck, Share2 } from 'lucide-react';
import { Button, IconButton, Toggle, toast } from '@/design-system';
import { stageDef } from '@/game/rules/evolution';
import { todayKey } from '@/game/services/progression';
import { StagePortrait } from '@/features/home/StagePortrait';
import { useMemories, noteDate } from '@/stores/memoryStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { dateKey } from '@/utils/time';
import { MemoryPaper } from './MemoryJar';
import { bookMonths, bookShareText, fewNotes, monthBook, showedUpLine, type MonthKey } from './recap';
import { ridingPostcardId, useExpeditions } from '@/stores/expeditionStore';
import { postcardById, withoutRiding } from '@/game/rules/postcards';
import { StampArt } from '@/design-system/stickers';
import { useSeasonalPostcards } from '@/game/services/seasonalPostcards';

type ShareOutcome = 'shared' | 'cancelled' | 'copied' | 'failed';

function copyWithTextarea(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/** Share text through the system sheet when there is one, otherwise copy it. Nothing is sent anywhere by us. */
export async function shareOrCopy(text: string, title: string): Promise<ShareOutcome> {
  const nav = typeof navigator === 'undefined' ? null : navigator;
  if (nav && typeof nav.share === 'function' && (typeof nav.canShare !== 'function' || nav.canShare({ title, text }))) {
    try {
      await nav.share({ title, text });
      return 'shared';
    } catch (err) {
      if ((err as { name?: string } | null)?.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    if (!nav?.clipboard?.writeText) throw new Error('no clipboard');
    await nav.clipboard.writeText(text);
    return 'copied';
  } catch {
    return copyWithTextarea(text) ? 'copied' : 'failed';
  }
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-5">
      <h3 className="mb-2 text-[0.75rem] font-extrabold tracking-[0.08em] text-[#7d5f22] uppercase dark:text-[#e6c77a]">{title}</h3>
      {children}
    </section>
  );
}

export function MemoryBook({ month, onMonth }: { month: MonthKey; onMonth: (m: MonthKey) => void }) {
  const petName = useProfile((s) => s.petName) || 'Mallow';
  const seasonalWords = useSeasonalPostcards(); // arc: the seasons' postcards' words load in their own chunk
  const showedUpDays = useProgress((s) => s.showedUpDays);
  const evolutionHistory = useProgress((s) => s.evolutionHistory);
  const allPostcards = useProgress((s) => s.postcards);
  // The card riding in a packed trip stays a surprise here too (and out of the share text) until it's home.
  const riding = useExpeditions(ridingPostcardId);
  const postcards = useMemo(() => withoutRiding(allPostcards, riding), [allPostcards, riding]);
  const stage = useProgress((s) => s.stage);
  const hatched = useProgress((s) => s.hatched);
  const notes = useMemories((s) => s.notes);
  const themes = useMemories((s) => s.themes);
  const timeZone = useSettings((s) => s.timeZone);
  const dayStartHour = useSettings((s) => s.dayStartHour);
  const [withNotes, setWithNotes] = useState(false);
  const today = todayKey();

  const evolution = useMemo(
    () =>
      evolutionHistory.flatMap((e) => {
        const d = new Date(e.at);
        return Number.isFinite(d.getTime()) ? [{ stage: e.stage, day: dateKey(d, timeZone, dayStartHour) }] : [];
      }),
    [evolutionHistory, timeZone, dayStartHour],
  );
  const months = useMemo(() => bookMonths({ today, showedUpDays, evolution, postcards, notes }), [today, showedUpDays, evolution, postcards, notes]);
  // A month without a page (or in the future) opens the closest page that exists.
  const shown = months.includes(month) ? month : (months.filter((m) => m <= month).pop() ?? months[months.length - 1]!);
  const idx = months.indexOf(shown);
  const prev = idx > 0 ? months[idx - 1] : null;
  const next = idx < months.length - 1 ? months[idx + 1] : null;
  const book = useMemo(
    () => monthBook({ month: shown, today, showedUpDays, evolution, postcards, notes, themes, currentStage: hatched ? stage : 0 }),
    // (`seasonalWords`: the page is worked out again once the seasons' postcards' words have landed)
    [shown, today, showedUpDays, evolution, postcards, notes, themes, hatched, stage, seasonalWords],
  );
  const line = showedUpLine(book);
  const few = fewNotes(book.notes);
  const form = stageDef(book.stage);

  const share = async () => {
    const outcome = await shareOrCopy(bookShareText(book, petName, withNotes), `My ${book.name} with ${petName}`);
    if (outcome === 'copied') toast({ icon: <ClipboardCheck size={22} aria-hidden />, title: 'Copied', body: 'Your page is ready to paste anywhere you like.' });
    if (outcome === 'failed') {
      toast({ icon: <BookOpen size={22} aria-hidden />, title: 'Sharing isn’t available here', body: 'Your page is still right here whenever you want it.' });
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2" role="group" aria-label="Choose a month">
        <IconButton label="Earlier month" tone="surface" size="sm" disabled={!prev} onClick={() => prev && onMonth(prev)} className="disabled:opacity-35">
          <ChevronLeft size={20} />
        </IconButton>
        <p className="font-display text-lg font-semibold text-ink" aria-live="polite">
          {book.name} {book.year}
        </p>
        <IconButton label="Later month" tone="surface" size="sm" disabled={!next} onClick={() => next && onMonth(next)} className="disabled:opacity-35">
          <ChevronRight size={20} />
        </IconButton>
      </div>

      <article
        aria-labelledby="book-title"
        className="relative overflow-hidden rounded-[1.75rem] bg-[linear-gradient(180deg,#fffdf7_0%,#fff5e0_100%)] px-5 pt-6 pb-6 text-[#3f3420] shadow-[0_18px_40px_-26px_rgba(80,60,20,0.6),inset_10px_0_18px_-14px_rgba(120,90,40,0.35)] ring-1 ring-[#efdcb0] dark:bg-[linear-gradient(180deg,#1f2c22_0%,#192419_100%)] dark:text-cream dark:ring-[#3c4e3f] dark:shadow-[0_18px_40px_-26px_rgba(0,0,0,0.8),inset_10px_0_18px_-14px_rgba(0,0,0,0.6)]"
      >
        {/* ribbon bookmark */}
        <span aria-hidden className="absolute top-0 right-6 h-12 w-5 bg-[#f38d9a] [clip-path:polygon(0_0,100%_0,100%_100%,50%_78%,0_100%)] dark:bg-[#d9738a]" />
        <header className="flex flex-col items-center text-center">
          <div className="grid size-32 place-items-center rounded-full bg-[radial-gradient(circle_at_50%_40%,#ffffff_0%,#fff1c9_70%,transparent_72%)] dark:bg-[radial-gradient(circle_at_50%_40%,#35503d_0%,#22362a_70%,transparent_72%)]">
            <StagePortrait stage={book.stage} size={112} title={`${petName} the ${form.name}`} />
          </div>
          <p className="mt-1 text-[0.75rem] font-extrabold tracking-[0.08em] text-[#7d5f22] uppercase dark:text-[#e6c77a]">{petName}’s memory book</p>
          <h2 id="book-title" className="font-display text-[1.75rem] leading-tight font-semibold">
            {book.name} {book.year}
          </h2>
          <p className="mt-3 max-w-[22rem] font-display text-[1.25rem] leading-snug font-semibold text-balance">
            {line ?? (book.current ? `${book.name}’s page is just beginning.` : `A gentle page for ${book.name}.`)}
          </p>
        </header>

        {book.forms.length > 0 && (
          <Section title={book.forms.length === 1 ? 'A new form' : 'New forms'}>
            <ul className="flex flex-col gap-2">
              {book.forms.map((f) => (
                <li key={`${f.stage}-${f.day}`} className="flex items-center gap-3 rounded-2xl bg-white/65 px-3 py-2 dark:bg-white/5">
                  <StagePortrait stage={f.stage} size={40} />
                  <span className="min-w-0 flex-1 font-bold">{f.hatched ? `Hatched as a ${f.name}` : `Grew into a ${f.name}`}</span>
                  <span className="shrink-0 text-sm font-semibold opacity-75">{noteDate(f.day, { month: 'short', day: 'numeric' })}</span>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {book.postcards.length > 0 && (
          <Section title={`${book.postcards.length} ${book.postcards.length === 1 ? 'postcard' : 'postcards'} collected`}>
            <ul className="grid grid-cols-2 gap-2">
              {book.postcards.map((p) => {
                const stamp = postcardById(p.id)?.stamp;
                return (
                  <li key={`${p.id}-${p.day}`} className="flex min-w-0 items-center gap-2 rounded-2xl bg-white/65 px-3 py-2 dark:bg-white/5">
                    {stamp && <StampArt stamp={stamp} size={34} className="-my-1 shrink-0" />}
                    <span className="line-clamp-2 min-w-0 text-sm leading-tight font-bold">{p.title}</span>
                  </li>
                );
              })}
            </ul>
          </Section>
        )}

        {few.length > 0 && (
          <Section title="From the Memory Jar">
            <ul className="flex flex-col gap-3">
              {few.map((n, i) => (
                <li key={n.id} className="list-none">
                  <MemoryPaper note={n} tilt={i % 2 ? 0.6 : -0.6} />
                </li>
              ))}
            </ul>
          </Section>
        )}

        {book.themes.length > 0 && (
          <Section title={book.themes.length === 1 ? 'A little theme' : 'Little themes'}>
            <p className="font-bold">{book.themes.join(' · ')}</p>
          </Section>
        )}
      </article>

      <div className="card-soft flex flex-col gap-1 p-4">
        {book.notes.length > 0 && (
          <Toggle checked={withNotes} onChange={setWithNotes} label="Include my notes" description="Off unless you turn it on. Your notes are private." />
        )}
        <Button block icon={<Share2 size={18} />} onClick={() => void share()}>
          Share this page
        </Button>
        <p className="mt-1 text-center text-xs text-ink-soft">Shares a little text summary. Nothing is uploaded.</p>
      </div>
    </div>
  );
}
