/**
 * DOM-level XP/Dewdrop orbs that fly from where you tapped to the HUD,
 * along a curved path, then pulse the target. Reduced motion: instant. Low stimulation (Calm mode, `data-calm`): a
 * third of the orbs and sparkles, with a softer glow.
 */
import { sound } from '@/sound/soundEngine';

export interface FlyOptions {
  from: { x: number; y: number };
  targetId: string;
  count?: number;
  color?: string;
  glyph?: string;
  onArrive?: () => void;
}

export function flyOrbs({ from, targetId, count = 3, color = '#a6e07a', glyph, onArrive }: FlyOptions): void {
  const target = document.getElementById(targetId);
  const reduced = document.documentElement.dataset.motion === 'reduced';
  // calm: low stimulation — a third of the orbs (at least one), a softer glow
  const low = document.documentElement.dataset.calm === 'low';
  if (low) count = Math.max(1, Math.round(count / 3));
  if (!target || reduced) {
    onArrive?.();
    target?.dispatchEvent(new CustomEvent('tc:pulse'));
    return;
  }
  const r = target.getBoundingClientRect();
  const to = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  let arrived = 0;
  for (let i = 0; i < count; i += 1) {
    const el = document.createElement('div');
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = `position:fixed;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:999px;z-index:90;pointer-events:none;display:grid;place-items:center;font-size:13px;
      background:radial-gradient(circle at 35% 30%, #fff 0%, ${color} 45%, ${color}00 72%);box-shadow:0 0 ${low ? '8px 2px' : '18px 6px'} ${color}88;`;
    if (glyph) el.textContent = glyph;
    document.body.appendChild(el);
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const bend = (i - (count - 1) / 2) * 60 + (dx > 0 ? -80 : 80);
    const mid = { x: from.x + dx * 0.45 + bend, y: from.y + dy * 0.35 - 90 - i * 18 };
    const frames: Keyframe[] = [];
    for (let k = 0; k <= 12; k += 1) {
      const t = k / 12;
      const x = (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * mid.x + t * t * to.x;
      const y = (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * mid.y + t * t * to.y;
      const s = t < 0.2 ? 0.4 + t * 4 : 1.2 - t * 0.5;
      frames.push({ transform: `translate(${x}px, ${y}px) scale(${s})`, opacity: t > 0.92 ? (1 - t) * 10 : 1 });
    }
    const anim = el.animate(frames, { duration: 720 + i * 90, delay: i * 70, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'forwards' });
    anim.onfinish = () => {
      el.remove();
      arrived += 1;
      sound.play('xp_orb_collect', { pitch: 1 + arrived * 0.08, force: true });
      if (arrived === count) {
        target.dispatchEvent(new CustomEvent('tc:pulse'));
        onArrive?.();
      }
    };
  }
}

/** Little ring + sparkle burst at a screen point (check-off feedback). */
export function burstAt(x: number, y: number, color = '#7bc043'): void {
  if (document.documentElement.dataset.motion === 'reduced') return;
  const ring = document.createElement('div');
  ring.setAttribute('aria-hidden', 'true');
  ring.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:999px;border:3px solid ${color};z-index:89;pointer-events:none;`;
  document.body.appendChild(ring);
  ring.animate([{ transform: 'scale(1)', opacity: 0.9 }, { transform: 'scale(5.5)', opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () =>
    ring.remove();
  // calm: low stimulation — three sparkles instead of eight
  const sparkles = document.documentElement.dataset.calm === 'low' ? 3 : 8;
  for (let i = 0; i < sparkles; i += 1) {
    const s = document.createElement('div');
    s.setAttribute('aria-hidden', 'true');
    const a = (i / sparkles) * Math.PI * 2;
    const d = 34 + Math.random() * 18;
    s.textContent = i % 2 ? '✦' : '•';
    s.style.cssText = `position:fixed;left:${x}px;top:${y}px;margin:-8px 0 0 -5px;font-size:${i % 2 ? 14 : 18}px;line-height:1;color:${i % 3 === 0 ? '#ffd23f' : color};z-index:89;pointer-events:none;`;
    document.body.appendChild(s);
    s.animate(
      [
        { transform: 'translate(0,0) scale(0.6)', opacity: 1 },
        { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d}px) scale(1)`, opacity: 0 },
      ],
      { duration: 620, easing: 'cubic-bezier(.15,.8,.3,1)' },
    ).onfinish = () => s.remove();
  }
}
