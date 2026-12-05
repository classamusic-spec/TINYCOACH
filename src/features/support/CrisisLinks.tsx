/**
 * Reach a real person now: one tap to call or text 988, a free helpline finder for every other country, and what to
 * do in immediate danger. Shown at the top of Help & support (D-192: it used to live only inside the demo coach's
 * crisis reply; the demo coach is gone, and these links stay one tap away). Mallow Days is not a crisis service and
 * watches nothing: this is information, always shown, never triggered.
 */
import { Globe, HeartHandshake, Phone } from 'lucide-react';

export function CrisisLinks() {
  return (
    <section aria-label="Reach a real person now" className="space-y-2 rounded-[1.5rem] bg-[#eeeafc] p-4 text-[#3f347d] dark:bg-[#2a2742] dark:text-lavender">
      <h2 className="flex items-center gap-2 font-bold">
        <HeartHandshake size={18} aria-hidden /> Reach a real person now
      </h2>
      <p className="text-[0.95rem]">Support isn’t a crisis service. If you’re not okay, these are free and open now.</p>
      <a href="tel:988" className="flex min-h-12 items-center gap-3 rounded-2xl bg-surface px-4 font-semibold text-ink ring-1 ring-line">
        <Phone size={18} aria-hidden /> Call or text 988 (US & Canada)
      </a>
      <a
        href="https://findahelpline.com"
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-h-12 items-center gap-3 rounded-2xl bg-surface px-4 font-semibold text-ink ring-1 ring-line"
      >
        <Globe size={18} aria-hidden /> Find a free helpline in your country
      </a>
      <p className="px-1 text-sm">In immediate danger? Call your local emergency number (911 in the US, 112 in the EU, 999 in the UK).</p>
    </section>
  );
}
