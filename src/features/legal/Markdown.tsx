/**
 * Tiny, safe markdown renderer for our own legal drafts — produces React
 * elements (no innerHTML). Supports headings, paragraphs, lists, block
 * quotes, tables, **bold**, [links](url) and [PLACEHOLDER] highlighting.
 */
import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router';

const INLINE = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)|\[[A-Z][^\]]*\])/g;

function inline(text: string, keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(INLINE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push(text.slice(last, idx));
    const tok = m[0];
    const key = `${keyBase}-${i++}`;
    if (tok.startsWith('**')) {
      out.push(
        <strong key={key} className="font-bold text-ink">
          {tok.slice(2, -2)}
        </strong>,
      );
    } else if (tok.includes('](')) {
      const label = tok.slice(1, tok.indexOf(']('));
      const href = tok.slice(tok.indexOf('](') + 2, -1);
      out.push(
        href.startsWith('/') ? (
          <Link key={key} to={href} className="font-semibold text-primary-strong underline underline-offset-2">
            {label}
          </Link>
        ) : (
          <a key={key} href={href} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary-strong underline underline-offset-2">
            {label}
          </a>
        ),
      );
    } else {
      out.push(
        <mark key={key} className="rounded-md bg-[#fff1c7] px-1 font-mono text-[0.85em] text-[#7a5408] dark:bg-[#4a3a12] dark:text-sun">
          {tok}
        </mark>,
      );
    }
    last = idx + tok.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ source }: { source: string }) {
  const lines = source.replace(/\r/g, '').split('\n');
  const blocks: ReactNode[] = [];
  let i = 0;
  let k = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    const key = `b${k++}`;
    if (!line.trim()) {
      i += 1;
      continue;
    }
    if (line.startsWith('### ')) {
      blocks.push(<h3 key={key} className="mt-5 mb-1.5 text-lg font-semibold text-ink">{inline(line.slice(4), key)}</h3>);
      i += 1;
    } else if (line.startsWith('## ')) {
      blocks.push(<h2 key={key} className="mt-7 mb-2 text-xl font-semibold text-ink">{inline(line.slice(3), key)}</h2>);
      i += 1;
    } else if (line.startsWith('# ')) {
      blocks.push(<h1 key={key} className="mb-3 text-[1.9rem] leading-tight font-semibold text-ink">{inline(line.slice(2), key)}</h1>);
      i += 1;
    } else if (line.startsWith('> ')) {
      const buf: string[] = [];
      while (i < lines.length && lines[i]!.startsWith('> ')) buf.push(lines[i++]!.slice(2));
      blocks.push(
        <blockquote key={key} className="my-4 rounded-2xl bg-[#fff6dc] p-4 text-[0.95rem] text-[#5e4a12] dark:bg-[#3d3218] dark:text-[#f3e2b0]">
          {inline(buf.join(' '), key)}
        </blockquote>,
      );
    } else if (/^\|.*\|$/.test(line.trim())) {
      const rows: string[][] = [];
      while (i < lines.length && /^\|.*\|$/.test(lines[i]!.trim())) {
        const cells = lines[i]!.trim().slice(1, -1).split('|').map((c) => c.trim());
        if (!cells.every((c) => /^-+$/.test(c))) rows.push(cells);
        i += 1;
      }
      const [head, ...body] = rows;
      blocks.push(
        <div key={key} className="my-4 overflow-x-auto rounded-2xl ring-1 ring-line">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-surface-2">
              <tr>
                {head?.map((c, ci) => (
                  <th key={ci} className="px-3 py-2.5 font-bold text-ink">
                    {inline(c, `${key}h${ci}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {body.map((r, ri) => (
                <tr key={ri} className="border-t border-line">
                  {r.map((c, ci) => (
                    <td key={ci} className="px-3 py-2.5 align-top text-ink-soft">
                      {inline(c, `${key}r${ri}c${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
    } else if (/^(- |\d+\. )/.test(line)) {
      const ordered = /^\d+\. /.test(line);
      const items: string[] = [];
      while (i < lines.length && /^(- |\d+\. )/.test(lines[i]!)) {
        items.push(lines[i]!.replace(/^(- \[ \] |- |\d+\. )/, ''));
        i += 1;
      }
      const ListTag = ordered ? 'ol' : 'ul';
      blocks.push(
        <ListTag key={key} className={`my-3 space-y-1.5 pl-6 text-ink-soft ${ordered ? 'list-decimal' : 'list-disc'} marker:text-leaf`}>
          {items.map((it, ii) => (
            <li key={ii} className="pl-1 leading-relaxed">
              {inline(it, `${key}-${ii}`)}
            </li>
          ))}
        </ListTag>,
      );
    } else {
      const buf: string[] = [];
      while (i < lines.length && lines[i]!.trim() && !/^(#|> |- |\d+\. |\|)/.test(lines[i]!)) buf.push(lines[i++]!);
      blocks.push(
        <p key={key} className="my-3 leading-relaxed text-ink-soft">
          {inline(buf.join(' '), key)}
        </p>,
      );
    }
  }
  return <Fragment>{blocks}</Fragment>;
}
