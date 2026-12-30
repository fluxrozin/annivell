import { COUNT_KINDS, COUNT_START_MODES, DISPLAY_FORMATS, type Anniversary, type AnniversaryContent } from '../domain/anniversaries/index.ts';
import { isValidCivilDate, type CivilDate, type MilestoneRule, type RecurrenceRule } from '../domain/date/index.ts';

/** 保存に使う SQLite の操作だけを抜き出したもの。端末では expo-sqlite、テストでは node:sqlite を渡す。 */
export type Database = Readonly<{
  exec: (sql: string) => void;
  run: (sql: string, params: (string | number)[]) => void;
  all: (sql: string) => Record<string, unknown>[];
}>;

/** 1つずつ順に適用する。公開済みの項目は書き換えず、末尾に足すこと。 */
const MIGRATIONS = [
  `CREATE TABLE anniversaries (
     id TEXT PRIMARY KEY NOT NULL,
     title TEXT NOT NULL,
     note TEXT NOT NULL,
     date TEXT NOT NULL,
     count_kind TEXT NOT NULL,
     count_start_mode TEXT NOT NULL,
     display_format TEXT NOT NULL,
     recurrence_rules TEXT NOT NULL,
     milestone_rules TEXT NOT NULL,
     created_at INTEGER NOT NULL,
     updated_at INTEGER NOT NULL
   )`,
  'ALTER TABLE anniversaries ADD COLUMN notify INTEGER NOT NULL DEFAULT 1',
];

export type Loaded = Readonly<{
  events: readonly Anniversary[];
  /** 内容を読み取れなかった件数。消さずに残し、件数だけを知らせる。 */
  unreadableCount: number;
}>;

export type AnniversaryRepository = Readonly<{
  load: () => Loaded;
  /** id がなければ新しく作る。保存後の id を返す。 */
  save: (content: AnniversaryContent, id?: string) => string;
  remove: (id: string) => void;
}>;

export function createRepository(db: Database, now: () => number = Date.now): AnniversaryRepository {
  migrate(db);
  return {
    load() {
      const rows = db.all('SELECT * FROM anniversaries ORDER BY created_at, id');
      const events = rows.map(toAnniversary).filter((e) => e !== undefined);
      return { events, unreadableCount: rows.length - events.length };
    },
    save(content, id = newId(db)) {
      const time = now();
      db.run(
        `INSERT INTO anniversaries (id, title, note, date, count_kind, count_start_mode, display_format,
           recurrence_rules, milestone_rules, notify, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET
           title = excluded.title, note = excluded.note, date = excluded.date, count_kind = excluded.count_kind,
           count_start_mode = excluded.count_start_mode, display_format = excluded.display_format,
           recurrence_rules = excluded.recurrence_rules, milestone_rules = excluded.milestone_rules,
           notify = excluded.notify,
           updated_at = excluded.updated_at`,
        [
          id, content.title, content.note, formatDate(content.date), content.countKind, content.countStartMode,
          content.displayFormat, JSON.stringify(content.recurrenceRules), JSON.stringify(content.milestoneRules),
          content.notify ? 1 : 0, time, time,
        ],
      );
      return id;
    },
    remove(id) {
      db.run('DELETE FROM anniversaries WHERE id = ?', [id]);
    },
  };
}

function migrate(db: Database): void {
  const version = Number(db.all('PRAGMA user_version')[0]?.['user_version']);
  if (version > MIGRATIONS.length) throw new Error(`Database version ${version} is newer than this app supports`);
  MIGRATIONS.slice(version).forEach((sql, i) => {
    db.exec('BEGIN');
    try {
      db.exec(sql);
      db.exec(`PRAGMA user_version = ${version + i + 1}`);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  });
}

function newId(db: Database): string {
  return String(db.all('SELECT lower(hex(randomblob(16))) AS id')[0]?.['id']);
}

function formatDate({ year, month, day }: CivilDate): string {
  const pad = (value: number, length: number) => String(value).padStart(length, '0');
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

function parseDate(text: unknown): CivilDate | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text));
  if (!match) return undefined;
  const date = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  return isValidCivilDate(date) ? date : undefined;
}

function toAnniversary(row: Record<string, unknown>): Anniversary | undefined {
  const { id, title, note } = row;
  const date = parseDate(row['date']);
  const countKind = COUNT_KINDS.find((v) => v === row['count_kind']);
  const countStartMode = COUNT_START_MODES.find((v) => v === row['count_start_mode']);
  const displayFormat = DISPLAY_FORMATS.find((v) => v === row['display_format']);
  const recurrenceRules = parseRules(row['recurrence_rules'], isRecurrenceRule);
  const milestoneRules = parseRules(row['milestone_rules'], isRule);
  if (
    typeof id !== 'string' || typeof title !== 'string' || typeof note !== 'string' || !date
    || !countKind || !countStartMode || !displayFormat || !recurrenceRules || !milestoneRules
  ) return undefined;
  return {
    id, title, note, date, countKind, countStartMode, displayFormat, recurrenceRules, milestoneRules,
    notify: row['notify'] !== 0,
  };
}

function parseRules<T>(json: unknown, isValid: (value: unknown) => value is T): readonly T[] | undefined {
  try {
    const value: unknown = JSON.parse(String(json));
    return Array.isArray(value) && value.every(isValid) ? value : undefined;
  } catch {
    return undefined;
  }
}

function isRule(value: unknown): value is MilestoneRule {
  if (typeof value !== 'object' || value === null) return false;
  const rule = value as Record<string, unknown>;
  return typeof rule['ruleId'] === 'string' && (rule['kind'] === 'interval' || rule['kind'] === 'exact')
    && Number.isSafeInteger(rule['value']) && Number(rule['value']) > 0 && typeof rule['enabled'] === 'boolean';
}

function isRecurrenceRule(value: unknown): value is RecurrenceRule {
  return isRule(value) && ['month', 'year'].includes((value as Partial<RecurrenceRule>).unit ?? '');
}
