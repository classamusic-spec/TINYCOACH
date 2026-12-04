/**
 * The month's postcard (batch b7, marks track): the island as the time-lapse left it, in the app's postage-stamp
 * frame (design-system/stickers/stampFrame.tsx: cream paper with round perforation bites, a panel with a thin white
 * line and a soft sheen), with the month's name and the companion's line. 1080 × 1350 px, a JPEG well under 1.5 MB.
 * Made on this device; it leaves only if the person shares it (native/shareImage.ts).
 *
 * The 3D canvas is read right after a frame is drawn (WebGL clears it once the frame is shown): React Three Fiber
 * asks for its next frame at the start of each one, so a frame asked for now runs just after the scene is drawn.
 */

export const POSTCARD = { w: 1080, h: 1350, maxBytes: 1_500_000 } as const;

const KRAFT = '#ecd7af';
const PAPER = '#fffdf6';
const LINE = '#e8d8b8';
const INK = '#244b3a';
const INK_SOFT = '#557a62';
/** The island's panel on the card (x, y, w, h) and its corner. */
export const PANEL = { x: 84, y: 84, w: 912, h: 860, r: 22 } as const;

/** True if a copy of the 3D canvas holds no picture (WebGL had already cleared it: every sampled pixel is empty). */
export function looksBlank(ctx: CanvasRenderingContext2D, w: number, h: number): boolean {
  for (const [fx, fy] of [[0.5, 0.5], [0.25, 0.3], [0.75, 0.3], [0.3, 0.75], [0.7, 0.75], [0.5, 0.1]] as const) {
    const d = ctx.getImageData(Math.floor(w * fx), Math.floor(h * fy), 1, 1).data;
    if (d[0]! + d[1]! + d[2]! > 0) return false;
  }
  return true;
}

/**
 * The 3D canvas, copied right after a frame is drawn (null if there is none or it can't be read). A copy that comes
 * out empty (the frame was resized, or none was drawn just then) is tried again on the next frames, a few times.
 */
export function captureWorld(tries = 8): Promise<HTMLCanvasElement | null> {
  return new Promise((resolve) => {
    const attempt = (left: number) => {
      requestAnimationFrame(() => {
        const src = document.querySelector<HTMLCanvasElement>('[data-testid="world-canvas"] canvas');
        if (!src || !src.width || !src.height) return resolve(null);
        try {
          const c = document.createElement('canvas');
          c.width = src.width;
          c.height = src.height;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          if (!ctx) return resolve(null);
          ctx.drawImage(src, 0, 0);
          if (!looksBlank(ctx, c.width, c.height)) return resolve(c);
        } catch {
          return resolve(null);
        }
        if (left > 1) attempt(left - 1);
        else resolve(null);
      });
    };
    attempt(tries);
  });
}

/** The crop of a w × h picture with this aspect, centred on (cx, cy) (shares of the picture) and kept inside it. */
export function coverCrop(w: number, h: number, aspect: number, cx = 0.5, cy = 0.5): { x: number; y: number; w: number; h: number } {
  let cw = w;
  let ch = w / aspect;
  if (ch > h) {
    ch = h;
    cw = h * aspect;
  }
  const x = Math.max(0, Math.min(w - cw, cx * w - cw / 2));
  const y = Math.max(0, Math.min(h - ch, cy * h - ch / 2));
  return { x, y, w: cw, h: ch };
}

