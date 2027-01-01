import { formatDate, isMilestoneRule, isRecurrenceRule, parseDate } from '../anniversaries/repository.ts';
import { COUNT_START_MODES, normalizeTags, RECORD_KINDS, sameRecord, type Anniversary, type YearRecord } from '../domain/anniversaries/index.ts';
import { compareDates, isValidBirthDate, type BirthDate, type CivilDate } from '../domain/date/index.ts';
import { isLocalPerson, type LocalPerson } from '../domain/people/index.ts';
import { parseBackground } from '../domain/photo/background.ts';
import { parseFraming } from '../domain/photo/framing.ts';
import { parseSettings, type Settings } from '../settings/settings.ts';

/** 形を変えたら増やし、古い版も読めるようにする。項目を足すだけなら、読めないときの値を決めて増やさない。 */
/** 2: 連絡先にない人、1年ごとの記録、複数の人物、終了日などを加えた。1の記念日は personId に1人だけを持つ。 */
export const FORMAT_VERSION = 2;
export const DATA_FILE = 'hitokoyomi.json';
const APP = 'hitokoyomi';
/** 改名する前の Annivell で作ったバックアップも読む。中身の形は同じで、名前だけが違う。 */
export const OLD_DATA_FILE = 'annivell.json';
const OLD_APP = 'annivell';

export type MarkedPeople = Readonly<{
  favorite: readonly string[];
  hidden: readonly string[];
  muted: readonly string[];
  /** 成長の節目を出す人と、厄年を男性・女性の年齢で出す人。1.0 より前の版2のバックアップにはない */
  growth: readonly string[];
  unluckyMen: readonly string[];
  unluckyWomen: readonly string[];
  /** 自分。空文字なら選んでいない */
  self: string;
}>;

export type Backup = Readonly<{
  createdAt: Date;
  /** 選んだ記念日だけを渡すためのもの。設定などは入っていないので、置き換えには使えない */
  selection: boolean;
  anniversaries: readonly Anniversary[];
  /** アプリで追加した、連絡先にない人。名前と誕生日も入る */
  localPeople: readonly LocalPerson[];
  records: readonly YearRecord[];
  settings: Settings;
  /** ID だけ。連絡先の名前などは入れない */
  people: MarkedPeople;
}>;

/**
 * notBackup: ほかのファイル、newer: 新しいアプリで作ったもの、broken: 壊れている、
 * locked: パスフレーズが要る、passphrase: パスフレーズが違うか、壊れている
 */
export type BackupProblem = 'notBackup' | 'newer' | 'broken' | 'locked' | 'passphrase';

export class BackupError extends Error {
  readonly problem: BackupProblem;
  constructor(problem: BackupProblem) {
    super(`Backup problem: ${problem}`);
    this.problem = problem;
  }
}

export function formatBackup({ createdAt, selection, anniversaries, localPeople, records, settings, people }: Backup): string {
  return JSON.stringify({
    app: APP, version: FORMAT_VERSION, createdAt: createdAt.toISOString(), selection,
    anniversaries: anniversaries.map((event) => ({ ...event, date: formatDate(event.date), endDate: event.endDate && formatDate(event.endDate) })),
    localPeople,
    records: records.map((record) => ({ ...record, takenOn: record.takenOn && formatDate(record.takenOn) })),
    settings, people,
  }, null, 2);
}

export function parseBackup(json: string): Backup {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new BackupError('broken');
  }
  if (!isRecord(value) || (value['app'] !== APP && value['app'] !== OLD_APP)) throw new BackupError('notBackup');
  const version = value['version'];
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) throw new BackupError('broken');
  if (version > FORMAT_VERSION) throw new BackupError('newer');
  const createdAt = new Date(String(value['createdAt']));
  const events = value['anniversaries'];
  if (Number.isNaN(createdAt.getTime()) || !Array.isArray(events) || !isRecord(value['settings'])) throw new BackupError('broken');
  const anniversaries = events.map(parseAnniversary);
  if (new Set(anniversaries.map((e) => e.id)).size !== anniversaries.length) throw new BackupError('broken');
  const localPeople = list(value['localPeople']).map(parseLocalPerson);
  const records = list(value['records']).map(parseYearRecord);
  if (new Set(localPeople.map((p) => p.id)).size !== localPeople.length) throw new BackupError('broken');
  if (records.some((record, i) => records.findIndex((r) => sameRecord(r, record)) !== i)) throw new BackupError('broken');
  const people = isRecord(value['people']) ? value['people'] : {};
  return {
    createdAt, selection: value['selection'] === true, anniversaries, localPeople, records,
    settings: parseSettings(JSON.stringify(value['settings'])),
    people: {
      favorite: strings(people['favorite']), hidden: strings(people['hidden']), muted: strings(people['muted']),
      growth: strings(people['growth']), unluckyMen: strings(people['unluckyMen']), unluckyWomen: strings(people['unluckyWomen']),
      self: typeof people['self'] === 'string' ? people['self'] : '',
    },
  };
}

