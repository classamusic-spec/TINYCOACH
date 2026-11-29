/**
 * Calendar reminders (D-050): the .ics file must be valid RFC 5545 (CRLF, folded at 75 octets, escaped
 * text, floating local time, daily repeat, an alert), and the Settings card must link to the right file.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  REMINDER_TITLE,
  buildReminderIcs,
  escapeIcsText,
  foldIcsLine,
  googleCalendarUrl,
  nearestSlot,
  nextStartDate,
  reminderFilePath,
  reminderSlots,
} from '@/features/settings/reminderIcs';
import { CalendarReminder } from '@/features/settings/CalendarReminder';
import { useSettings } from '@/stores/settingsStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { ReminderNudge } from '@/features/home/ReminderNudge';
import { todayKey } from '@/game/services/progression';
import { addDays } from '@/utils/time';

const unfold = (ics: string) => ics.replace(/\r\n /g, '');
const octets = (s: string) => new TextEncoder().encode(s).length;

describe('reminder slots', () => {
  it('covers the whole day in 15-minute steps', () => {
    const slots = reminderSlots();
    expect(slots).toHaveLength(96);
    expect(slots[0]).toBe('00:00');
    expect(slots[37]).toBe('09:15');
    expect(slots.at(-1)).toBe('23:45');
  });

  it('rounds any time to the nearest slot and never into the next day', () => {
    expect(nearestSlot('09:07')).toBe('09:00');
    expect(nearestSlot('09:08')).toBe('09:15');
    expect(nearestSlot('7:30')).toBe('07:30');
    expect(nearestSlot('23:53')).toBe('23:45');
    expect(nearestSlot('not a time')).toBe('09:00');
    expect(reminderFilePath('21:40')).toBe('/reminders/daily-2145.ics');
  });
});

describe('the .ics file', () => {
  const ics = buildReminderIcs({
    time: '09:00',
    startDate: '2026-11-30',
    url: 'https://tinycoach.vercel.app/',
    stamp: new Date('2026-11-29T14:05:09Z'),
  });

  it('uses CRLF line endings and folds every line to at most 75 octets', () => {
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    for (const line of ics.split('\r\n')) expect(octets(line)).toBeLessThanOrEqual(75);
  });

  it('is a floating, daily, free-time event with an alert when it starts', () => {
    const text = unfold(ics);
    expect(text).toMatch(/^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/);
    expect(text).toContain('\r\nDTSTART:20261130T090000\r\n');
    expect(text).toContain('\r\nDTEND:20261130T091000\r\n');
    expect(text).not.toMatch(/DTSTART[^\r]*Z/); // floating: no UTC marker, no TZID
    expect(text).not.toContain('TZID');
    expect(text).toContain('\r\nRRULE:FREQ=DAILY\r\n');
    expect(text).toContain('\r\nDTSTAMP:20261129T140509Z\r\n');
    expect(text).toContain('\r\nTRANSP:TRANSPARENT\r\n');
    expect(text).toContain('\r\nUID:tinycoach-daily-0900@tinycoach.app\r\n');
    expect(text).toMatch(/BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:[^\r]+\r\nTRIGGER:PT0M\r\nEND:VALARM/);
    expect(text).toContain(`\r\nSUMMARY:${REMINDER_TITLE}\r\n`);
    expect(text).toContain('waiting in the garden. Ready for one small step today?\\nhttps://tinycoach.vercel.app/');
    expect(text.trimEnd().endsWith('END:VEVENT\r\nEND:VCALENDAR')).toBe(true);
  });

  it('holds nothing personal: the same file for everyone at that time', () => {
    const again = buildReminderIcs({ time: '09:00', startDate: '2026-11-30', url: 'https://tinycoach.vercel.app/', stamp: new Date('2026-11-29T14:05:09Z') });
    expect(again).toBe(ics);
  });

  it('escapes text and folds long lines without splitting characters', () => {
    expect(escapeIcsText('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
    const long = `SUMMARY:${'🌱 tiny step, '.repeat(12)}`;
    const folded = foldIcsLine(long);
    for (const line of folded.split('\r\n')) expect(octets(line)).toBeLessThanOrEqual(75);
    expect(folded.split('\r\n').slice(1).every((l) => l.startsWith(' '))).toBe(true);
    expect(unfold(folded)).toBe(long);
  });
});

describe('dates and the Google link', () => {
  it('starts today if the time is still ahead, otherwise tomorrow', () => {
    expect(nextStartDate('09:00', new Date(2026, 10, 29, 8, 30))).toBe('2026-11-29');
    expect(nextStartDate('09:00', new Date(2026, 10, 29, 9, 0))).toBe('2026-11-30');
    expect(nextStartDate('09:00', new Date(2026, 11, 31, 22, 0))).toBe('2027-01-01');
  });

  it('prefills the same daily event on Google Calendar', () => {
    const url = new URL(googleCalendarUrl({ time: '07:30', startDate: '2026-11-30', url: 'https://tinycoach.vercel.app/' }));
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(url.searchParams.get('action')).toBe('TEMPLATE');
    expect(url.searchParams.get('dates')).toBe('20261130T073000/20261130T074000');
    expect(url.searchParams.get('recur')).toBe('RRULE:FREQ=DAILY');
    expect(url.searchParams.get('text')).toBe(REMINDER_TITLE);
  });
});

describe('Settings card', () => {
  afterEach(cleanup);

  it('links to the file for the chosen time and remembers that it was added', () => {
    useSettings.getState().reset();
    render(<CalendarReminder />);
    const link = () => screen.getByRole('link', { name: /Add to my calendar/ });
    expect(link().getAttribute('href')).toBe('/reminders/daily-0900.ics');
    fireEvent.change(screen.getByRole('combobox', { name: /Remind me every day at/ }), { target: { value: '07:30' } });
    expect(useSettings.getState().notifications.reminderTime).toBe('07:30');
    expect(link().getAttribute('href')).toBe('/reminders/daily-0730.ics');
    const google = screen.getByRole('link', { name: /Google Calendar/ });
    expect(google.getAttribute('target')).toBe('_blank');
    expect(google.getAttribute('href')).toContain('dates=');
    // jsdom can't follow the link; the click handler is what we check.
    link().addEventListener('click', (e) => e.preventDefault());
    fireEvent.click(link());
    expect(useSettings.getState().notifications.calendarReminderAt).toBe('07:30');
    expect(screen.getByRole('status').textContent).toMatch(/Sent to your calendar for 7:30/);
  });
});

describe('one-time reminder nudge on Home', () => {
  afterEach(cleanup);

  const setup = (days: string[], stepToday: boolean) => {
    useSettings.getState().reset();
    useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
    const today = todayKey();
    useProgress.setState({
      showedUpDays: days,
      sunbeam: stepToday ? { [today]: { keys: [`habit:h1:${today}`], claimed: false, goal: 3 } } : {},
    });
  };

  it('waits for a second day and a step today', () => {
    setup([addDays(todayKey(), -1)], true);
    const { unmount } = render(<ReminderNudge />);
    expect(screen.queryByTestId('reminder-nudge')).toBeNull();
    unmount();
    setup([addDays(todayKey(), -1), todayKey()], false);
    render(<ReminderNudge />);
    expect(screen.queryByTestId('reminder-nudge')).toBeNull();
  });

  it('shows after a win, opens the reminder card, and "Not now" is forever', () => {
    setup([addDays(todayKey(), -1), todayKey()], true);
    render(<ReminderNudge />);
    expect(screen.getByTestId('reminder-nudge').textContent).toMatch(/Mallow can say hi from your calendar/);
    fireEvent.click(screen.getByRole('button', { name: 'Set it up' }));
    expect(screen.getByRole('link', { name: /Add to my calendar/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(useSettings.getState().notifications.calendarNudgeDismissed).toBe(true);
    expect(screen.queryByTestId('reminder-nudge')).toBeNull();
  });

  it('never shows once a reminder was added', () => {
    setup([addDays(todayKey(), -1), todayKey()], true);
    useSettings.getState().setNotifications({ calendarReminderAt: '09:00' });
    render(<ReminderNudge />);
    expect(screen.queryByTestId('reminder-nudge')).toBeNull();
  });
});
