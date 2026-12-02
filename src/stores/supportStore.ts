/**
 * Support tickets — LOCAL PREVIEW. Tickets are saved on this device only
 * until the support backend (POST /api/support/tickets) is connected.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { uid } from '@/utils/id';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { bool, id, isRecord, list, oneOf, rec, simpleSpec, str, time } from '@/stores/shape';

export type TicketCategory =
  | 'account'
  | 'habits'
  | 'companion'
  | 'sound'
  | 'little-sprouts'
  | 'billing'
  | 'privacy'
  | 'bug'
  | 'safety'
  | 'other';

export interface TicketCategoryMeta {
  id: TicketCategory;
  label: string;
  requiresHuman: boolean;
  priority: 'normal' | 'high';
  /** A topic of something retired: saved requests keep it, new ones can't pick it. */
  retired?: boolean;
}

export const TICKET_CATEGORIES: TicketCategoryMeta[] = [
  { id: 'account', label: 'Account & sign-in', requiresHuman: true, priority: 'high' },
  { id: 'habits', label: 'Habits & routines', requiresHuman: false, priority: 'normal' },
  { id: 'companion', label: 'Companion & evolution', requiresHuman: false, priority: 'normal' },
  { id: 'sound', label: 'Sound & accessibility', requiresHuman: false, priority: 'normal' },
  // Little Sprouts was retired (D-098).
  { id: 'little-sprouts', label: 'Little Sprouts & parent controls', requiresHuman: false, priority: 'normal', retired: true },
  { id: 'billing', label: 'Subscriptions & refunds', requiresHuman: true, priority: 'high' },
  { id: 'privacy', label: 'Privacy, export & deletion', requiresHuman: true, priority: 'high' },
  { id: 'bug', label: 'Something isn’t working', requiresHuman: false, priority: 'normal' },
  { id: 'safety', label: 'Safety concern', requiresHuman: true, priority: 'high' },
  { id: 'other', label: 'Something else', requiresHuman: false, priority: 'normal' },
];

export type TicketStatus = 'open' | 'in-review' | 'resolved';

export interface SupportTicket {
  id: string;
  category: TicketCategory;
  subject: string;
  message: string;
  status: TicketStatus;
  priority: 'normal' | 'high';
  requiresHuman: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TicketInput {
  category: TicketCategory;
  subject: string;
  message: string;
}

export interface SupportState {
  tickets: SupportTicket[];
  create: (input: TicketInput) => SupportTicket;
  setStatus: (id: string, status: TicketStatus) => void;
  clear: () => void;
}

/** Human-friendly, collision-resistant ticket reference (e.g. TC-7K3QX9). */
export function makeTicketId(): string {
  const raw = uid().replace(/[^a-z0-9]/gi, '').toUpperCase();
  const alphabet = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    const code = raw.charCodeAt(i % raw.length) + raw.charCodeAt((i * 7 + 3) % raw.length) + i * 13;
    out += alphabet[code % alphabet.length];
  }
  return `TC-${out}`;
}

const CATEGORY_IDS: readonly TicketCategory[] = TICKET_CATEGORIES.map((c) => c.id);

/** Any saved support tickets → well-formed ones. */
export function normalizeSupport(raw: unknown): Pick<SupportState, 'tickets'> {
  return {
    tickets: list(rec(raw).tickets, (t) => {
      if (!isRecord(t)) return null;
      const tid = id(t.id, 40);
      if (!tid) return null;
      const category = oneOf(t.category, CATEGORY_IDS, 'other');
      const meta = TICKET_CATEGORIES.find((c) => c.id === category)!;
      return {
        id: tid,
        category,
        subject: str(t.subject, '', 120),
        message: str(t.message, '', 4000),
        status: oneOf(t.status, ['open', 'in-review', 'resolved'] as const, 'open'),
        priority: oneOf(t.priority, ['normal', 'high'] as const, meta.priority),
        requiresHuman: bool(t.requiresHuman, meta.requiresHuman),
        createdAt: time(t.createdAt, ''),
        updatedAt: time(t.updatedAt, ''),
      } satisfies SupportTicket;
    }),
  };
}

export const SUPPORT_PERSIST = simpleSpec('tc.support.v1', 1, normalizeSupport);

export const useSupport = create<SupportState>()(
  persist(
    (set, get) => ({
      tickets: [],
      create: (input) => {
        const meta = TICKET_CATEGORIES.find((c) => c.id === input.category) ?? TICKET_CATEGORIES[TICKET_CATEGORIES.length - 1]!;
        let id = makeTicketId();
        while (get().tickets.some((t) => t.id === id)) id = makeTicketId();
        const now = new Date().toISOString();
        const ticket: SupportTicket = {
          id,
          category: meta.id,
          subject: input.subject.trim().slice(0, 120),
          message: input.message.trim().slice(0, 4000),
          status: 'open',
          priority: meta.priority,
          requiresHuman: meta.requiresHuman,
          createdAt: now,
          updatedAt: now,
        };
        set((s) => ({ tickets: [ticket, ...s.tickets] }));
        return ticket;
      },
      setStatus: (id, status) =>
        set((s) => ({
          tickets: s.tickets.map((t) => (t.id === id ? { ...t, status, updatedAt: new Date().toISOString() } : t)),
        })),
      clear: () => set({ tickets: [] }),
    }),
    {
      name: SUPPORT_PERSIST.name,
      version: SUPPORT_PERSIST.version,
      storage: safeJSONStorage(),
      migrate: (persisted, version) => SUPPORT_PERSIST.migrate(persisted, version) as SupportState,
      merge: (persisted, current) => ({ ...current, ...normalizeSupport(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useSupport);
