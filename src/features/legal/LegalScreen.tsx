import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Scale } from 'lucide-react';
import { LinkRow, TopBar, useGoBack } from '@/features/settings/chrome';
import { sound } from '@/sound/soundEngine';
import { LEGAL_DOCS, legalDocBody } from './documents';
import { Markdown } from './Markdown';

export default function LegalScreen() {
  const { doc = 'index' } = useParams<{ doc: string }>();
  const navigate = useNavigate();
  const goBack = useGoBack('/settings');
  const meta = LEGAL_DOCS.find((d) => d.slug === doc);
  const body = meta ? legalDocBody(meta.slug) : null;

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [doc]);

  return (
    <main className="relative z-10 min-h-dvh bg-bg safe-px pt-[calc(var(--safe-top)+10px)] pb-[calc(var(--safe-bottom)+32px)]">
      <div className="mx-auto w-full max-w-2xl">
        {meta && body ? (
          <>
            <TopBar
              onBack={() => {
                // Go back to wherever you came from (Settings, onboarding, the index). Pushing the index here
                // made index ⇄ document loop forever with no way out (audit H1).
                sound.play('ui_back_soft');
                const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
                if (idx > 0) navigate(-1);
                else navigate('/legal/index', { replace: true });
              }}
              title={<span className="truncate">{meta.title}</span>}
            />
            <article className="card-soft mt-3 px-5 py-6 sm:px-8" aria-label={meta.title}>
              <Markdown source={body} />
            </article>
          </>
        ) : (
          <>
            <TopBar onBack={goBack} title={<h1 className="truncate">Privacy & legal</h1>} />
            <section className="card-soft mt-3 p-5">
              <div className="mb-3 flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-surface-2 text-forest dark:text-lime">
                  <Scale size={20} />
                </span>
                <p className="text-[0.95rem] text-ink-soft">
                  Plain-language drafts that describe exactly how this preview works: your data stays on this device, with no
                  accounts, analytics, AI, or purchases. <strong className="text-ink">All documents are drafts that require qualified legal review.</strong>
                </p>
              </div>
              <div className="divide-y divide-line">
                {LEGAL_DOCS.map((d) => (
                  <LinkRow key={d.slug} to={`/legal/${d.slug}`} icon={<d.icon size={20} />} label={d.title} description={d.summary} />
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
