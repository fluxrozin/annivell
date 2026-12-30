import type { LeapDayPolicy } from '../domain/date/index.ts';
import type { SortOrder } from '../domain/people/index.ts';
import { DATE_RANGES, type DateRange } from '../domain/range.ts';
import { LANGUAGE_MODES, type LanguageMode } from '../i18n/i18n.ts';

export const APPEARANCES = ['system', 'light', 'dark'] as const;
export type Appearance = (typeof APPEARANCES)[number];

export const ANNIVERSARY_VIEWS = ['elapsed', 'upcoming'] as const;
export type AnniversaryView = (typeof ANNIVERSARY_VIEWS)[number];

export type Settings = Readonly<{
  languageMode: LanguageMode;
  appearance: Appearance;
  showContactPhotos: boolean;
  leapDayPolicy: LeapDayPolicy;
  birthdayRange: DateRange;
  birthdayOrder: SortOrder;
  birthdateOrder: SortOrder;
  anniversaryView: AnniversaryView;
  /** asc は経過日数の少ない順 */
  elapsedOrder: SortOrder;
  upcomingRange: DateRange;
  upcomingOrder: SortOrder;
}>;

const ORDERS = ['asc', 'desc'] as const;

/** 項目ごとの、受け付ける値の一覧。先頭が既定値。 */
const ALLOWED: { readonly [K in keyof Settings]: readonly [Settings[K], ...Settings[K][]] } = {
  languageMode: LANGUAGE_MODES,
  appearance: APPEARANCES,
  showContactPhotos: [true, false],
  leapDayPolicy: ['feb28', 'mar1'],
  birthdayRange: ['year', ...DATE_RANGES],
  birthdayOrder: ORDERS,
  birthdateOrder: ORDERS,
  anniversaryView: ANNIVERSARY_VIEWS,
  elapsedOrder: ['desc', 'asc'],
  upcomingRange: ['year', ...DATE_RANGES],
  upcomingOrder: ORDERS,
};

/** 保存された内容を読む。壊れている項目や知らない値は、その項目だけ既定値に戻す。 */
export function parseSettings(json: string | null): Settings {
  let saved: Record<string, unknown> = {};
  try {
    const value: unknown = json === null ? {} : JSON.parse(json);
    if (typeof value === 'object' && value !== null) saved = value as Record<string, unknown>;
  } catch {
    // 読めない内容は既定値で置き換える
  }
  return Object.fromEntries(
    Object.entries(ALLOWED).map(([key, allowed]) =>
      [key, (allowed as readonly unknown[]).includes(saved[key]) ? saved[key] : allowed[0]]),
  ) as Settings;
}
