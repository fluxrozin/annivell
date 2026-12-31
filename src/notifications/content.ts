import type { CivilDate } from '../domain/date/index.ts';
import type { DailyNotice, Notice } from '../domain/notifications/index.ts';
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
}>;

/** 本文に並べる件数。iPhone では、通知を長押しすると全文が読める。 */
const MAX_LINES = 8;

export function toNotification({ date, notices, refillSoon }: DailyNotice, minutes: number, preferNickname: boolean, s: Strings): PlannedNotification {
  const nameOf = (notice: Notice) => (notice.kind === 'birthday' ? personName(notice.person, preferNickname, s) : notice.event.title);
  const [first] = notices;
  const lines = notices.slice(0, MAX_LINES).map((notice) => `${nameOf(notice)}: ${detailOf(notice, s)}`);
  if (notices.length > MAX_LINES) lines.push(s.moreNotices(notices.length - MAX_LINES));
  const { title, body } = notices.length === 1
    ? { title: nameOf(first), body: detailOf(first, s) }
    : { title: summaryOf(notices, s), body: lines.join('\n') };
  return {
    id: `day-${date.year}-${date.month}-${date.day}`,
    date,
    hour: Math.floor(minutes / 60),
    minute: minutes % 60,
    title,
    body: refillSoon ? `${body}\n${s.refillSoon}` : body,
    path: pathOf(notices),
  };
}

/** 「今日 · 誕生日 · 36歳になる」「あと7日 · 10周年」 */
function detailOf(notice: Notice, s: Strings): string {
  const parts = notice.kind === 'birthday'
    ? [s.birthday, notice.turningAge !== undefined ? s.turning(notice.turningAge) : undefined]
    : [occurrencesText(notice.occurrences, notice.event, s)];
  return [daysUntilText(notice.daysUntil, s), ...parts].filter(Boolean).join(' · ');
}

function summaryOf(notices: readonly Notice[], s: Strings): string {
  const birthdays = notices.filter((n) => n.kind === 'birthday').length;
  if (birthdays === notices.length && notices.every((n) => n.daysUntil === 0)) return s.birthdaysToday(birthdays);
  const others = notices.length - birthdays;
  return [birthdays > 0 && s.birthdayCount(birthdays), others > 0 && s.anniversaryCount(others)].filter(Boolean).join(' · ');
}

function pathOf(notices: DailyNotice['notices']): string {
  const [first] = notices;
  if (notices.length === 1) {
    return first.kind === 'birthday'
      ? `/person/${encodeURIComponent(first.person.id)}`
      : `/anniversaries/${encodeURIComponent(first.event.id)}`;
  }
  const birthdays = notices.filter((n) => n.kind === 'birthday').length;
  // 誕生日と記念日が混ざっていれば、両方が並ぶ一覧を開く。
  return birthdays === 0 ? '/anniversaries' : birthdays === notices.length ? '/' : '/calendar?view=upcoming';
}
