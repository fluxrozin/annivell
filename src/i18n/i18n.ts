import { japaneseYearMonth, toEpochDay, type CivilDate } from '../domain/date/index.ts';
import { STRINGS, type Strings } from './strings.ts';

export type I18n = Readonly<{
  s: Strings;
  /** 日本の慣習による項目（数え年、長寿のお祝い、季節）を出すか */
  japaneseCustoms: boolean;
  /** 標準の日付選択に渡す言語と地域 */
  locale: string;
  /** 1月5日 (火) */
  monthDayWeekday: (date: CivilDate) => string;
  monthDay: (date: Pick<CivilDate, 'month' | 'day'>) => string;
  /** 1990年1月5日 (金) */
  fullDate: (date: CivilDate) => string;
  /** 金曜日 */
  weekday: (date: CivilDate) => string;
  /** 金 */
  weekdayShort: (date: CivilDate) => string;
  /** 2027年1月 */
  yearMonth: (date: CivilDate) => string;
  year: (year: number) => string;
  /** 平成2年 皐月。日本語で表示しているときだけある */
  japaneseYearMonth: ((date: CivilDate) => string | undefined) | undefined;
}>;

/** deviceLocales は端末の優先順。iOS の設定でこのアプリの言語を選ぶと、それが先頭に来る。日付の並びなど地域ごとの違いは、同じ言語の端末設定があればそれに従う。 */
export function createI18n(deviceLocales: readonly string[]): I18n {
  const language = isLanguage(deviceLocales[0], 'ja') ? 'ja' : 'en';
  const locale = deviceLocales.find((tag) => isLanguage(tag, language)) ?? (language === 'ja' ? 'ja-JP' : 'en-US');
  const s = STRINGS[language];

  const formatter = (options: Intl.DateTimeFormatOptions) => {
    // 日付だけの値を UTC の0時として渡し、UTC で書式化する。端末のタイムゾーンで日がずれない。
    const format = new Intl.DateTimeFormat(locale, { ...options, calendar: 'gregory', timeZone: 'UTC' });
    // 日本語の「1月5日(火)」は、ほかの文言と同じく括弧の前を空ける。
    return (date: CivilDate) => format.format(toEpochDay(date) * 86_400_000).replace(/\s*\(/, ' (');
  };
  const monthDay = formatter({ month: 'short', day: 'numeric' });

  return {
    s,
    japaneseCustoms: language === 'ja',
    locale,
    monthDayWeekday: formatter({ month: 'short', day: 'numeric', weekday: 'short' }),
    monthDay: ({ month, day }) => monthDay({ year: 2000, month, day }), // 2月29日も書式化できるよう閏年を使う
    fullDate: formatter({ year: 'numeric', month: 'short', day: 'numeric', weekday: 'short' }),
    weekday: formatter({ weekday: 'long' }),
    weekdayShort: formatter({ weekday: 'short' }),
    yearMonth: formatter({ year: 'numeric', month: 'long' }),
    year: (year) => (language === 'ja' ? `${year}年` : String(year)),
    japaneseYearMonth: language === 'ja' ? japaneseYearMonth : undefined,
  };
}

function isLanguage(tag: string | undefined, language: string): boolean {
  return tag?.toLowerCase().split('-')[0] === language;
}
