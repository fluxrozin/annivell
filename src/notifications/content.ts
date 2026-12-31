import type { CivilDate } from '../domain/date/index.ts';
import type { BigMilestone, DailyNotice, Notice } from '../domain/notifications/index.ts';
import { longevityName } from '../domain/people/index.ts';
import type { Strings } from '../i18n/strings.ts';
import { occurrencesText } from '../ui/anniversaryText.ts';
import { daysUntilText, personName } from '../ui/format.ts';

/** 予約する通知1件。端末の API に依存しない形にしたもの。 */
export type PlannedNotification = Readonly<{
  /** 日付ごとに1つ。同じ日を予約し直すと置き換わる。 */
  id: string;
  date: CivilDate;
  hour: number;
  minute: number;
  title: string;
  body: string;
  /** タップしたときに開く画面 */
  path: string;
  /** 途切れなく予約できた範囲より先の、大きな節目 */
  reserved: boolean;
}>;

/** 本文に並べる件数。iPhone では、通知を長押しすると全文が読める。 */
const MAX_LINES = 8;

export type NoticeText = Readonly<{
  s: Strings;
  minutes: number;
  preferNickname: boolean;
  /** 名前、題名、年齢を書かず、件数だけにする */
  hideNames: boolean;
  /** 長寿のお祝いの名前を添えるか */
  japaneseCustoms: boolean;
}>;

export function toNotification({ date, notices, refillSoon, reserved }: DailyNotice, text: NoticeText): PlannedNotification {
  const { s, minutes, preferNickname } = text;
  const nameOf = (notice: Notice) => {
    const subject = notice.kind === 'milestone' ? notice.milestone : notice;
    return 'person' in subject ? personName(subject.person, preferNickname, s) : subject.event.title;
  };
  const [first] = notices;
  const lines = notices.slice(0, MAX_LINES).map((notice) => `${nameOf(notice)}: ${detailOf(notice, text)}`);
  if (notices.length > MAX_LINES) lines.push(s.moreNotices(notices.length - MAX_LINES));
  const { title, body } = text.hideNames ? { title: summaryOf(notices, s), body: countsByDay(notices, s) }
    : notices.length === 1 ? { title: nameOf(first), body: detailOf(first, text) }
    : { title: summaryOf(notices, s), body: lines.join('\n') };
  return {
    id: `day-${date.year}-${date.month}-${date.day}`,
    date,
    hour: Math.floor(minutes / 60),
    minute: minutes % 60,
    title,
    body: refillSoon ? `${body}\n${s.refillSoon}` : body,
    path: pathOf(notices),
    reserved,
  };
}

/** 「今日 · 誕生日 · 36歳になる」「あと7日 · 10周年」 */
function detailOf(notice: Notice, { s, japaneseCustoms }: NoticeText): string {
  const parts = (): readonly (string | undefined)[] => {
    switch (notice.kind) {
      case 'birthday': {
        const age = notice.turningAge;
        return [s.birthday, age !== undefined ? s.turning(age) : undefined, age !== undefined && japaneseCustoms ? longevityName(age) : undefined];
      }
      case 'anniversary': return [occurrencesText(notice.occurrences, notice.event, s)];
      case 'milestone': return [milestoneText(notice.milestone, s), notice.prepare ? s.prepareNotice : undefined];
    }
  };
  return [daysUntilText(notice.daysUntil, s), ...parts()].filter(Boolean).join(' · ');
}

/** 「生まれて10,000日」「還暦」「10周年」 */
export function milestoneText(milestone: BigMilestone, s: Strings): string {
  switch (milestone.kind) {
    case 'days': return s.daysFromBirth(milestone.days);
    case 'longevity': return milestone.name;
    case 'event': return occurrencesText(milestone.occurrences, milestone.event, s) ?? '';
  }
}

/** 「今日 · 誕生日2件」。名前を伏せるときの本文 */
function countsByDay(notices: readonly Notice[], s: Strings): string {
  return [...new Set(notices.map(({ daysUntil }) => daysUntil))]
    .map((day) => `${daysUntilText(day, s)} · ${countsOf(notices.filter(({ daysUntil }) => daysUntil === day), s)}`).join('\n');
}

function countsOf(notices: readonly Notice[], s: Strings): string {
  const count = (kind: Notice['kind']) => notices.filter((n) => n.kind === kind).length;
  const [birthdays, events, milestones] = [count('birthday'), count('anniversary'), count('milestone')];
  return [birthdays > 0 && s.birthdayCount(birthdays), events > 0 && s.anniversaryCount(events), milestones > 0 && s.milestoneCount(milestones)].filter(Boolean).join(' · ');
}

function summaryOf(notices: readonly Notice[], s: Strings): string {
  const birthdays = notices.filter((n) => n.kind === 'birthday').length;
  if (birthdays === notices.length && notices.every((n) => n.daysUntil === 0)) return s.birthdaysToday(birthdays);
  return countsOf(notices, s);
}

function pathOf(notices: DailyNotice['notices']): string {
  const [first] = notices;
  // 準備済みの印を付けられる画面を開く。
  if (notices.every((n) => n.kind === 'milestone' && n.prepare)) return '/settings/milestones';
  if (notices.length === 1) {
    const subject = first.kind === 'milestone' ? first.milestone : first;
    return 'person' in subject ? `/person/${encodeURIComponent(subject.person.id)}` : `/anniversaries/${encodeURIComponent(subject.event.id)}`;
  }
  if (notices.every((n) => n.kind === 'milestone')) return '/settings/milestones';
  const birthdays = notices.filter((n) => n.kind === 'birthday').length;
  // 誕生日と記念日が混ざっていれば、両方が並ぶ一覧を開く。
  return notices.every((n) => n.kind === 'anniversary') ? '/anniversaries' : birthdays === notices.length ? '/' : '/calendar?view=upcoming';
}
