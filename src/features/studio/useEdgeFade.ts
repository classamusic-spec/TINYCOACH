/**
 * b4 r3 (arc): a scrolling row or area shows that it scrolls. Its edge fades out where more is hidden beyond it (the
 * start, the end or both), and the fade goes once the end is reached. Measured on scroll, on resize and whenever
 * `key` changes (new content); it only re-renders when an edge's state changes.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';

const FADE_PX = 28;

/** The mask for a scroller with hidden content before (`start`) and/or after (`end`) its edges. */
export function edgeMask(axis: 'x' | 'y', start: boolean, end: boolean): CSSProperties | undefined {
  if (!start && !end) return undefined;
  const dir = axis === 'x' ? 'to right' : 'to bottom';
  const a = start ? `transparent 0, #000 ${FADE_PX}px` : '#000 0';
  const b = end ? `#000 calc(100% - ${FADE_PX}px), transparent 100%` : '#000 100%';
  const image = `linear-gradient(${dir}, ${a}, ${b})`;
  return { maskImage: image, WebkitMaskImage: image };
}

export function useEdgeFade<T extends HTMLElement>(
  axis: 'x' | 'y',
  key?: unknown,
): { ref: (el: T | null) => void; el: T | null; style: CSSProperties | undefined; fade: { start: boolean; end: boolean } } {
  const [el, setEl] = useState<T | null>(null);
  const [fade, setFade] = useState({ start: false, end: false });
  const last = useRef(fade);
  const ref = useCallback((node: T | null) => setEl(node), []);
  useEffect(() => {
    if (!el) return;
    const measure = () => {
      const pos = axis === 'x' ? el.scrollLeft : el.scrollTop;
      const size = axis === 'x' ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight;
      const next = { start: pos > 1, end: pos < size - 1 };
      if (next.start !== last.current.start || next.end !== last.current.end) {
        last.current = next;
        setFade(next);
      }
    };
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    ro?.observe(el);
    if (el.firstElementChild) ro?.observe(el.firstElementChild);
    window.addEventListener('resize', measure);
    // (web fonts and late layout: once more after the first paint settles)
    const t = window.setTimeout(measure, 250);
    return () => {
      el.removeEventListener('scroll', measure);
      ro?.disconnect();
      window.removeEventListener('resize', measure);
      window.clearTimeout(t);
    };
  }, [el, axis, key]);
  return { ref, el, style: edgeMask(axis, fade.start, fade.end), fade };
}
