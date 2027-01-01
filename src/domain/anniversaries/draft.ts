import { compareDates, isValidCivilDate, type CivilDate } from '../date/index.ts';
import { defaultTargets, rulesFrom, targetsOf, type AnniversaryContent, type TargetChoice } from './anniversary.ts';
import { normalizeTags, parseTags } from './tags.ts';

/** 編集中の内容。数値の欄は、入力途中も含めて文字のまま持つ。 */
export type Draft = Readonly<{
  title: string;
  note: string;
  date: CivilDate;
  endDate: CivilDate | null;
  countLabel: string;
  memorial: boolean;
  countStartMode: AnniversaryContent['countStartMode'];
  years: boolean;
  months: boolean;
  weeks: boolean;
  yearly: boolean;
  monthly: boolean;
  dayInterval: string;
  exactDays: string;
  notify: boolean;
  photo: string;
  photoFraming: AnniversaryContent['photoFraming'];
  background: AnniversaryContent['background'];
  personIds: readonly string[];
  favorite: boolean;
  /** 足した順。保存するときに名前順へ直す */
  tags: readonly string[];
  /** 入力途中の新しいタグ。足す操作をせずに保存しても、タグとして残す */
  newTag: string;
}>;

const targetFields = ({ yearly, monthly = false, dayInterval, exactDays }: TargetChoice) =>
  ({ yearly, monthly, dayInterval: dayInterval?.toString() ?? '', exactDays: exactDays.join(', ') });

export function newDraft(today: CivilDate): Draft {
  return {
    title: '', note: '', date: today, countStartMode: 'zeroBased', notify: true, photo: '', photoFraming: null, background: null, personIds: [],
    endDate: null, countLabel: '', memorial: false,
    favorite: false, tags: [], newTag: '',
    years: false, months: false, weeks: false,
    ...targetFields(defaultTargets(today, today)),
  };
}

export function draftOf(event: AnniversaryContent): Draft {
  const { title, note, date, endDate, countLabel, memorial, countStartMode, units, notify, photo, photoFraming, background, personIds, favorite, tags } = event;
  return {
    title, note, date, endDate, countLabel, memorial, countStartMode, ...units, notify, photo, photoFraming, background, personIds, favorite, tags, newTag: '',
    ...targetFields(targetsOf(event)),
  };
}

/** 新規登録で日付を変える。節目が前の日付の初期値のままなら、新しい日付の初期値に合わせる。 */
export function withNewDate(draft: Draft, date: CivilDate, today: CivilDate): Draft {
  const before = targetFields(defaultTargets(draft.date, today));
  const untouched = draft.yearly === before.yearly && draft.monthly === before.monthly
    && draft.dayInterval === before.dayInterval && draft.exactDays === before.exactDays;
  return { ...draft, date, ...(untouched ? targetFields(defaultTargets(date, today)) : {}) };
}

const MAX_DAYS = 3_652_059; // 0001-01-01 から 9999-12-31 まで

function parseDays(text: string): number | undefined {
  const digits = text.normalize('NFKC').trim();
  const value = /^\d{1,7}$/.test(digits) ? Number(digits) : 0;
  return value >= 1 && value <= MAX_DAYS ? value : undefined;
}

/** 「1,234」「10,000」。区切りごとに読むと1日と234日になるので、桁区切りとみなす。「100,200」は2つの日数と読む */
const GROUPED = /^[1-9]\d?,\d{3}$/;

/** 「好きな日数」の欄を、区切りごとに読む。読めないものは undefined。 */
export const parseExactDays = (text: string): readonly (number | undefined)[] => text.normalize('NFKC').split(/[,、]*[\s、]+|,+$/)
  .flatMap((part) => (GROUPED.test(part) ? [part.replace(',', '')] : part.split(','))).filter(Boolean).map(parseDays);

export type DraftError = 'title' | 'date' | 'endDate' | 'dayInterval' | 'exactDays';

/** 保存できる内容に直す。直せない欄があれば、その名前を返す。 */
export function parseDraft(draft: Draft): { content: AnniversaryContent } | { errors: readonly DraftError[] } {
  const errors: DraftError[] = [];
  const title = draft.title.trim();
  if (title === '') errors.push('title');
  if (!isValidCivilDate(draft.date)) errors.push('date');
  if (draft.endDate && compareDates(draft.endDate, draft.date) < 0) errors.push('endDate');

  const dayInterval = draft.dayInterval.trim() === '' ? undefined : parseDays(draft.dayInterval);
  if (draft.dayInterval.trim() !== '' && dayInterval === undefined) errors.push('dayInterval');

  const exact = parseExactDays(draft.exactDays);
  const exactDays = exact.filter((d) => d !== undefined);
  if (exactDays.length !== exact.length) errors.push('exactDays');

  if (errors.length > 0) return { errors };
  const {
    date, endDate, memorial, countStartMode, years, months, weeks, notify, photo, photoFraming, background, personIds, favorite, tags, yearly, monthly,
  } = draft;
  return {
    content: {
      title, note: draft.note.trim(), date, endDate, countLabel: draft.countLabel.trim(), memorial, countStartMode,
      units: { years, months, weeks }, notify, photo, photoFraming, background, personIds,
      favorite, tags: normalizeTags([...tags, ...parseTags(draft.newTag, tags)]),
      ...rulesFrom({ yearly, monthly, dayInterval, exactDays }),
    },
  };
}
