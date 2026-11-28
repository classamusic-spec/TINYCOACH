import { useEffect, useState } from 'react';

/** Live visual viewport height in CSS px (tracks mobile browser chrome + rotation). */
export function useViewportHeight(): number {
  const read = () => (typeof window === 'undefined' ? 800 : (window.visualViewport?.height ?? window.innerHeight));
  const [h, setH] = useState(read);
  useEffect(() => {
    const fn = () => setH(read());
    window.addEventListener('resize', fn);
    window.visualViewport?.addEventListener('resize', fn);
    return () => {
      window.removeEventListener('resize', fn);
      window.visualViewport?.removeEventListener('resize', fn);
    };
  }, []);
  return h;
}
