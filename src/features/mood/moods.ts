import type { MoodId } from '@/stores/moodStore';

export interface MoodMeta {
  id: MoodId;
  label: string;
  /** Face palette: top, bottom, outline. */
  top: string;
  bottom: string;
  outline: string;
  response: string;
  suggestion: { title: string; body: string; action: 'focus-breathe' | 'focus-2' | 'habits' | 'dump' | 'water' | 'none' };
}

export const MOODS: Record<MoodId, MoodMeta> = {
  great: {
    id: 'great',
    label: 'Great',
    top: '#ffe27a',
    bottom: '#f5b829',
    outline: '#a8740a',
    response: 'Love that for you! Want to bottle a little of this energy?',
    suggestion: { title: 'Do one kind thing for future-you', body: 'A tiny step now feels great later.', action: 'habits' },
  },
  happy: {
    id: 'happy',
    label: 'Happy',
    top: '#d6f2a6',
    bottom: '#8fcb5a',
    outline: '#3f7a2e',
    response: 'Thanks for checking in. Happy looks good on you.',
    suggestion: { title: 'Share a little sunshine', body: 'Send someone a short, kind message.', action: 'none' },
  },
  calm: {
    id: 'calm',
    label: 'Calm',
    top: '#cdf0e3',
    bottom: '#86cdb9',
    outline: '#2f7a66',
    response: 'Calm is a lovely place to be. Thanks for noticing it.',
    suggestion: { title: 'Notice three things', body: 'Name three things you can see right now.', action: 'none' },
  },
  neutral: {
    id: 'neutral',
    label: 'Neutral',
    top: '#f6ecd6',
    bottom: '#dfcda4',
    outline: '#8a7650',
    response: 'Thanks for checking in. Neutral is a perfectly fine way to be.',
    suggestion: { title: 'Would one small action help?', body: 'A glass of water is a great tiny start.', action: 'water' },
  },
  tired: {
    id: 'tired',
    label: 'Tired',
    top: '#e6e1fa',
    bottom: '#b9aee6',
    outline: '#5f53a0',
    response: 'Thanks for telling me. Tired is real — please go gently today.',
    suggestion: { title: 'A 2-minute rest', body: 'Close your eyes, or sip something warm.', action: 'focus-breathe' },
  },
  overwhelmed: {
    id: 'overwhelmed',
    label: 'Overwhelmed',
    top: '#fbd8ca',
    bottom: '#efa48c',
    outline: '#a6503a',
    response: 'That sounds like a lot. You don’t have to carry it all at once.',
    suggestion: { title: 'Shrink it to one tiny step', body: 'Write it all on the brain dump pad, then pick one small thing.', action: 'dump' },
  },
  sad: {
    id: 'sad',
    label: 'Sad',
    top: '#d6eafa',
    bottom: '#93c2ea',
    outline: '#3d6e9e',
    response: 'Thanks for checking in. It’s okay to feel sad.',
    suggestion: { title: 'Would one small action help?', body: 'Maybe a warm drink, a window, or a short walk.', action: 'focus-2' },
  },
  anxious: {
    id: 'anxious',
    label: 'Anxious',
    top: '#f8d9ea',
    bottom: '#e5a3c6',
    outline: '#9b4474',
    response: 'Thanks for telling me. Let’s slow things down together.',
    suggestion: { title: 'Three slow breaths', body: 'In for 4, out for 6. Just three.', action: 'focus-breathe' },
  },
};

export const INTENSITY_LABELS = ['A little', 'Some', 'Medium', 'Quite a bit', 'A lot'];
