import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import clsx from 'clsx';
import { ChevronDown, HeartHandshake, Inbox, MessageSquarePlus, Search, ShieldAlert, TriangleAlert } from 'lucide-react';
import { Page } from '@/app/AppShell';
import { Button, Sheet, TextField, toast } from '@/design-system';
import { UiArt } from '@/design-system/stickers/ui';
import { TICKET_CATEGORIES, useSupport, type SupportTicket, type TicketCategory } from '@/stores/supportStore';
import { sound } from '@/sound/soundEngine';
import { Badge, SectionCard, Portal } from '@/features/settings/chrome';
import { FAQ, searchFaq, type FaqItem } from './faq';

export default function SupportScreen() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [created, setCreated] = useState<SupportTicket | null>(null);
  const tickets = useSupport((s) => s.tickets);

  const results = useMemo(() => searchFaq(query), [query]);
  const grouped = useMemo(() => {
    const map = new Map<string, FaqItem[]>();
    for (const item of results) {
      const list = map.get(item.category) ?? [];
      list.push(item);
      map.set(item.category, list);
    }
    return [...map.entries()];
  }, [results]);

  return (
    <Page title="Help & support" subtitle="Friendly answers, fast.">
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-[1.5rem] bg-[#eeeafc] p-4 text-[#3f347d] dark:bg-[#2a2742] dark:text-lavender">
          <ShieldAlert size={20} className="mt-0.5 shrink-0" />
          <p className="text-[0.95rem]">
            Support isn’t a crisis service. If you’re in danger, call your local emergency number. In the US, call or text 988.
            Elsewhere, see{' '}
            <a href="https://findahelpline.com" target="_blank" rel="noopener noreferrer" className="font-bold underline">
              findahelpline.com
            </a>
            .
          </p>
        </div>

        <label className="glass flex min-h-14 items-center gap-3 rounded-full px-5 transition focus-within:ring-2 focus-within:ring-primary">
          <Search size={20} className="text-ink-soft" />
          <span className="sr-only">Search help</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search answers — try “delete my data”"
            style={{ outline: 'none' }}
            className="min-h-12 min-w-0 flex-1 bg-transparent text-ink placeholder:text-ink-faint"
          />
        </label>

        {grouped.length === 0 ? (
          <div className="card-soft p-6 text-center">
            <p className="font-display text-lg font-semibold text-ink">No matching answers</p>
            <p className="mt-1 text-ink-soft">Try other words, or send us a note below.</p>
          </div>
        ) : (
          grouped.map(([category, items]) => (
            <section key={category} aria-label={category}>
              <h2 className="mb-2 px-1 text-sm font-extrabold tracking-wide text-ink-soft uppercase">{category}</h2>
              <ul className="card-soft divide-y divide-line overflow-hidden p-0">
                {items.map((item) => {
                  const isOpen = open === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => {
                          setOpen(isOpen ? null : item.id);
                          sound.play('ui_tap_soft');
                        }}
                        className="flex min-h-14 w-full items-center gap-3 px-5 py-3 text-left hover:bg-surface-2/60"
                      >
                        <span className="flex-1 font-semibold text-ink">{item.q}</span>
                        <ChevronDown size={20} className={clsx('shrink-0 text-ink-soft transition-transform', isOpen && 'rotate-180')} />
                      </button>
                      <AnimatePresence initial={false}>
                        {isOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden"
                          >
                            <p className="px-5 pb-4 leading-relaxed text-ink-soft">{item.a}</p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}

        <SectionCard
          title="Still stuck?"
          icon={<HeartHandshake size={18} />}
          description="Send a note and we’ll keep it as a request. In this preview, requests are saved on this device — the support inbox isn’t connected yet."
        >
          <Button icon={<MessageSquarePlus size={18} />} onClick={() => setFormOpen(true)}>
            Contact support
          </Button>
        </SectionCard>

        {tickets.length > 0 && (
          <section aria-label="Your requests">
            <h2 className="mb-2 flex items-center gap-2 px-1 text-lg font-semibold text-ink">
              <Inbox size={20} /> Your requests
            </h2>
            <ul className="space-y-2.5">
              {tickets.map((t) => (
                <li key={t.id} className="card-soft p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-sm font-bold text-ink-soft">{t.id}</span>
                    <Badge tone={t.status === 'resolved' ? 'leaf' : t.status === 'in-review' ? 'sky' : 'honey'}>
                      {t.status === 'open' ? 'Saved locally' : t.status === 'in-review' ? 'In review' : 'Resolved'}
                    </Badge>
                  </div>
                  <p className="mt-1 font-display font-semibold text-ink">{t.subject}</p>
                  <p className="text-sm text-ink-soft">
                    {TICKET_CATEGORIES.find((c) => c.id === t.category)?.label} ·{' '}
                    {new Date(t.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    {t.requiresHuman ? ' · needs a person' : ''}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}
        <p className="px-2 text-center text-xs text-ink-faint">
          {FAQ.length} approved answers · Knowledge base v1 · Answers describe this preview build.
        </p>
      </div>

      <ContactSheet
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onCreated={(t) => {
          setCreated(t);
          setFormOpen(false);
        }}
      />

      <Portal><Sheet open={!!created} onClose={() => setCreated(null)} title="Request saved">
        {created && (
          <div className="pb-2 text-center">
            <div className="mx-auto mb-3 grid size-16 place-items-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#fff,#dff3b0)]">
              <UiArt name="mailbox" size={44} />
            </div>
            <p className="text-ink-soft">Your reference number</p>
            <p className="mt-1 font-mono text-2xl font-bold text-ink">{created.id}</p>
            <p className="mx-auto mt-3 max-w-sm text-sm text-ink-soft">
              Saved on this device. The support inbox isn’t connected in this preview, so no one has been notified yet.
              {created.requiresHuman ? ' This type of request needs a person — it’s flagged for follow-up when support goes live.' : ''}
            </p>
            <Button className="mt-5" block onClick={() => setCreated(null)}>
              Done
            </Button>
          </div>
        )}
      </Sheet></Portal>
    </Page>
  );
}

function ContactSheet({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (t: SupportTicket) => void;
}) {
  const create = useSupport((s) => s.create);
  const [category, setCategory] = useState<TicketCategory>('bug');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const canSend = subject.trim().length >= 3 && message.trim().length >= 10;

  const submit = () => {
    if (!canSend) return;
    const ticket = create({ category, subject, message });
    // Confirm the write actually landed before showing an ID.
    const saved = useSupport.getState().tickets.find((t) => t.id === ticket.id);
    if (!saved) {
      sound.play('ui_error_gentle');
      toast({ title: 'Couldn’t save that', body: 'Please try again.', icon: <TriangleAlert size={22} className="block" /> });
      return;
    }
    sound.play('success_soft_chime');
    setSubject('');
    setMessage('');
    onCreated(saved);
  };

  return (
    <Portal><Sheet
      open={open}
      onClose={onClose}
      title="Contact support"
      tall
      footer={
        <Button block size="lg" disabled={!canSend} onClick={submit} sfx={false}>
          Save request
        </Button>
      }
    >
      <div className="space-y-4">
        <div>
          <p className="mb-2 text-sm font-bold text-ink-soft">What’s it about?</p>
          <div className="flex flex-wrap gap-2">
            {TICKET_CATEGORIES.filter((c) => !c.retired).map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={category === c.id}
                onClick={() => setCategory(c.id)}
                className={clsx(
                  'min-h-10 rounded-full px-3.5 text-sm font-bold transition active:scale-95',
                  category === c.id ? 'bg-forest text-cream dark:bg-lime dark:text-forest' : 'bg-surface-2 text-ink ring-1 ring-line',
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
        <TextField label="Subject" value={subject} maxLength={120} onChange={(e) => setSubject(e.target.value)} placeholder="A few words" />
        <div>
          <label htmlFor="support-message" className="mb-1.5 block text-sm font-bold text-ink-soft">
            Tell us more
          </label>
          <textarea
            id="support-message"
            rows={5}
            maxLength={4000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="What happened, and what did you expect?"
            className="w-full resize-none rounded-2xl bg-surface px-4 py-3 text-ink ring-1 ring-line outline-none placeholder:text-ink-faint focus:ring-2 focus:ring-primary"
          />
        </div>
        <p className="rounded-2xl bg-surface-2 p-3 text-sm text-ink-soft">
          Please don’t include passwords, payment card details, verification codes, health details, or anything about a child.
          We’ll never ask for those.
        </p>
      </div>
    </Sheet></Portal>
  );
}
