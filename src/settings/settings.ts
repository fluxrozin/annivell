import { ACCENTS, type Accent } from '../domain/accent.ts';
import type { LeapDayPolicy } from '../domain/date/index.ts';
import { LEAD_DAYS, type LeadDays } from '../domain/notifications/index.ts';
import { YEAR_KINDS, type SortOrder, type YearKind } from '../domain/people/index.ts';
import { DATE_RANGES, type DateRange } from '../domain/range.ts';

export const APPEARANCES = ['system', 'light', 'dark'] as const;
export type Appearance = (typeof APPEARANCES)[number];

export const ANNIVERSARY_VIEWS = ['elapsed', 'upcoming'] as const;
export type AnniversaryView = (typeof ANNIVERSARY_VIEWS)[number];

/** 選んだ日を「1,0」のように並べたもの。選んでいなければ空文字。 */
export type LeadDaysChoice = string;

export const leadDaysOf = (choice: LeadDaysChoice): readonly LeadDays[] =>
  LEAD_DAYS.filter((lead) => choice.split(',').includes(String(lead)));

export function toggleLeadDays(choice: LeadDaysChoice, lead: LeadDays, on: boolean): LeadDaysChoice {
  const chosen = new Set(leadDaysOf(choice));
  if (on) chosen.add(lead);
  else chosen.delete(lead);
  return LEAD_DAYS.filter((d) => chosen.has(d)).join(',');
}

export type Settings = Readonly<{
  appearance: Appearance;
  accentColor: Accent;
  showContactPhotos: boolean;
  /** 誕生日と生年月日の一覧の上に、連絡先のリストのタブを出す */
  showContactLists: boolean;
  /** ニックネームの登録があれば、氏名の代わりに出す */
  preferNickname: boolean;
  /** ここから11個は、人物の画面に出す項目。和暦、数え年、長寿のお祝い、季節は日本語で表示しているときだけ */
  showJapaneseYear: boolean;
  showTraditionalAge: boolean;
  showNextMilestone: boolean;
  showLongevity: boolean;
  showBirthstone: boolean;
  showSeason: boolean;
  showMoon: boolean;
  showZodiac: boolean;
  showChineseZodiac: boolean;
  showDaysSinceBirth: boolean;
  showContactMethods: boolean;
  /** 命日にした記念日に、次の年回忌を出す。日本語で表示しているときだけ */
  showMemorialServices: boolean;
  leapDayPolicy: LeapDayPolicy;
  birthdayRange: DateRange;
  birthdayOrder: SortOrder;
  birthdateOrder: SortOrder;
  /** 生年月日の一覧を年と年度のどちらでまとめるか。年度は日本語で表示しているときだけ */
  birthdateYearKind: YearKind;
  anniversaryView: AnniversaryView;
  /** asc は経過日数の少ない順 (日付の新しい順) */
  elapsedOrder: SortOrder;
  upcomingRange: DateRange;
  upcomingOrder: SortOrder;
  notifyBirthdays: boolean;
  birthdayLeadDays: LeadDaysChoice;
  notifyAnniversaries: boolean;
  anniversaryLeadDays: LeadDaysChoice;
  /** 生まれて10,000日、長寿のお祝い、10周年など、数を絞った節目 */
  notifyMilestones: boolean;
  /** 通知に、名前、題名、年齢を書かない */
  hideNamesInNotices: boolean;
  /** ここから10個は、記念画像に載せる項目。和暦と季節は日本語で表示しているときだけ */
  cardTitle: boolean;
  cardNames: boolean;
  cardCount: boolean;
  /** 人物のお祝いの画像に載せる年齢 */
  cardAge: boolean;
  cardDate: boolean;
  cardJapaneseYear: boolean;
  cardAgeThen: boolean;
  cardAgeNow: boolean;
  cardSeason: boolean;
  cardMoon: boolean;
  /** ウィジェットに誕生日と記念日を渡すか。名前を写すので、選んだときだけ */
  widgetPeople: boolean;
  widgetEvents: boolean;
  /** ロック画面のウィジェットに、名前と題名を出さない */
  hideNamesOnLock: boolean;
  /** 知らせる時刻。0時からの分 */
  notifyMinutes: number;
}>;

