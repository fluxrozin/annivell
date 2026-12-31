import type { Anniversary } from '../domain/anniversaries/index.ts';
import { addDays, localToday } from '../domain/date/index.ts';
import { planNotices } from '../domain/notifications/index.ts';
import type { Person } from '../domain/people/index.ts';
import type { I18n } from '../i18n/i18n.ts';
import { anyNotice, leadDaysOf, notifiesPeople, type Settings } from '../settings/settings.ts';
import { toNotification, type PlannedNotification } from './content.ts';

type Source = Readonly<{
  settings: Settings;
  i18n: Pick<I18n, 's' | 'japaneseCustoms'>;
  contactsStatus: 'loading' | 'undetermined' | 'denied' | 'error' | 'ready';
  /** 誕生日のある人のうち、非表示でない人 */
  people: readonly Person[];
  /** 記念日を読めなければ undefined */
  events: readonly Anniversary[] | undefined;
  mutedPeople: ReadonlySet<string>;
  /** 準備済みの節目 */
  prepared: ReadonlySet<string>;
  now: Date;
}>;


/** 予約する通知のすべて。元の内容を読めていないときは undefined で、すでにある予約を消してはならない。 */
export function plannedNotifications(source: Source): readonly PlannedNotification[] | undefined {
  const { settings, i18n, contactsStatus, events, mutedPeople, prepared, now } = source;
  const { notifyBirthdays, notifyAnniversaries, notifyMilestones, notifyMinutes, leapDayPolicy } = settings;
  if (notifiesPeople(settings) && (contactsStatus === 'loading' || contactsStatus === 'error')) return undefined;
  // アプリで追加した人の誕生日も、記念日と同じ場所から読む。
  if (anyNotice(settings) && !events) return undefined;
  const people = source.people.filter((p) => !mutedPeople.has(p.id));
  const notified = (events ?? []).filter((e) => e.notify);
  const today = localToday(() => now);
  const passed = now.getHours() * 60 + now.getMinutes() >= notifyMinutes;
  return planNotices({
    people: notifyBirthdays ? people : [],
    birthdayLeadDays: leadDaysOf(settings.birthdayLeadDays),
    anniversaries: notifyAnniversaries ? notified : [],
    anniversaryLeadDays: leadDaysOf(settings.anniversaryLeadDays),
    milestones: notifyMilestones
      ? { people, events: notified, prepareFrom: settings.prepareFrom, prepared, longevity: i18n.japaneseCustoms } : undefined,
    from: passed ? addDays(today, 1) : today,
    leapDayPolicy,
  }).map((notice) => toNotification(notice, {
    s: i18n.s, japaneseCustoms: i18n.japaneseCustoms, minutes: notifyMinutes,
    preferNickname: settings.preferNickname, hideNames: settings.hideNamesInNotices,
  }));
}
