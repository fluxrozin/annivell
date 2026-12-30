import { toEpochDay, type CivilDate } from '../domain/date/index.ts';
import { STRINGS, type Strings } from './strings.ts';

export const LANGUAGE_MODES = ['system', 'ja', 'en', 'both'] as const;
export type LanguageMode = (typeof LANGUAGE_MODES)[number];

type TextKey = { [K in keyof Strings]: Strings[K] extends string ? K : never }[keyof Strings];

export type I18n = Readonly<{
  s: Strings;
  /** 見出し・項目名用。日英併記モードでは「日本語 English」、それ以外は s と同じ。 */
  label: (key: TextKey) => string;
  /** 1月5日(火) */
  monthDayWeekday: (date: CivilDate) => string;
  monthDay: (date: Pick<CivilDate, 'month' | 'day'>) => string;
  /** 1990年1月5日(金) */
  fullDate: (date: CivilDate) => string;
  /** 2027年1月 */
  yearMonth: (date: CivilDate) => string;
  year: (year: number) => string;
}>;

/** deviceLocales は端末の優先順。日付の並びなど地域ごとの違いは、同じ言語の端末設定があればそれに従う。 */
export function createI18n(mode: LanguageMode, deviceLocales: readonly string[]): I18n {
  const language = mode === 'system' ? (isLanguage(deviceLocales[0], 'ja') ? 'ja' : 'en') : mode === 'en' ? 'en' : 'ja';
  const locale = deviceLocales.find((tag) => isLanguage(tag, language)) ?? (language === 'ja' ? 'ja-JP' : 'en-US');
  const s = STRINGS[language];

  const formatter = (options: Intl.DateTimeFormatOptions) => {
    // 日付だけの値を UTC の0時として渡し、UTC で書式化する。端末のタイムゾーンで日がずれない。
    const format = new Intl.DateTimeFormat(locale, { ...options, calendar: 'gregory', timeZone: 'UTC' });
    return (date: CivilDate) => format.format(toEpochDay(date) * 86_400_000);
  };
  const monthDay = formatter({ month: 'short', day: 'numeric' });

  return {
    s,
    label: (key) => (mode === 'both' && STRINGS.ja[key] !== STRINGS.en[key] ? `${STRINGS.ja[key]} ${STRINGS.en[key]}` : s[key]),
    monthDayWeekday: formatter({ month: 'short', day: 'numeric', weekday: 'short' }),
    monthDay: ({ month, day }) => monthDay({ year: 2000, month, day }), // 2月29日も書式化できるよう閏年を使う
    fullDate: formatter({ year: 'numeric', month: 'short', day: 'numeric', weekday: 'short' }),
    yearMonth: formatter({ year: 'numeric', month: 'long' }),
    year: (year) => (language === 'ja' ? `${year}年` : String(year)),
  };
}

function isLanguage(tag: string | undefined, language: string): boolean {
  return tag?.toLowerCase().split('-')[0] === language;
}
