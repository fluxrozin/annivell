import type { BirthDate } from '../date/index.ts';

export const ZODIAC_SIGNS = [
  'capricorn', 'aquarius', 'pisces', 'aries', 'taurus', 'gemini',
  'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius',
] as const;
export type ZodiacSign = (typeof ZODIAC_SIGNS)[number];

/** 1月から順に、その月の後半の星座が始まる日。一般的な月日の区切りで、出生時刻や年ごとの差は考慮しない。 */
const SIGN_START_DAYS = [20, 19, 21, 20, 21, 22, 23, 23, 23, 24, 23, 22];

export function zodiacSign({ month, day }: BirthDate): ZodiacSign {
  const index = day >= SIGN_START_DAYS[month - 1]! ? month : month - 1;
  return ZODIAC_SIGNS[index % 12]!;
}

export const CHINESE_ZODIAC = [
  'rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'goat', 'monkey', 'rooster', 'dog', 'boar',
] as const;
export type ChineseZodiac = (typeof CHINESE_ZODIAC)[number];

/** 西暦の1月1日で切り替える。旧正月や立春は基準にしない。 */
export function chineseZodiac(year: number): ChineseZodiac {
  return CHINESE_ZODIAC[(((year - 4) % 12) + 12) % 12]!;
}
