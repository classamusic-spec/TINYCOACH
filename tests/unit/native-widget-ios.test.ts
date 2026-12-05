/**
 * The iPhone side of b7 native, checked from here (the Swift itself is checked by the simulator build): the widget's
 * portraits in its asset catalog, the widget target wired into the Xcode project, one App Group named the same way
 * everywhere, the snapshot and check-in keys the same in TypeScript and Swift, no required-reason APIs in the widget,
 * and shareImage's native path (the system share sheet through the app's plugin, mocked here).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildSnapshot } from '@/native/widget/snapshot';

const plugin = vi.hoisted(() => ({ calls: [] as { data: string; fileName: string; mimeType: string; text?: string }[], result: 'shared' as unknown, fail: false }));

vi.mock('@/native/tinyCoachPlugin', () => ({
  TinyCoachNative: {
    shareFile: vi.fn(async (o: { data: string; fileName: string; mimeType: string; text?: string }) => {
      if (plugin.fail) throw new Error('no plugin');
      plugin.calls.push(o);
      return { result: plugin.result };
    }),
  },
}));

const IOS = 'ios/App';
const read = (p: string) => readFileSync(p, 'utf8');
const pbx = () => read(`${IOS}/App.xcodeproj/project.pbxproj`);
const swiftFiles = (dir: string) => readdirSync(dir).filter((f) => f.endsWith('.swift'));

/** Width and height from a PNG's header. */
function pngSize(path: string): [number, number] {
  const b = readFileSync(path);
  expect(b.subarray(1, 4).toString('latin1')).toBe('PNG');
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}

describe('the widget’s portraits (scripts/render-widget-portraits.mjs)', () => {
  const catalog = `${IOS}/TinyCoachWidget/Assets.xcassets`;
  const sets = [0, 1, 2, 3, 4, 5].map((f) => `form-${f}`).concat([1, 2, 3, 4, 5].map((f) => `form-${f}-asleep`));

  it('every form, awake and resting, light and dark, as the widget names them', () => {
    for (const name of sets) {
      const contents = JSON.parse(read(`${catalog}/${name}.imageset/Contents.json`)) as { images: { filename: string; appearances?: unknown[] }[] };
      expect(contents.images.map((i) => i.filename).sort()).toEqual([`${name}-dark.png`, `${name}.png`]);
      expect(contents.images.find((i) => i.filename === `${name}-dark.png`)!.appearances).toEqual([{ appearance: 'luminosity', value: 'dark' }]);
      for (const i of contents.images) expect(pngSize(`${catalog}/${name}.imageset/${i.filename}`)).toEqual([288, 288]);
    }
    // the widget asks for exactly these names
    const views = read(`${IOS}/TinyCoachWidget/IslandWidgetViews.swift`);
    expect(views).toContain('"form-\\(form)-asleep"');
    expect(views).toContain('"form-\\(form)"');
    expect(existsSync(`${catalog}/form-0-asleep.imageset`)).toBe(false); // the seed's eyes are always closed
  });
});

