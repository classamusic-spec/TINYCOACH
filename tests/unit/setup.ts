import '@testing-library/jest-dom/vitest';

// moment batch: the celebration sequencer (src/features/home/moments/sequence.ts) keeps what showed last in memory; each
// test starts with nothing showing or waiting (it registers this reset when a test file loads it)
beforeEach(() => (globalThis as { __TC_RESET_SEQUENCE__?: () => void }).__TC_RESET_SEQUENCE__?.());
