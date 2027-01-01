import type { Anniversary } from '../domain/anniversaries/index.ts';
import { calendarItems, type CalendarItem } from '../domain/calendar/index.ts';
import { addDays, diffDays, japaneseYear, localToday, moonOf, seasonOf, toEpochDay, type CivilDate } from '../domain/date/index.ts';
import { longevityName, type Person } from '../domain/people/index.ts';
import { BACKGROUNDS, defaultBackground } from '../domain/photo/background.ts';
import type { I18n } from '../i18n/i18n.ts';
import type { Settings } from '../settings/settings.ts';
import { labeledHeadline, occurrencesText } from '../ui/anniversaryText.ts';
import { daysUntilText, personName } from '../ui/format.ts';
import { themeOf } from '../ui/palette.ts';

/** アプリを開かなくても表示できる日数 */
export const WIDGET_DAYS = 45;
/** 次の予定を探す日数と、渡す件数 */
const AHEAD_DAYS = 366;
const MAX_UPCOMING = 60;
/** 「10日ごと」などで埋まらないよう、同じ記念日は近い順にここまで */
const MAX_SAME_EVENT = 5;
/** 中サイズのウィジェットに並ぶ件数 */
const SHOWN_AT_ONCE = 3;
const MAX_EVENTS = 40;
const MAX_PHOTOS = 10;

/**
 * ウィジェットに渡す内容。形を変えるときは、targets/widget/WidgetData.swift も変える。
 * 日数や暦は日ごとに計算しておき、ウィジェットではその日の分を出すだけにする。
 */
export type WidgetData = Readonly<{
  /** 最初の日。1970年1月1日からの日数 */
  start: number;
  accent: Readonly<{ light: string; dark: string }>;
  /** ロック画面に、名前と題名を出さない */
  hideNames: boolean;
  /** 誕生日か記念日を渡しているか */
  enabled: boolean;
  /** 何日後かの文。0番目が今日 */
  until: readonly string[];
  upcoming: readonly Readonly<{ day: number; date: string; title: string; detail: string; kind: string; birthday: boolean; path: string }>[];
  events: readonly Readonly<{
    id: string; title: string; path: string; top: string; bottom: string;
    /** 写真の保管名。なければ空文字 */
    photo: string;
    /** 日数の前の言葉。名前を含むことがあるので、ロック画面で名前を伏せるときは counts から外す */
    label: string;
    /** 日ごとの、大きく出す日数。言葉があれば、その後に空白を入れて続ける */
    counts: readonly string[];
  }>[];
  days: readonly Readonly<{ date: string; year: string; season: string; phase: string; moon: string; moonAge: number }>[];
}>;

export type WidgetPhoto = Readonly<{ name: string; event: Anniversary }>;
export type WidgetContent = Readonly<{
  data: WidgetData;
  photos: readonly WidgetPhoto[];
  /** ショートカットが答える文。日ごと。元の内容を読めていなければ undefined */
  answers: readonly string[] | undefined;
}>;

type Source = Readonly<{
  settings: Settings;
  i18n: I18n;
  contactsStatus: 'loading' | 'undetermined' | 'denied' | 'error' | 'ready';
  /** 誕生日のある人のうち、非表示でない人 */
  people: readonly Person[];
  /** 記念日を読めなければ undefined */
  events: readonly Anniversary[] | undefined;
  now: Date;
}>;

/** 渡す内容のすべて。元の内容を読めていないときは undefined で、すでに渡したものを消してはならない。 */
export function widgetContent({ settings, i18n, contactsStatus, people, events, now }: Source): WidgetContent | undefined {
  const { widgetPeople, widgetEvents, leapDayPolicy: policy } = settings;
  const contactsRead = contactsStatus !== 'loading' && contactsStatus !== 'error';
  // アプリで追加した人も、記念日と同じ場所から読む。
  if ((widgetPeople && !(contactsRead && events)) || (widgetEvents && !events)) return undefined;
  const { s } = i18n;
  const today = localToday(() => now);
  const until = addDays(today, AHEAD_DAYS);
  const days = Array.from({ length: WIDGET_DAYS }, (_, i) => addDays(today, i));
  const shown = widgetEvents ? [...(events ?? [])].sort((a, b) => Number(b.favorite) - Number(a.favorite)).slice(0, MAX_EVENTS) : [];
  const withPhoto = shown.filter((e) => e.photo !== '').slice(0, MAX_PHOTOS).map((event) => ({ name: photoName(event), event }));
  const nameOf = new Map(withPhoto.map(({ name, event }) => [event.id, name]));
  const upcoming = limited(calendarItems(widgetPeople ? people : [], widgetEvents ? events ?? [] : [], today, until, policy), today);
  return {
    data: {
      start: toEpochDay(today),
      accent: { light: themeOf(settings.accentColor, 'light').accent, dark: themeOf(settings.accentColor, 'dark').accent },
      hideNames: settings.hideNamesOnLock,
      enabled: widgetPeople || widgetEvents,
      until: Array.from({ length: AHEAD_DAYS + 1 }, (_, i) => daysUntilText(i, s)),
      upcoming: upcoming.map((item) => ({
        day: toEpochDay(item.date), date: i18n.monthDayWeekday(item.date), ...itemText(item, settings, i18n), birthday: item.kind === 'birthday',
        kind: item.kind === 'birthday' ? s.birthday : s.anniversary,
        path: item.kind === 'birthday' ? `/person/${encodeURIComponent(item.person.id)}` : eventPath(item.event),
      })),
      events: shown.map((event) => ({
        id: event.id, title: event.title, path: eventPath(event), ...BACKGROUNDS[event.background ?? defaultBackground(event.id)],
        photo: nameOf.get(event.id) ?? '', label: event.countLabel, counts: days.map((day) => labeledHeadline(event, day, policy, s)),
      })),
      days: days.map((day) => dayText(day, i18n)),
    },
    photos: withPhoto,
    answers: contactsRead && events ? answers(calendarItems(people, events, today, until, policy), today, settings, i18n) : undefined,
  };
}

