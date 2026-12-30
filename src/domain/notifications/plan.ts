import type { Anniversary } from '../anniversaries/index.ts';
import {
  addDays, compareDates, diffDays, nextBirthday, nextOccurrences, type CivilDate, type LeapDayPolicy, type Occurrence,
} from '../date/index.ts';
import { compareByName, type Person } from '../people/index.ts';

/** 選べる「何日前に知らせるか」。0 は当日。 */
export const LEAD_DAYS = [7, 1, 0] as const;
export type LeadDays = (typeof LEAD_DAYS)[number];

/** iOS が1つのアプリについて同時に予約できる通知の数。 */
export const MAX_SCHEDULED = 64;

/** この日数より先は、次にアプリを開いたときに予約する。 */
const HORIZON_DAYS = 731;

export type Notice = Readonly<{ daysUntil: LeadDays }> & (
  | Readonly<{ kind: 'birthday'; person: Person; turningAge: number | undefined }>
  | Readonly<{ kind: 'anniversary'; event: Anniversary; occurrences: readonly Occurrence[] }>
);

/** 1日分の通知。同じ日に知らせることは、すべてここにまとめる。 */
export type DailyNotice = Readonly<{ date: CivilDate; notices: readonly [Notice, ...Notice[]] }>;

export type NoticePlanInput = Readonly<{
  people: readonly Person[];
  /** 空なら誕生日は知らせない */
  birthdayLeadDays: readonly LeadDays[];
  anniversaries: readonly Anniversary[];
  anniversaryLeadDays: readonly LeadDays[];
  /** 予約できる最初の日。今日の通知時刻を過ぎていれば明日 */
  from: CivilDate;
  leapDayPolicy: LeapDayPolicy;
}>;

/** 知らせる日の早い順に、予約できる数まで返す。 */
export function planNotices(input: NoticePlanInput): DailyNotice[] {
  const { from, leapDayPolicy } = input;
  const byDay = new Map<number, Notice[]>();

  /** 対象日を順にたどり、その何日か前の通知を予定に加える。 */
  function collect<T extends { date: CivilDate }>(
    leadDays: readonly LeadDays[], nextFrom: (date: CivilDate) => T | undefined, toNotice: (target: T, daysUntil: LeadDays) => Notice,
  ): void {
    if (leadDays.length === 0) return;
    const horizon = HORIZON_DAYS + Math.max(...leadDays);
    for (let target = nextFrom(from); target; target = nextFrom(addDays(target.date, 1))) {
      const distance = diffDays(from, target.date);
      if (distance > horizon) return;
      for (const lead of leadDays) {
        const day = distance - lead;
        if (day < 0 || day > HORIZON_DAYS) continue;
        const notices = byDay.get(day);
        if (notices) notices.push(toNotice(target, lead));
        else byDay.set(day, [toNotice(target, lead)]);
      }
    }
  }

  for (const person of [...input.people].sort(compareByName)) {
    collect(
      input.birthdayLeadDays,
      (date) => nextBirthday(person.birth, date, leapDayPolicy),
      ({ turningAge }, daysUntil) => ({ kind: 'birthday', person, turningAge, daysUntil }),
    );
  }
  for (const event of input.anniversaries) {
    collect(
      input.anniversaryLeadDays,
      (date) => nextNoticeTarget(event, date, leapDayPolicy),
      ({ occurrences }, daysUntil) => ({ kind: 'anniversary', event, occurrences, daysUntil }),
    );
  }

  return [...byDay.entries()]
    .sort(([a], [b]) => a - b)
    .slice(0, MAX_SCHEDULED)
    .map(([day, notices]) => ({
      date: addDays(from, day),
      // 近い日のことから書く。同じ日の中では、誕生日、記念日の順を保つ。
      notices: notices.sort((a, b) => a.daysUntil - b.daysUntil) as [Notice, ...Notice[]],
    }));
}

/** 知らせる対象は、予定日と、周年・日数の節目。数え続ける日の起算日そのものは知らせない。 */
function nextNoticeTarget(event: Anniversary, from: CivilDate, policy: LeapDayPolicy) {
  const all = nextOccurrences(event, from, policy)
    .filter((o) => o.kind !== 'eventDate' || event.countKind === 'scheduled');
  const first = all[0];
  return first && { date: first.date, occurrences: all.filter((o) => compareDates(o.date, first.date) === 0) };
}