/** Words wrapped to lines no wider than `max` (at most `lines`; the last gets an ellipsis if it must). */
export function wrapLines(words: string, max: number, measure: (s: string) => number, lines = 3): string[] {
  const out: string[] = [];
  let cur = '';
  for (const word of words.split(/\s+/).filter(Boolean)) {
    const next = cur ? `${cur} ${word}` : word;
    if (measure(next) <= max || !cur) cur = next;
    else {
      out.push(cur);
      cur = word;
    }
  }
  if (cur) out.push(cur);
  if (out.length <= lines) return out;
  const kept = out.slice(0, lines);
  let last = kept[lines - 1]!;
  while (last.length > 1 && measure(`${last}…`) > max) last = last.slice(0, -1).trimEnd();
  kept[lines - 1] = `${last}…`;
  return kept;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** The app's two faces, loaded before drawing (a font that can't load falls back to the system's rounded face). */
async function fontsReady(): Promise<void> {
  const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
  if (!fonts?.load) return;
  const wait = Promise.all([fonts.load('600 96px "Fredoka Variable"'), fonts.load('700 38px "Nunito Variable"'), fonts.load('800 34px "Nunito Variable"')]);
  await Promise.race([wait.catch(() => undefined), new Promise((r) => setTimeout(r, 1500))]);
}

const DISPLAY = '"Fredoka Variable", ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
const BODY = '"Nunito Variable", ui-rounded, system-ui, -apple-system, sans-serif';

export interface PostcardInput {
  /** The island (a copy of the 3D canvas), or null: the panel is left as a soft sky. */
  island: HTMLCanvasElement | null;
  /** "2026-11" */
  month: string;
  /** "November" */
  monthName: string;
  /** The companion's line, without quotes. */
  line: string;
  petName: string;
  /** Where the island's middle sits in the capture (shares; the time-lapse frames it there). */
  centre?: { x: number; y: number };
}

/** Draw the postcard (1080 × 1350). Pure canvas work: the caller turns it into a file. */
export function drawPostcard(canvas: HTMLCanvasElement, i: PostcardInput): void {
  const { w: W, h: H } = POSTCARD;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  // the kraft behind the stamp, a little darker at the corners
  ctx.fillStyle = KRAFT;
  ctx.fillRect(0, 0, W, H);
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.78);
  vg.addColorStop(0, 'rgba(255,255,255,0.18)');
  vg.addColorStop(1, 'rgba(120,80,30,0.14)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  // the paper, with round perforation bites along every edge and a soft shadow
  const m = 36;
  const pitch = 38;
  const bite = 11;
  ctx.save();
  ctx.shadowColor = 'rgba(70, 45, 10, 0.28)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  ctx.fillStyle = PAPER;
  ctx.fillRect(m, m, W - 2 * m, H - 2 * m);
  ctx.restore();
  ctx.fillStyle = KRAFT;
  const holes = (len: number) => {
    const n = Math.max(3, Math.round(len / pitch));
    return Array.from({ length: n }, (_, k) => (len / n) * (k + 0.5));
  };
  for (const x of holes(W - 2 * m)) {
    for (const y of [m, H - m]) {
      ctx.beginPath();
      ctx.arc(m + x, y, bite, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const y of holes(H - 2 * m)) {
    for (const x of [m, W - m]) {
      ctx.beginPath();
      ctx.arc(x, m + y, bite, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // the island's panel: a soft sky if there is no picture, the picture cropped to fill it
  const P = PANEL;
  ctx.save();
  roundRect(ctx, P.x, P.y, P.w, P.h, P.r);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, P.y, 0, P.y + P.h);
  sky.addColorStop(0, '#bfe3f7');
  sky.addColorStop(1, '#fff1dc');
  ctx.fillStyle = sky;
  ctx.fillRect(P.x, P.y, P.w, P.h);
  if (i.island) {
    const c = coverCrop(i.island.width, i.island.height, P.w / P.h, i.centre?.x ?? 0.5, i.centre?.y ?? 0.5);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(i.island, c.x, c.y, c.w, c.h, P.x, P.y, P.w, P.h);
  }
  const sheen = ctx.createLinearGradient(P.x, P.y, P.x + P.w * 0.7, P.y + P.h * 0.7);
  sheen.addColorStop(0, 'rgba(255,255,255,0.3)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(P.x, P.y, P.w, P.h);
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(255,255,255,0.78)';
  roundRect(ctx, P.x + 12, P.y + 12, P.w - 24, P.h - 24, P.r - 8);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = LINE;
  roundRect(ctx, P.x, P.y, P.w, P.h, P.r);
  ctx.stroke();
  // a postmark over the panel's top right corner: the month and the year in a double ring, with its wavy lines
  const year = i.month.slice(0, 4);
  ctx.save();
  ctx.translate(P.x + P.w - 112, P.y + 104);
  ctx.rotate(-0.2);
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 70, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 30px ${BODY}`;
  ctx.fillText(i.monthName.slice(0, 3).toUpperCase(), 0, -14);
  ctx.font = `800 26px ${BODY}`;
  ctx.fillText(year, 0, 20);
  ctx.lineWidth = 3;
  for (let k = 0; k < 3; k += 1) {
    ctx.beginPath();
    const y = -24 + k * 24;
    for (let x = -210; x <= -86; x += 4) {
      const yy = y + Math.sin(x / 9) * 5;
      if (x === -210) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
  // the words: the month, where, the companion's line and its name
  const left = P.x + 36;
  const right = P.x + P.w - 36;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK;
  ctx.font = `600 92px ${DISPLAY}`;
  ctx.fillText(i.monthName, left, P.y + P.h + 104);
  const nameW = ctx.measureText(i.monthName).width;
  ctx.fillStyle = INK_SOFT;
  ctx.font = `800 34px ${BODY}`;
  ctx.fillText(`on the island · ${year}`, left + Math.min(nameW + 22, right - left - 360), P.y + P.h + 104);
  ctx.fillStyle = INK;
  ctx.font = `700 38px ${BODY}`;
  const lines = wrapLines(`“${i.line}”`, right - left, (s) => ctx.measureText(s).width, 3);
  lines.forEach((l, k) => ctx.fillText(l, left, P.y + P.h + 172 + k * 50));
  ctx.fillStyle = INK_SOFT;
  ctx.font = `800 34px ${BODY}`;
  ctx.textAlign = 'right';
  ctx.fillText(`— ${i.petName}`, right, H - m - 36);
}

/** The postcard as a JPEG under POSTCARD.maxBytes (null if this browser can't make one). */
export async function makePostcard(i: PostcardInput): Promise<Blob | null> {
  await fontsReady();
  const canvas = document.createElement('canvas');
  drawPostcard(canvas, i);
  for (const q of [0.9, 0.8, 0.68]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob((b) => r(b), 'image/jpeg', q));
    if (!blob) return null;
    if (blob.size <= POSTCARD.maxBytes) return blob;
  }
  return null;
}

/** "tiny-coach-november-2026.jpg" */
export function postcardFileName(month: string, monthName: string): string {
  return `tiny-coach-${monthName.toLowerCase()}-${month.slice(0, 4)}.jpg`;
}
