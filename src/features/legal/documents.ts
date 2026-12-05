/**
 * Legal drafts. Source of truth is `docs/legal/*.md` (imported raw), so the
 * repo docs and the in-app pages can never drift apart.
 */
import {
  Accessibility,
  Baby,
  Bot,
  Cookie,
  Database,
  Heart,
  IdCard,
  Lock,
  MessageCircle,
  ScrollText,
  Shield,
  Sparkles,
  Undo2,
  type LucideIcon,
} from 'lucide-react';

const RAW = import.meta.glob<string>('../../../docs/legal/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export interface LegalDocMeta {
  slug: string;
  title: string;
  /** The index row's icon (lucide, like the rest of the settings chrome). */
  icon: LucideIcon;
  summary: string;
}

export const LEGAL_DOCS: LegalDocMeta[] = [
  { slug: 'privacy', title: 'Privacy Policy', icon: Lock, summary: 'Local-first: your data stays on this device.' },
  { slug: 'terms', title: 'Terms of Service', icon: ScrollText, summary: 'The basics of using Mallow Days.' },
  { slug: 'eula', title: 'End User License Agreement', icon: IdCard, summary: 'Your license to use the app.' },
  // Little Sprouts was retired (D-098): its Parent Guide moved to docs/archive/; this notice stays for its saved data.
  { slug: 'childrens-privacy', title: 'Children’s Privacy Notice', icon: Baby, summary: 'Little Sprouts (retired) collected nothing personal.' },
  { slug: 'ai-disclosure', title: 'AI Usage Disclosure', icon: Bot, summary: 'No AI in this build — and our rules for later.' },
  { slug: 'wellness-disclaimer', title: 'Wellness Disclaimer', icon: Heart, summary: 'Not medical care. Where to get help.' },
  { slug: 'data-retention', title: 'Data Retention & Inventory', icon: Database, summary: 'What’s stored, why, and how to delete it.' },
  { slug: 'cookies', title: 'Cookie & Local Storage Policy', icon: Cookie, summary: 'No trackers. Local storage only.' },
  // b11: one optional Supporter pack, paid once (the slug stays, so old links still open it)
  { slug: 'subscription', title: 'Supporter Pack Policy', icon: Sparkles, summary: 'One optional pack, paid once. No purchases in this build.' },
  { slug: 'refund', title: 'Refund Policy', icon: Undo2, summary: 'How refunds will work later.' },
  { slug: 'accessibility', title: 'Accessibility Statement', icon: Accessibility, summary: 'Built-in options and known limits.' },
  { slug: 'security', title: 'Security Reporting', icon: Shield, summary: 'How to report a vulnerability.' },
  { slug: 'support-policy', title: 'Support Policy', icon: MessageCircle, summary: 'How help works in this preview.' },
];

export function legalDocBody(slug: string): string | null {
  const key = Object.keys(RAW).find((k) => k.endsWith(`/${slug}.md`));
  return key ? (RAW[key] ?? null) : null;
}
