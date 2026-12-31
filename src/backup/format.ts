import { formatDate, isMilestoneRule, isRecurrenceRule, parseDate } from '../anniversaries/repository.ts';
import { COUNT_START_MODES, normalizeTags, type Anniversary } from '../domain/anniversaries/index.ts';
import { parseBackground } from '../domain/photo/background.ts';
import { parseFraming } from '../domain/photo/framing.ts';
import { parseSettings, type Settings } from '../settings/settings.ts';

/** 形を変えたら増やし、古い版も読めるようにする。項目を足すだけなら、読めないときの値を決めて増やさない。 */
export const FORMAT_VERSION = 1;
export const DATA_FILE = 'annivell.json';

export type MarkedPeople = Readonly<{ favorite: readonly string[]; hidden: readonly string[]; muted: readonly string[] }>;

export type Backup = Readonly<{
  createdAt: Date;
  anniversaries: readonly Anniversary[];
  settings: Settings;
  /** 連絡先の ID だけ。名前などは入れない */
  people: MarkedPeople;
}>;

/** notBackup: ほかのファイル、newer: 新しいアプリで作ったもの、broken: 壊れている */
export type BackupProblem = 'notBackup' | 'newer' | 'broken';

export class BackupError extends Error {
  readonly problem: BackupProblem;
  constructor(problem: BackupProblem) {
    super(`Backup problem: ${problem}`);
    this.problem = problem;
  }
}

export function formatBackup({ createdAt, anniversaries, settings, people }: Backup): string {
  return JSON.stringify({
    app: 'annivell', version: FORMAT_VERSION, createdAt: createdAt.toISOString(),
    anniversaries: anniversaries.map((event) => ({ ...event, date: formatDate(event.date) })),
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
  if (!isRecord(value) || value['app'] !== 'annivell') throw new BackupError('notBackup');
  const version = value['version'];
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) throw new BackupError('broken');
  if (version > FORMAT_VERSION) throw new BackupError('newer');
  const createdAt = new Date(String(value['createdAt']));
  const events = value['anniversaries'];
  if (Number.isNaN(createdAt.getTime()) || !Array.isArray(events) || !isRecord(value['settings'])) throw new BackupError('broken');
  const anniversaries = events.map(parseAnniversary);
  if (new Set(anniversaries.map((e) => e.id)).size !== anniversaries.length) throw new BackupError('broken');
  const people = isRecord(value['people']) ? value['people'] : {};
  return {
    createdAt, anniversaries,
    settings: parseSettings(JSON.stringify(value['settings'])),
    people: { favorite: strings(people['favorite']), hidden: strings(people['hidden']), muted: strings(people['muted']) },
  };
}

/** 一部だけ戻すと気づきにくいので、読めない記念日が1件でもあれば、全体を壊れているとみなす。 */
function parseAnniversary(value: unknown): Anniversary {
  if (!isRecord(value)) throw new BackupError('broken');
  const { id, title, note, photo, units, recurrenceRules, milestoneRules, personId } = value;
  const date = parseDate(value['date']);
  const countStartMode = COUNT_START_MODES.find((mode) => mode === value['countStartMode']);
  if (
    typeof id !== 'string' || !/^[0-9a-f]{32}$/.test(id) || typeof title !== 'string' || typeof note !== 'string'
    || typeof photo !== 'string' || !isPhotoName(photo) || !date || !countStartMode || !isRecord(units)
    || !Array.isArray(recurrenceRules) || !recurrenceRules.every(isRecurrenceRule)
    || !Array.isArray(milestoneRules) || !milestoneRules.every(isMilestoneRule)
  ) throw new BackupError('broken');
  return {
    id, title, note, date, countStartMode, recurrenceRules, milestoneRules, photo,
    units: { years: units['years'] === true, months: units['months'] === true, weeks: units['weeks'] === true },
    photoFraming: value['photoFraming'] ? parseFraming(JSON.stringify(value['photoFraming'])) : null,
    background: parseBackground(value['background']),
    notify: value['notify'] !== false,
    personId: typeof personId === 'string' ? personId : '',
    favorite: value['favorite'] === true,
    tags: normalizeTags(strings(value['tags'])),
  };
}

/** 写真のフォルダーの外を指す名前や、一覧用の小さい写真と重なる名前は受け付けない。 */
const isPhotoName = (name: string): boolean => name === '' || (/^[0-9A-Za-z-]+\.jpg$/.test(name) && !name.startsWith('small-'));
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const strings = (value: unknown): readonly string[] => (Array.isArray(value) ? value.filter((v) => typeof v === 'string') : []);