const LEAD_DAYS_CHOICES = ['1,0', '', '7', '1', '0', '7,1', '7,0', '7,1,0'] as const;
const ORDERS = ['asc', 'desc'] as const;

/** 項目ごとの、受け付ける値の一覧。先頭が既定値。 */
const ALLOWED: { readonly [K in keyof Settings]: readonly [Settings[K], ...Settings[K][]] } = {
  appearance: APPEARANCES,
  accentColor: ACCENTS,
  showContactPhotos: [true, false],
  showContactLists: [true, false],
  preferNickname: [false, true],
  showJapaneseYear: [true, false],
  showTraditionalAge: [true, false],
  showNextMilestone: [true, false],
  showLongevity: [true, false],
  showBirthstone: [true, false],
  showSeason: [true, false],
  showMoon: [true, false],
  showZodiac: [true, false],
  showChineseZodiac: [true, false],
  showDaysSinceBirth: [true, false],
  showContactMethods: [true, false],
  showMemorialServices: [true, false],
  leapDayPolicy: ['feb28', 'mar1'],
  birthdayRange: ['year', ...DATE_RANGES],
  birthdayOrder: ORDERS,
  birthdateOrder: ORDERS,
  birthdateYearKind: YEAR_KINDS,
  anniversaryView: ANNIVERSARY_VIEWS,
  elapsedOrder: ['desc', 'asc'],
  upcomingRange: ['year', ...DATE_RANGES],
  upcomingOrder: ORDERS,
  notifyBirthdays: [false, true],
  birthdayLeadDays: LEAD_DAYS_CHOICES,
  notifyAnniversaries: [false, true],
  anniversaryLeadDays: LEAD_DAYS_CHOICES,
  notifyMilestones: [false, true],
  hideNamesInNotices: [false, true],
  cardTitle: [true, false],
  cardNames: [true, false],
  cardCount: [true, false],
  cardAge: [true, false],
  cardDate: [true, false],
  cardJapaneseYear: [false, true],
  cardAgeThen: [false, true],
  cardAgeNow: [false, true],
  cardSeason: [false, true],
  cardMoon: [false, true],
  widgetPeople: [false, true],
  widgetEvents: [false, true],
  hideNamesOnLock: [true, false],
  notifyMinutes: [9 * 60, ...Array.from({ length: 24 * 60 }, (_, minutes) => minutes)],
};

/** 保存された内容を読む。壊れている項目や知らない値は、その項目だけ既定値に戻す。 */
export function parseSettings(json: string | null): Settings {
  let saved: Record<string, unknown> = {};
  try {
    const value: unknown = json === null ? {} : JSON.parse(json);
    // 前の版では、お祝いの画像の年齢も cardCount で決めていた。
    if (typeof value === 'object' && value !== null) saved = { cardAge: (value as Record<string, unknown>)['cardCount'], ...value };
  } catch {
    // 読めない内容は既定値で置き換える
  }
  return Object.fromEntries(
    Object.entries(ALLOWED).map(([key, allowed]) =>
      [key, (allowed as readonly unknown[]).includes(saved[key]) ? saved[key] : allowed[0]]),
  ) as Settings;
}

/** 人に関わる通知を使っているか。人ごとの「通知する」を出すかを決める。 */
export const notifiesPeople = (settings: Settings): boolean => settings.notifyBirthdays || settings.notifyMilestones;
/** 記念日に関わる通知を使っているか */
export const notifiesEvents = (settings: Settings): boolean => settings.notifyAnniversaries || settings.notifyMilestones;
/** ウィジェットに、日ごとに変わる内容を渡しているか */
export const usesWidgets = (settings: Settings): boolean => settings.widgetPeople || settings.widgetEvents;
export const anyNotice = (settings: Settings): boolean => notifiesPeople(settings) || notifiesEvents(settings);
