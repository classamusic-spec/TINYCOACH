import { describe, expect, it } from 'vitest';
import { SOUND_EVENT_KEYS, V5_SOUND_KEYS, V6_SOUND_KEYS } from '@/sound/soundEvents';
import { SOUND_MANIFEST, elevenLabsBatchManifest } from '@/sound/soundManifest';
import { RECIPES } from '@/sound/audioFallbacks';

describe('sound manifest', () => {
  it('preserves every V5 and V6 key', () => {
    for (const k of [...V5_SOUND_KEYS, ...V6_SOUND_KEYS]) expect(SOUND_EVENT_KEYS).toContain(k);
    expect(V5_SOUND_KEYS).toHaveLength(18);
    expect(V6_SOUND_KEYS).toHaveLength(39);
  });

  it('resolves every key to an asset or a procedural fallback', () => {
    for (const key of SOUND_EVENT_KEYS) {
      const e = SOUND_MANIFEST[key];
      expect(e, key).toBeDefined();
      expect(e.eventKey).toBe(key);
      const resolvable = e.assetPath !== null || e.synth === 'speak' || e.synth in RECIPES;
      expect(resolvable, `${key} -> ${e.synth}`).toBe(true);
    }
  });

  it('gives voice keys an approved line and a non-voice fallback', () => {
    for (const e of Object.values(SOUND_MANIFEST).filter((x) => x.category === 'voice')) {
      expect(e.voiceLine, e.eventKey).toBeTruthy();
      expect(e.fallbackKey, e.eventKey).toBeTruthy();
      expect(SOUND_MANIFEST[e.fallbackKey!].category).not.toBe('voice');
    }
  });

  it('keeps toddler sounds out of adult mode and vice versa', () => {
    for (const e of Object.values(SOUND_MANIFEST)) {
      if (e.eventKey.startsWith('toddler_')) expect(e.modeRestrictions).toBe('toddler');
      if (e.eventKey.startsWith('coach_voice_')) expect(e.modeRestrictions).toBe('adult');
    }
  });

  it('uses neutral copy-safe gains (no loud defaults)', () => {
    for (const e of Object.values(SOUND_MANIFEST)) expect(e.defaultGain).toBeLessThanOrEqual(0.8);
  });

  it('exports an ElevenLabs batch manifest for owner-approved generation', () => {
    const batch = elevenLabsBatchManifest();
    expect(batch).toHaveLength(SOUND_EVENT_KEYS.length);
    expect(batch.every((b) => b.prompt && b.targetPath.startsWith('public/sounds/'))).toBe(true);
  });
});
