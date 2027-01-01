import { targetsOf, type Anniversary } from '../domain/anniversaries/index.ts';
import { addDays, type CivilDate, type LeapDayPolicy } from '../domain/date/index.ts';

const pad = (value: number, length = 2) => String(value).padStart(length, '0');
const dateText = ({ year, month, day }: CivilDate) => `${pad(year, 4)}${pad(month)}${pad(day)}`;

/** ほかのカレンダーで読み込める形（iCalendar）。1日の予定とし、周年は毎年くり返す。日数の節目は表せないので入れない。 */
export function toCalendarFile(
  events: readonly Anniversary[], { notes, policy, now }: Readonly<{ notes: boolean; policy: LeapDayPolicy; now: Date }>,
): string {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '');
  const lines = events.flatMap((event) => [
    'BEGIN:VEVENT', `UID:${event.id}@hitokoyomi`, `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${dateText(event.date)}`, `DTEND;VALUE=DATE:${dateText(addDays(event.date, 1))}`,
    ...(targetsOf(event).yearly ? [`RRULE:${yearlyRule(event, policy)}`] : []),
    `SUMMARY:${escaped(event.title)}`,
    ...(notes && event.note !== '' ? [`DESCRIPTION:${escaped(event.note)}`] : []),
    'TRANSP:TRANSPARENT', 'END:VEVENT',
  ]);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hitokoyomi//Anniversaries//EN', 'CALSCALE:GREGORIAN', ...lines, 'END:VCALENDAR']
    .map((line) => `${folded(line)}\r\n`).join('');
}

/** 2月29日は、そのままでは平年に予定が出ない。2月の末日か、1年の60日目としてくり返す。 */
function yearlyRule({ date, endDate }: Anniversary, policy: LeapDayPolicy): string {
  const leapDay = date.month === 2 && date.day === 29;
  return ['FREQ=YEARLY', leapDay && (policy === 'feb28' ? 'BYMONTH=2;BYMONTHDAY=-1' : 'BYYEARDAY=60'), endDate && `UNTIL=${dateText(endDate)}`]
    .filter(Boolean).join(';');
}

const escaped = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r\n|\r|\n/g, '\\n');

/** 規格では1行を75バイトまでとし、続きの行は空白で始める。文字の途中では分けない。 */
function folded(line: string): string {
  const encoder = new TextEncoder();
  let [result, size] = ['', 0];
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    if (size + bytes > 75) {
      result += '\r\n ';
      size = 1;
    }
    result += char;
    size += bytes;
  }
  return result;
}