/** 一部だけ戻すと気づきにくいので、読めない記念日が1件でもあれば、全体を壊れているとみなす。 */
function parseAnniversary(value: unknown): Anniversary {
  if (!isRecord(value)) throw new BackupError('broken');
  const { id, title, note, photo, units, recurrenceRules, milestoneRules, personId } = value;
  const date = parseDate(value['date']);
  const endDate = parseOptionalDate(value['endDate']);
  const countStartMode = COUNT_START_MODES.find((mode) => mode === value['countStartMode']);
  if (
    typeof id !== 'string' || !/^[0-9a-f]{32}$/.test(id) || typeof title !== 'string' || typeof note !== 'string'
    || typeof photo !== 'string' || !isPhotoName(photo) || !date || (endDate && compareDates(endDate, date) < 0) || !countStartMode || !isRecord(units)
    || !Array.isArray(recurrenceRules) || !recurrenceRules.every(isRecurrenceRule)
    || !Array.isArray(milestoneRules) || !milestoneRules.every(isMilestoneRule)
  ) throw new BackupError('broken');
  return {
    id, title, note, date, endDate, countStartMode, recurrenceRules, milestoneRules, photo,
    units: { years: units['years'] === true, months: units['months'] === true, weeks: units['weeks'] === true },
    photoFraming: value['photoFraming'] ? parseFraming(JSON.stringify(value['photoFraming'])) : null,
    background: parseBackground(value['background']),
    notify: value['notify'] !== false,
    personIds: typeof personId === 'string' && personId !== '' ? [personId] : [...new Set(strings(value['personIds']))],
    countLabel: typeof value['countLabel'] === 'string' ? value['countLabel'] : '',
    memorial: value['memorial'] === true,
    favorite: value['favorite'] === true,
    tags: normalizeTags(strings(value['tags'])),
  };
}

function parseLocalPerson(value: unknown): LocalPerson {
  if (!isRecord(value) || !isRecord(value['birth'])) throw new BackupError('broken');
  const { id, familyName, givenName, phoneticFamilyName, phoneticGivenName, nickname } = value;
  const { year, month, day } = value['birth'];
  const isNumber = (n: unknown): n is number => typeof n === 'number';
  if (
    typeof id !== 'string' || !isLocalPerson(id) || typeof familyName !== 'string' || typeof givenName !== 'string'
    || typeof phoneticFamilyName !== 'string' || typeof phoneticGivenName !== 'string' || typeof nickname !== 'string'
    || !(year === undefined || isNumber(year)) || !isNumber(month) || !isNumber(day)
  ) throw new BackupError('broken');
  const birth: BirthDate = { ...(year === undefined ? {} : { year }), month, day };
  if (!isValidBirthDate(birth)) throw new BackupError('broken');
  return { id, familyName, givenName, phoneticFamilyName, phoneticGivenName, nickname, birth };
}

function parseYearRecord(value: unknown): YearRecord {
  if (!isRecord(value) || !isRecord(value['owner'])) throw new BackupError('broken');
  const { id } = value['owner'];
  const kind = RECORD_KINDS.find((k) => k === (value['owner'] as Record<string, unknown>)['kind']);
  const { year, note, photo } = value;
  if (
    !kind || typeof id !== 'string' || typeof year !== 'number' || !Number.isInteger(year) || year < 1 || year > 9999
    || typeof note !== 'string' || typeof photo !== 'string' || !isPhotoName(photo)
  ) throw new BackupError('broken');
  return {
    owner: { kind, id }, year, note, photo,
    photoFraming: value['photoFraming'] ? parseFraming(JSON.stringify(value['photoFraming'])) : null,
    takenOn: parseOptionalDate(value['takenOn']),
  };
}

/** なければ null。あるのに日付として読めなければ、壊れているとみなす。 */
function parseOptionalDate(value: unknown): CivilDate | null {
  if (value === undefined || value === null) return null;
  const date = parseDate(value);
  if (!date) throw new BackupError('broken');
  return date;
}

/** 前の版にはない項目なので、なければ空とみなす。 */
function list(value: unknown): readonly unknown[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new BackupError('broken');
  return value;
}

/** 写真のフォルダーの外を指す名前や、一覧用の小さい写真と重なる名前は受け付けない。 */
const isPhotoName = (name: string): boolean => name === '' || (/^[0-9A-Za-z-]+\.jpg$/.test(name) && !name.startsWith('small-'));
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const strings = (value: unknown): readonly string[] => (Array.isArray(value) ? value.filter((v) => typeof v === 'string') : []);