describe('the Xcode project (a hand edit: checked here)', () => {
  it('has the widget extension, built from every widget source, embedded in the app', () => {
    const p = pbx();
    expect(p).toMatch(/productType = "com\.apple\.product-type\.app-extension";/);
    expect(p).toMatch(/TinyCoachWidget\.appex in Embed Foundation Extensions/);
    expect(p).toMatch(/dstSubfolderSpec = 13;/);
    for (const f of swiftFiles(`${IOS}/TinyCoachWidget`)) expect(p).toContain(`/* ${f} in Sources */,`);
    for (const f of ['TinyCoachBridgeViewController.swift', 'TinyCoachNativePlugin.swift']) expect(p).toContain(`/* ${f} in Sources */,`);
    // the shared file is compiled into both targets
    expect(p.match(/\/\* WidgetShared\.swift in Sources \*\/ = \{isa = PBXBuildFile/g)).toHaveLength(2);
    expect(swiftFiles(`${IOS}/Shared`)).toEqual(['WidgetShared.swift']);
    // the app registers its own plugin
    expect(read(`${IOS}/App/SceneDelegate.swift`)).toContain('TinyCoachBridgeViewController()');
    expect(read(`${IOS}/App/Base.lproj/Main.storyboard`)).toContain('customClass="TinyCoachBridgeViewController"');
  });

  it('one App Group, group.<bundle id>.shared, in both targets’ entitlements and Info.plists', () => {
    const appId = /appId: '([^']+)'/.exec(read('capacitor.config.ts'))![1]!;
    const p = pbx();
    const groups = [...p.matchAll(/TC_APP_GROUP = ([^;]+);/g)].map((m) => m[1]);
    expect(groups).toEqual([`group.${appId}.shared`, `group.${appId}.shared`]); // Debug and Release, project-wide
    expect([...p.matchAll(/PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/g)].map((m) => m[1]).sort()).toEqual([appId, appId, `${appId}.widget`, `${appId}.widget`]);
    for (const f of [`${IOS}/App/App.entitlements`, `${IOS}/TinyCoachWidget/TinyCoachWidget.entitlements`]) {
      expect(read(f)).toMatch(/<key>com\.apple\.security\.application-groups<\/key>\s*<array>\s*<string>\$\(TC_APP_GROUP\)<\/string>/);
    }
    for (const f of [`${IOS}/App/Info.plist`, `${IOS}/TinyCoachWidget/Info.plist`]) {
      expect(read(f)).toMatch(/<key>TCAppGroup<\/key>\s*<string>\$\(TC_APP_GROUP\)<\/string>/);
    }
    expect(p).toContain('CODE_SIGN_ENTITLEMENTS = App/App.entitlements;');
    expect(p).toContain('CODE_SIGN_ENTITLEMENTS = TinyCoachWidget/TinyCoachWidget.entitlements;');
    expect(read(`${IOS}/TinyCoachWidget/Info.plist`)).toContain('<string>com.apple.widgetkit-extension</string>');
    // Save Image in the share sheet needs this, or iOS closes the app
    expect(read(`${IOS}/App/Info.plist`)).toMatch(/<key>NSPhotoLibraryAddUsageDescription<\/key>\s*<string>[^<]+<\/string>/);
  });

  it('the widget uses no required-reason API (its privacy manifest lists none)', () => {
    expect(read(`${IOS}/TinyCoachWidget/PrivacyInfo.xcprivacy`)).toMatch(/<key>NSPrivacyAccessedAPITypes<\/key>\s*<array\/>/);
    const sources = [...swiftFiles(`${IOS}/TinyCoachWidget`).map((f) => join(`${IOS}/TinyCoachWidget`, f)), `${IOS}/Shared/WidgetShared.swift`];
    for (const f of sources) {
      expect(read(f)).not.toMatch(/UserDefaults|attributesOfItem|modificationDate|creationDate|ModificationDateKey|systemUptime|volumeAvailableCapacity|activeInputModes|\bstat\(/);
    }
  });
});

