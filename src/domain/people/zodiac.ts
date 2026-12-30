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

const TEXT_STYLE = '\uFE0E'; // 絵文字ではなく、文字と同じ色の記号で表示させる
const SYMBOLS: Record<ZodiacSign, string> = {
  aries: '\u2648', taurus: '\u2649', gemini: '\u264A', cancer: '\u264B', leo: '\u264C', virgo: '\u264D',
  libra: '\u264E', scorpio: '\u264F', sagittarius: '\u2650', capricorn: '\u2651', aquarius: '\u2652', pisces: '\u2653',
};

export function zodiacSymbol(sign: ZodiacSign): string {
  return SYMBOLS[sign] + TEXT_STYLE;
}

export const CHINESE_ZODIAC = [
  'rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'goat', 'monkey', 'rooster', 'dog', 'boar',
] as const;
export type ChineseZodiac = (typeof CHINESE_ZODIAC)[number];

/** 西暦の1月1日で切り替える。旧正月や立春は基準にしない。 */
export function chineseZodiac(year: number): ChineseZodiac {
  return CHINESE_ZODIAC[(((year - 4) % 12) + 12) % 12]!;
}