const eventPath = ({ id }: Anniversary) => `/anniversaries/${encodeURIComponent(id)}`;

/** 写真か位置を変えたら、別の名前になる。 */
function photoName({ id, photo, photoFraming }: Anniversary): string {
  let hash = 0;
  for (const char of `${photo} ${JSON.stringify(photoFraming)}`) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 2_147_483_647;
  return `photo-${id}-${hash}`;
}

/** 近い順に件数を絞る。ただし、渡す日数のどの日に見ても、出せる件数が足りなくならないようにする。 */
function limited(items: readonly CalendarItem[], today: CivilDate): readonly CalendarItem[] {
  const kept = new Set(firstOfEach(items));
  let at = 0;
  for (let day = 0; day < WIDGET_DAYS; day++) {
    for (let item = items[at]; item && diffDays(today, item.date) < day; item = items[at]) at += 1;
    let left = [...kept].filter(({ date }) => diffDays(today, date) >= day).length;
    for (let i = at; left < SHOWN_AT_ONCE && i < items.length; i++) {
      const item = items[i]!;
      if (kept.has(item)) continue;
      kept.add(item);
      left += 1;
    }
  }
  return items.filter((item) => kept.has(item));
}

function firstOfEach(items: readonly CalendarItem[]): readonly CalendarItem[] {
  const seen = new Map<string, number>();
  return items.filter((item) => {
    if (item.kind === 'birthday') return true;
    const count = (seen.get(item.event.id) ?? 0) + 1;
    seen.set(item.event.id, count);
    return count <= MAX_SAME_EVENT;
  }).slice(0, MAX_UPCOMING);
}

function itemText(item: CalendarItem, settings: Settings, { s, japaneseCustoms }: I18n): Readonly<{ title: string; detail: string }> {
  if (item.kind === 'event') return { title: item.event.title, detail: occurrencesText(item.occurrences, item.event, s) ?? s.anniversary };
  const { person, age } = item;
  const name = age !== undefined && japaneseCustoms && settings.showLongevity ? longevityName(age) : undefined;
  return { title: personName(person, settings.preferNickname, s), detail: [age === undefined ? s.birthday : s.turnedAge(age), name].filter(Boolean).join(' · ') };
}

function dayText(day: CivilDate, { s, japaneseCustoms, monthDayWeekday }: I18n): WidgetData['days'][number] {
  const { age, phase } = moonOf(day);
  const season = japaneseCustoms ? seasonOf(day) : undefined;
  const plain = (text: string | undefined) => text?.split(' (')[0] ?? ''; // 読み方は省く
  return {
    date: monthDayWeekday(day), year: japaneseCustoms ? japaneseYear(day) ?? '' : '',
    season: plain(season?.term), phase: plain(season?.phase), moon: s.moonPhases[phase], moonAge: age,
  };
}

function answers(items: readonly CalendarItem[], today: CivilDate, settings: Settings, i18n: I18n): readonly string[] {
  const { s } = i18n;
  const textOf = (item: CalendarItem) => {
    const { title, detail } = itemText(item, settings, i18n);
    return item.kind === 'birthday' && item.age !== undefined ? `${title} (${s.birthday}, ${detail})` : `${title} (${detail})`;
  };
  const list = (found: readonly CalendarItem[]) => found.map(textOf).join(s.answerSeparator);
  return Array.from({ length: WIDGET_DAYS }, (_, i) => {
    const left = items.filter(({ date }) => diffDays(today, date) >= i);
    const [next] = left;
    if (!next) return s.answerNothing;
    const sameDay = left.filter(({ date }) => diffDays(next.date, date) === 0);
    const days = diffDays(today, next.date) - i;
    return days === 0 ? s.answerToday(list(sameDay)) : s.answerNext(daysUntilText(days, s), i18n.monthDayWeekday(next.date), list(sameDay));
  });
}
