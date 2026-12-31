import type { Anniversary } from '../anniversaries/index.ts';
import {
  addDays, diffDays, nextBirthday, nextTarget, type CivilDate, type LeapDayPolicy, type Occurrence,
} from '../date/index.ts';
import { bigMilestones, type BigMilestone } from './big.ts';
import { compareByName, type Person } from '../people/index.ts';

/** 選べる「何日前に知らせるか」。0 は当日。 */
export const LEAD_DAYS = [7, 1, 0] as const;
export type LeadDays = (typeof LEAD_DAYS)[number];

/** iOS が1つのアプリについて同時に予約できる通知の数。 */
export const MAX_SCHEDULED = 64;

/** 予約しきれないとき、最後の何件で、アプリを開くよう知らせるか。1件だけでは見落としやすい。 */
const REFILL_REMINDERS = 3;

/** この日数より先は、次にアプリを開いたときに予約する。 */
const HORIZON_DAYS = 731;

/** 大きな節目を、設定した誕生日や記念日の通知で知らせないときに、知らせる日 */
const BIG_LEAD_DAYS: readonly LeadDays[] = [1, 0];
/** 段取りの知らせを始める時期。0 なら知らせない */
export const PREPARE_FROM = [30, 60, 90, 0] as const;
export type PrepareFrom = (typeof PREPARE_FROM)[number];
/** 準備済みの印を付けるまで、この日数ごとに知らせる */
const PREPARE_STEP = 30;

/** 予約しきれないとき、先にある大きな節目のために取っておく件数 */
export const RESERVED = 8;

export type Notice = Readonly<{ daysUntil: number }> & (
  | Readonly<{ kind: 'birthday'; person: Person; turningAge: number | undefined }>
  | Readonly<{ kind: 'anniversary'; event: Anniversary; occurrences: readonly Occurrence[] }>
  /** prepare なら、準備を促す早めの知らせ */
  | Readonly<{ kind: 'milestone'; milestone: BigMilestone; prepare: boolean }>
);

/** 1日分の通知。同じ日に知らせることは、すべてここにまとめる。 */
export type DailyNotice = Readonly<{
  date: CivilDate;
  notices: readonly [Notice, ...Notice[]];
  /** この先に予約しきれない通知があり、まもなく予約が尽きる */
  refillSoon: boolean;
  /** 途切れなく予約できた範囲より先の、大きな節目 */
  reserved: boolean;
}>;

export type NoticePlanInput = Readonly<{
  people: readonly Person[];
  /** 空なら誕生日は知らせない */
  birthdayLeadDays: readonly LeadDays[];
  anniversaries: readonly Anniversary[];
  anniversaryLeadDays: readonly LeadDays[];
  /** 省けば、大きな節目を知らせない */
  milestones?: Readonly<{
    people: readonly Person[];
    events: readonly Anniversary[];
    prepareFrom: PrepareFrom;
    /** 準備済みの節目の key */
    prepared: ReadonlySet<string>;
    /** 長寿のお祝いを含めるか */
    longevity: boolean;
  }> | undefined;
  /** 予約できる最初の日。今日の通知時刻を過ぎていれば明日 */
  from: CivilDate;
  leapDayPolicy: LeapDayPolicy;
}>;

/**
 * 知らせる日の早い順に、予約できる数まで返す。
 * 収まらないときは、近い日から途切れなく予約するのを基本に、RESERVED 件までを、その先の大きな節目に回す。
 */
export function planNotices(input: NoticePlanInput): DailyNotice[] {
  const { from, leapDayPolicy } = input;
  const byDay = new Map<number, Notice[]>();
  /** 大きな節目を知らせる日 */
  const bigDays = new Set<number>();
  const add = (day: number, notice: Notice) => {
    if (day < 0 || day > HORIZON_DAYS) return;
    const notices = byDay.get(day);
    if (notices) notices.push(notice);
    else byDay.set(day, [notice]);
  };

  /** 対象日を順にたどり、その何日か前の通知を予定に加える。 */
  function collect<T extends { date: CivilDate }>(
    leadDays: readonly LeadDays[], nextFrom: (date: CivilDate) => T | undefined, toNotice: (target: T, daysUntil: LeadDays) => Notice,
  ): void {
    if (leadDays.length === 0) return;
    const horizon = HORIZON_DAYS + Math.max(...leadDays);
    for (let target = nextFrom(from); target; target = nextFrom(addDays(target.date, 1))) {
      const distance = diffDays(from, target.date);
      if (distance > horizon) return;
      for (const lead of leadDays) add(distance - lead, toNotice(target, lead));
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
      (date) => nextTarget(event, date, leapDayPolicy),
      ({ occurrences }, daysUntil) => ({ kind: 'anniversary', event, occurrences, daysUntil }),
    );
  }

  if (input.milestones) {
    const { people, events, prepareFrom, prepared, longevity } = input.milestones;
    // 誕生日や記念日として知らせる分は、同じ日に2度書かない。
    const birthdayPeople = new Set(input.birthdayLeadDays.length > 0 ? input.people.map(({ id }) => id) : []);
    const usualEvents = new Set(input.anniversaryLeadDays.length > 0 ? input.anniversaries.map(({ id }) => id) : []);
    for (const milestone of bigMilestones(people, events, from, addDays(from, HORIZON_DAYS + prepareFrom), { policy: leapDayPolicy, longevity })) {
      const distance = diffDays(from, milestone.date);
      const usual = milestone.kind === 'longevity' && birthdayPeople.has(milestone.person.id) ? input.birthdayLeadDays
        : milestone.kind === 'event' && usualEvents.has(milestone.event.id) ? input.anniversaryLeadDays : [];
      for (const lead of usual) bigDays.add(distance - lead);
      const leads = usual.length > 0 ? [] : BIG_LEAD_DAYS;
      for (const lead of leads) {
        bigDays.add(distance - lead);
        add(distance - lead, { kind: 'milestone', milestone, prepare: false, daysUntil: lead });
      }
      if (prepared.has(milestone.key)) continue;
      for (let lead: number = prepareFrom; lead > 0; lead -= PREPARE_STEP) {
        bigDays.add(distance - lead);
        add(distance - lead, { kind: 'milestone', milestone, prepare: true, daysUntil: lead });
      }
    }
  }

  const all = [...byDay.entries()].sort(([a], [b]) => a - b);
  const [near, reserved] = chooseDays(all, bigDays);
  return [...near, ...reserved]
    .map(([day, notices], i) => ({
      date: addDays(from, day),
      // 近い日のことから書く。同じ日の中では、誕生日、記念日の順を保つ。
      notices: notices.sort((a, b) => a.daysUntil - b.daysUntil) as [Notice, ...Notice[]],
      refillSoon: all.length > MAX_SCHEDULED && i >= near.length - REFILL_REMINDERS,
      reserved: i >= near.length,
    }));
}

type Day = readonly [day: number, notices: Notice[]];

/** 途切れなく予約する日と、その先の大きな節目の日に分ける。先の節目が少なければ、余った枠は近い日に使う。 */
function chooseDays(all: readonly Day[], bigDays: ReadonlySet<number>): readonly [near: readonly Day[], reserved: readonly Day[]] {
  if (all.length <= MAX_SCHEDULED) return [all, []];
  for (let count = RESERVED; count > 0; count -= 1) {
    const cut = MAX_SCHEDULED - count;
    const beyond = all.slice(cut).filter(([day]) => bigDays.has(day));
    if (beyond.length >= count) return [all.slice(0, cut), beyond.slice(0, count)];
  }
  return [all.slice(0, MAX_SCHEDULED), []];
}
