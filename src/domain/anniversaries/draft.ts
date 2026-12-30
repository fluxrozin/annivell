import { isValidCivilDate, type CivilDate } from '../date/index.ts';
import {
  DEFAULT_TARGETS, defaultCountKind, rulesFrom, targetsOf, type AnniversaryContent, type CountKind,
} from './anniversary.ts';

/** 編集中の内容。数値の欄は、入力途中も含めて文字のまま持つ。 */
export type Draft = Readonly<{
  title: string;
  note: string;
  date: CivilDate;
  countKind: CountKind;
  countStartMode: AnniversaryContent['countStartMode'];
  displayFormat: AnniversaryContent['displayFormat'];
  yearly: boolean;
  dayInterval: string;
  exactDays: string;
  notify: boolean;
}>;

const targetFields = (kind: CountKind) => {
  const { yearly, dayInterval, exactDays } = DEFAULT_TARGETS[kind];
  return { yearly, dayInterval: dayInterval?.toString() ?? '', exactDays: exactDays.join(', ') };
};

export function newDraft(today: CivilDate): Draft {
  const countKind = defaultCountKind(today, today);
  return {
    title: '', note: '', date: today, countKind, countStartMode: 'zeroBased', displayFormat: 'days', notify: true,
    ...targetFields(countKind),
  };
}

export function draftOf(event: AnniversaryContent): Draft {
  const { title, note, date, countKind, countStartMode, displayFormat, notify } = event;
  const { yearly, dayInterval, exactDays } = targetsOf(event);
  return {
    title, note, date, countKind, countStartMode, displayFormat, notify,
    yearly, dayInterval: dayInterval?.toString() ?? '', exactDays: exactDays.join(', '),
  };
}

/** 区分を変える。節目が前の区分の初期値のままなら、新しい区分の初期値に入れ替える。 */
export function withKind(draft: Draft, countKind: CountKind): Draft {
  const before = targetFields(draft.countKind);
  const untouched = draft.yearly === before.yearly
    && draft.dayInterval === before.dayInterval && draft.exactDays === before.exactDays;
  return { ...draft, countKind, ...(untouched ? targetFields(countKind) : {}) };
}

const MAX_DAYS = 3_652_059; // 0001-01-01 から 9999-12-31 まで

function parseDays(text: string): number | undefined {
  const digits = text.normalize('NFKC').trim();
  const value = /^\d{1,7}$/.test(digits) ? Number(digits) : 0;
  return value >= 1 && value <= MAX_DAYS ? value : undefined;
}

export type DraftError = 'title' | 'date' | 'dayInterval' | 'exactDays';

/** 保存できる内容に直す。直せない欄があれば、その名前を返す。 */
export function parseDraft(draft: Draft): { content: AnniversaryContent } | { errors: readonly DraftError[] } {
  const errors: DraftError[] = [];
  const title = draft.title.trim();
  if (title === '') errors.push('title');
  if (!isValidCivilDate(draft.date)) errors.push('date');

  const dayInterval = draft.dayInterval.trim() === '' ? undefined : parseDays(draft.dayInterval);
  if (draft.dayInterval.trim() !== '' && dayInterval === undefined) errors.push('dayInterval');

  const exact = draft.exactDays.split(/[\s,，、]+/).filter(Boolean).map(parseDays);
  const exactDays = exact.filter((d) => d !== undefined);
  if (exactDays.length !== exact.length) errors.push('exactDays');

  if (errors.length > 0) return { errors };
  const { date, countKind, countStartMode, displayFormat, notify, yearly } = draft;
  return {
    content: {
      title, note: draft.note.trim(), date, countKind, countStartMode, displayFormat, notify,
      ...rulesFrom({ yearly, dayInterval, exactDays }),
    },
  };
}
