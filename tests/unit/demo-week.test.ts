/**
 * The demo never opens on "Week in bloom": its six backdated days fall in last week on every weekday but Sunday,
 * so seeding the demo marks this week's card as seen (the demo's moment is the first tiny step → Blossom).
 */
import { seedDemo } from '@/game/services/demo';
import { todayKey } from '@/game/services/progression';
import { weekCardDecision } from '@/features/memories/recap';
import { useMemories, weekStartOf } from '@/stores/memoryStore';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { addDays } from '@/utils/time';

describe('demo and the weekly card', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    useSettings.setState({ timeZone: 'UTC', dayStartHour: 0 });
    useMemories.setState({ weekCardWeek: null });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  // Monday, Wednesday, Saturday and Sunday of one week.
  it.each(['2026-11-30', '2026-12-02', '2026-12-05', '2026-12-06'])('starts without last week’s recap on %s', (day) => {
    vi.setSystemTime(new Date(`${day}T15:00:00Z`));
    seedDemo();
    const today = todayKey();
    expect(useMemories.getState().weekCardWeek).toBe(weekStartOf(today));
    const decision = weekCardDecision({
      today,
      seenWeek: useMemories.getState().weekCardWeek,
      hatchDay: addDays(today, -6),
      lastActiveDay: useProfile.getState().lastActiveDay,
      welcomedOn: useProfile.getState().welcomedOn,
    });
    expect(decision).toBe('none');
  });

  it('still shows next week’s card to a demo kept going', () => {
    vi.setSystemTime(new Date('2026-12-02T15:00:00Z'));
    seedDemo();
    const nextMonday = '2026-12-07';
    expect(
      weekCardDecision({
        today: nextMonday,
        seenWeek: useMemories.getState().weekCardWeek,
        hatchDay: '2026-11-26',
        lastActiveDay: '2026-12-06',
        welcomedOn: null,
      }),
    ).toBe('show');
  });
});
