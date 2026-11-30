/**
 * The Terms and Privacy Policy, read in a sheet on top of onboarding, so the welcome card (and its tick) is
 * still there when you close it. Links to other legal pages switch the sheet instead of leaving onboarding.
 */
import { useEffect, useRef, useState } from 'react';
import { Button, Sheet } from '@/design-system';
import { LEGAL_DOCS, legalDocBody } from '@/features/legal/documents';
import { Markdown } from '@/features/legal/Markdown';

export function LegalSheet({ doc, onDoc, onClose }: { doc: string | null; onDoc: (slug: string) => void; onClose: () => void }) {
  // Keep showing the last document while the sheet slides away.
  const [shown, setShown] = useState(doc);
  if (doc && doc !== shown) setShown(doc);
  const meta = LEGAL_DOCS.find((d) => d.slug === shown);
  // The sheet already shows the title; drop the document's own "# Title" line.
  const body = meta ? (legalDocBody(meta.slug)?.replace(/^# .*\n+/, '') ?? null) : null;
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    content.current?.parentElement?.scrollTo({ top: 0 });
  }, [shown]);

  return (
    <Sheet
      open={!!doc && !!meta}
      onClose={onClose}
      title={meta?.title ?? 'Legal'}
      tall
      footer={
        <Button block size="md" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div
        ref={content}
        onClickCapture={(e) => {
          const a = (e.target as HTMLElement).closest('a');
          if (!a) return;
          const url = new URL(a.href, window.location.href);
          const m = /^\/legal\/([\w-]+)$/.exec(url.pathname);
          if (url.origin !== window.location.origin || !m || !LEGAL_DOCS.some((d) => d.slug === m[1])) return;
          e.preventDefault();
          e.stopPropagation();
          onDoc(m[1]!);
        }}
      >
        {body && <Markdown source={body} />}
      </div>
    </Sheet>
  );
}
