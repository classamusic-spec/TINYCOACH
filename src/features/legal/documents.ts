/**
 * Legal drafts. Source of truth is `docs/legal/*.md` (imported raw), so the
 * repo docs and the in-app pages can never drift apart.
 */
const RAW = import.meta.glob<string>('../../../docs/legal/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
});

export interface LegalDocMeta {
  slug: string;
  title: string;
  emoji: string;
  summary: string;
}

export const LEGAL_DOCS: LegalDocMeta[] = [
  { slug: 'privacy', title: 'Privacy Policy', emoji: '🔒', summary: 'Local-first: your data stays on this device.' },
  { slug: 'terms', title: 'Terms of Service', emoji: '📜', summary: 'The basics of using Tiny Coach.' },
  { slug: 'eula', title: 'End User License Agreement', emoji: '🪪', summary: 'Your license to use the app.' },
  { slug: 'childrens-privacy', title: 'Children’s Privacy Notice', emoji: '🧸', summary: 'Little Sprouts collects nothing personal.' },
  { slug: 'parent-guide', title: 'Parent Guide', emoji: '🌱', summary: 'Setting up supervised play.' },
  { slug: 'ai-disclosure', title: 'AI Usage Disclosure', emoji: '🤖', summary: 'No AI in this build — and our rules for later.' },
  { slug: 'wellness-disclaimer', title: 'Wellness Disclaimer', emoji: '💛', summary: 'Not medical care. Where to get help.' },
  { slug: 'data-retention', title: 'Data Retention & Inventory', emoji: '🗂️', summary: 'What’s stored, why, and how to delete it.' },
  { slug: 'cookies', title: 'Cookie & Local Storage Policy', emoji: '🍪', summary: 'No trackers. Local storage only.' },
  { slug: 'subscription', title: 'Subscription Policy', emoji: '✨', summary: 'No purchases in this build.' },
  { slug: 'refund', title: 'Refund Policy', emoji: '↩️', summary: 'How refunds will work later.' },
  { slug: 'accessibility', title: 'Accessibility Statement', emoji: '♿', summary: 'Built-in options and known limits.' },
  { slug: 'security', title: 'Security Reporting', emoji: '🛡️', summary: 'How to report a vulnerability.' },
  { slug: 'support-policy', title: 'Support Policy', emoji: '💬', summary: 'How help works in this preview.' },
];

export function legalDocBody(slug: string): string | null {
  const key = Object.keys(RAW).find((k) => k.endsWith(`/${slug}.md`));
  return key ? (RAW[key] ?? null) : null;
}