describe('the snapshot and the check-ins: the same keys in TypeScript and Swift', () => {
  const swift = () => read(`${IOS}/Shared/WidgetShared.swift`);
  const fieldsOf = (struct: string) => {
    const body = new RegExp(`struct ${struct}: Codable[^{]*\\{([\\s\\S]*?)\\n\\}`).exec(swift())![1]!;
    return [...body.matchAll(/^\s+let (\w+):/gm)].map((m) => m[1]).sort();
  };

  it('every key the app writes is one the widget reads, and the reverse', () => {
    const s = buildSnapshot({
      now: Date.parse('2026-12-02T09:00:00Z'),
      timeZone: 'UTC',
      dayStartHour: 0,
      petName: 'Pip',
      stage: 2,
      habits: [{ id: 'h', title: 'Water', emoji: '🌱', category: 'other', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' }, steps: [], archived: false, createdAt: '2026-11-01T00:00:00Z', order: 0 }],
      completions: {},
      restDays: [],
      pet: { asleep: false, wokeAt: 0, tuckedAt: null },
      sleep: { bedtimeHour: 22, wakeHour: 7 },
      trip: null,
      energyOn: () => null,
    });
    expect(fieldsOf('WidgetSnapshot')).toEqual(Object.keys(s).sort());
    expect(fieldsOf('WidgetEntryData')).toEqual(Object.keys(s.entries[0]!).sort());
    expect(fieldsOf('WidgetStep')).toEqual(Object.keys(s.next!).sort());
    expect(fieldsOf('PendingCheck')).toEqual(['at', 'day', 'habitId', 'id', 'tiny']);
    expect(swift()).toContain(`static let version = ${s.v}`);
  });

  it('the plugin’s methods and name match the web side', () => {
    const swiftPlugin = read(`${IOS}/App/TinyCoachNativePlugin.swift`);
    const ts = read('src/native/tinyCoachPlugin.ts');
    const swiftMethods = [...swiftPlugin.matchAll(/CAPPluginMethod\(name: "(\w+)"/g)].map((m) => m[1]).sort();
    const tsMethods = [...ts.matchAll(/^ {2}(\w+)\(options|^ {2}(\w+)\(\)/gm)].map((m) => m[1] ?? m[2]).sort();
    expect(swiftMethods).toEqual(tsMethods);
    expect(swiftPlugin).toContain('public let jsName = "TinyCoachNative"');
    expect(ts).toContain("registerPlugin<TinyCoachNativePlugin>('TinyCoachNative'");
  });
});

describe('shareImage’s native path: the system share sheet', () => {
  beforeEach(() => {
    plugin.calls = [];
    plugin.result = 'shared';
    plugin.fail = false;
  });

  it('a plain file name with the image’s extension', async () => {
    const { shareFileName } = await import('@/native/nativeShare');
    expect(shareFileName('Mallow Days — June.png', 'image/png')).toBe('Mallow Days — June.png');
    expect(shareFileName('../a/b:c?.png', 'image/png')).toBe('.. a b c.png');
    expect(shareFileName('', 'image/jpeg')).toBe('Mallow Days.jpg');
    expect(shareFileName('postcard', 'image/png')).toBe('postcard.png');
    expect(shareFileName('x'.repeat(200), 'image/png')).toBe(`${'x'.repeat(80)}.png`);
  });

  it('hands the bytes to the plugin and passes its answer back; anything odd is "failed"', async () => {
    const { shareWithSheet } = await import('@/native/nativeShare');
    const blob = new Blob([new Uint8Array([137, 80, 78, 71, 1, 2, 3])], { type: 'image/png' });
    expect(await shareWithSheet(blob, 'June.png', 'My month on the island')).toBe('shared');
    expect(plugin.calls).toEqual([{ data: btoa(String.fromCharCode(137, 80, 78, 71, 1, 2, 3)), fileName: 'June.png', mimeType: 'image/png', text: 'My month on the island' }]);
    for (const r of ['saved', 'cancelled'] as const) {
      plugin.result = r;
      expect(await shareWithSheet(blob, 'June.png')).toBe(r);
    }
    plugin.result = 'exploded';
    expect(await shareWithSheet(blob, 'June.png')).toBe('failed');
    plugin.fail = true;
    expect(await shareWithSheet(blob, 'June.png')).toBe('failed');
  });

  it('once registered (nativeBoot on iOS), shareImage goes to the share sheet', async () => {
    const { setNativeShare, shareImage } = await import('@/native/shareImage');
    const { shareWithSheet } = await import('@/native/nativeShare');
    setNativeShare(shareWithSheet);
    try {
      const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' });
      expect(await shareImage(blob, 'postcard.jpg', 'Hello')).toBe('shared');
      expect(plugin.calls[0]).toMatchObject({ fileName: 'postcard.jpg', mimeType: 'image/jpeg', text: 'Hello' });
    } finally {
      setNativeShare(null);
    }
    expect(read('src/native/nativeBoot.ts')).toMatch(/nativePlatform\(\) === 'ios'\) \{[\s\S]*?setNativeShare\(shareWithSheet\)/);
  });
});
