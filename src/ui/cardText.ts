import type { Anniversary } from '../domain/anniversaries/index.ts';
import { compareDates, japaneseYear, moonOf, seasonOf, type BirthDate, type CivilDate } from '../domain/date/index.ts';
import { ageOn, type Occasion } from '../domain/insights/index.ts';
import type { I18n } from '../i18n/i18n.ts';
import type { Settings } from '../settings/settings.ts';
import { captionOf } from './anniversaryText.ts';
import type { Caption } from './PhotoCaption.tsx';

/** 記念画像に載せる人物 */
export type CardPerson = Readonly<{ name: string; birth: BirthDate | undefined }>;

/** 記念日の記念画像の文。day は、日数と今の年齢を数える日。 */
export function eventCard(event: Anniversary, people: readonly CardPerson[], day: CivilDate, settings: Settings, i18n: I18n): Caption {
  const { title, count, period } = captionOf(event, day, settings.leapDayPolicy, i18n);
  const ages = people.flatMap(({ name, birth }) => {
    const text = birth && agesText(event, birth, day, settings, i18n);
    return text ? [settings.cardNames ? `${name} ${text}` : text] : [];
  });
  return {
    title: settings.cardTitle ? title : '',
    count: settings.cardCount ? count : '',
    period: settings.cardDate ? period : '',
    details: [ages.join(' · '), almanac(event.date, settings, i18n)].filter((line) => line !== ''),
    ...moonPart(event.date, settings, i18n),
  };
}

function agesText({ date, memorial }: Anniversary, birth: BirthDate, day: CivilDate, settings: Settings, { s }: I18n): string | undefined {
  const age = (on: CivilDate) => ageOn(birth, on, settings.leapDayPolicy);
  const text = (value: number | 'unborn') => (value === 'unborn' ? s.beforeBirth : s.ageYears(value));
  const then = settings.cardAgeThen ? age(date) : undefined;
  // 亡くなった人の今の年齢は数えない。これから来る日なら、その日の年齢だけにする。
  const now = settings.cardAgeNow && !memorial && compareDates(date, day) < 0 ? age(day) : undefined;
  if (then === undefined) return now === undefined || now === 'unborn' ? undefined : s.currentlyAged(now);
  if (now !== undefined) return `${text(then)} → ${text(now)}`;
  return then === 'unborn' || compareDates(date, day) >= 0 ? text(then) : s.agedThen(then);
}

/** 人物の記念画像の文 */
export function occasionCard(occasion: Occasion, name: string, settings: Settings, i18n: I18n): Caption {
  const { s } = i18n;
  const { date } = occasion;
  const age = settings.cardCount && occasion.kind !== 'days' && occasion.age !== undefined ? s.ageYears(occasion.age) : undefined;
  const [count, label] = occasion.kind === 'days' ? [s.daysFromBirth(occasion.days), undefined]
    : occasion.kind === 'longevity' ? [occasion.name, age]
      : age === undefined ? [s.birthday, undefined] : [age, s.birthday];
  return {
    title: settings.cardNames ? name : '',
    count,
    period: [label, settings.cardDate && i18n.fullDate(date)].filter(Boolean).join(' · '),
    details: [almanac(date, settings, i18n)].filter((line) => line !== ''),
    ...moonPart(date, settings, i18n),
  };
}

/** 「平成27年 · 小雪」。日付を隠していれば、和暦も出さない。 */
function almanac(date: CivilDate, settings: Settings, { japaneseCustoms }: I18n): string {
  if (!japaneseCustoms) return '';
  return [
    settings.cardDate && settings.cardJapaneseYear && japaneseYear(date),
    // 読み方は省く。
    settings.cardSeason && seasonOf(date).term.split(' (')[0],
  ].filter(Boolean).join(' · ');
}

function moonPart(date: CivilDate, settings: Settings, { s }: I18n): Pick<Caption, 'moon'> {
  if (!settings.cardMoon) return {};
  const { age, phase } = moonOf(date);
  return { moon: { age, name: s.moonPhases[phase] } };
}
