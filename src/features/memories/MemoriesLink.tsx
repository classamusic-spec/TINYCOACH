/**
 * A doorway to the Memory Jar and the monthly Memory Book (for the lead to place, e.g. Garden → Keepsakes).
 */
import { Link } from 'react-router';
import clsx from 'clsx';
import { ChevronRight } from 'lucide-react';
import { useMemories } from '@/stores/memoryStore';
import { JarArt } from './JarArt';

export function MemoriesLink({ className }: { className?: string }) {
  const count = useMemories((s) => s.notes.length);
  return (
    <Link
      to="/memories"
      className={clsx('flex items-center gap-3 rounded-[1.4rem] bg-surface p-3 ring-1 ring-line transition active:scale-[0.98]', className)}
    >
      <JarArt count={count} size={44} />
      <span className="min-w-0 flex-1">
        <span className="block font-display text-lg leading-tight font-semibold text-ink">Memory Jar & Book</span>
        <span className="block text-sm text-ink-soft">
          {count === 0 ? 'Tiny lines and monthly pages, kept on this device.' : `${count} little ${count === 1 ? 'paper' : 'papers'} · monthly pages`}
        </span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-ink-soft" aria-hidden />
    </Link>
  );
}
