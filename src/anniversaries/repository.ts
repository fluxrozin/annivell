import { COUNT_START_MODES, normalizeTags, type Anniversary, type AnniversaryContent } from '../domain/anniversaries/index.ts';
import { isValidCivilDate, type CivilDate, type MilestoneRule, type RecurrenceRule } from '../domain/date/index.ts';
import { parseBackground } from '../domain/photo/background.ts';
import { parseFraming } from '../domain/photo/framing.ts';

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
  'ALTER TABLE anniversaries DROP COLUMN count_kind', // 種類の区別をやめ、日付と節目だけで決める
  // 5択だった表示形式を、年・月・週の組み合わせにする
  `ALTER TABLE anniversaries ADD COLUMN show_years INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE anniversaries ADD COLUMN show_months INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE anniversaries ADD COLUMN show_weeks INTEGER NOT NULL DEFAULT 0;
   UPDATE anniversaries SET
     show_years = display_format IN ('yearsMonthsDays', 'years'),
     show_months = display_format IN ('yearsMonthsDays', 'monthsDays'),
     show_weeks = display_format = 'weeksDays';
   ALTER TABLE anniversaries DROP COLUMN display_format;
   ALTER TABLE anniversaries ADD COLUMN photo TEXT NOT NULL DEFAULT ''`,
  "ALTER TABLE anniversaries ADD COLUMN photo_framing TEXT NOT NULL DEFAULT ''",
  "ALTER TABLE anniversaries ADD COLUMN background TEXT NOT NULL DEFAULT ''",
  // 記念日と人物の関連付け。今は1件に1人まで。連絡先の名前などは写さず、ID だけを持つ
  `CREATE TABLE anniversary_contacts (
     anniversary_id TEXT NOT NULL,
     contact_id TEXT NOT NULL,
     PRIMARY KEY (anniversary_id, contact_id)
   )`,
  `ALTER TABLE anniversaries ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0;
   CREATE TABLE anniversary_tags (
     anniversary_id TEXT NOT NULL,
     name TEXT NOT NULL,
     PRIMARY KEY (anniversary_id, name)
   )`,
];

export type Loaded = Readonly<{
  events: readonly Anniversary[];
  /** 内容を読み取れなかった件数。消さずに残し、件数だけを知らせる。 */
  unreadableCount: number;
}>;

export type AnniversaryRepository = Readonly<{
  load: () => Loaded;
  /** 使っている写真。内容を読み取れない行の分も含む。 */
  photos: () => readonly string[];
  /** id がなければ新しく作る。保存後の id を返す。 */
  save: (content: AnniversaryContent, id?: string) => string;
  /** 複数なら、1件でも失敗したらすべて元のまま */
  remove: (ids: string | readonly string[]) => void;
  /** まとめて書き込む。1件でも失敗したら、すべて元のまま。replaceAll なら、今ある記念日をすべて消してから入れる。 */
  restore: (events: readonly Anniversary[], replaceAll: boolean) => void;
}>;

export function createRepository(db: Database, now: () => number = Date.now): AnniversaryRepository {
  migrate(db);
  const write = (id: string, content: AnniversaryContent, time: number) => {
    db.run(
      `INSERT INTO anniversaries (id, title, note, date, count_start_mode, show_years, show_months, show_weeks,
         recurrence_rules, milestone_rules, notify, photo, photo_framing, background, favorite, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET
         title = excluded.title, note = excluded.note, date = excluded.date,
         count_start_mode = excluded.count_start_mode,
         show_years = excluded.show_years, show_months = excluded.show_months, show_weeks = excluded.show_weeks,
         recurrence_rules = excluded.recurrence_rules, milestone_rules = excluded.milestone_rules,
         notify = excluded.notify, photo = excluded.photo, photo_framing = excluded.photo_framing,
         background = excluded.background, favorite = excluded.favorite,
         updated_at = excluded.updated_at`,
      [
        id, content.title, content.note, formatDate(content.date), content.countStartMode,
        Number(content.units.years), Number(content.units.months), Number(content.units.weeks),
        JSON.stringify(content.recurrenceRules), JSON.stringify(content.milestoneRules),
        Number(content.notify), content.photo, content.photoFraming ? JSON.stringify(content.photoFraming) : '',
        content.background ?? '', Number(content.favorite), time, time,
      ],
    );
    db.run('DELETE FROM anniversary_contacts WHERE anniversary_id = ?', [id]);
    if (content.personId !== '') db.run('INSERT INTO anniversary_contacts (anniversary_id, contact_id) VALUES (?, ?)', [id, content.personId]);
    db.run('DELETE FROM anniversary_tags WHERE anniversary_id = ?', [id]);
    for (const tag of content.tags) db.run('INSERT INTO anniversary_tags (anniversary_id, name) VALUES (?, ?)', [id, tag]);
  };
  return {
    load() {
      const rows = db.all(`SELECT *, (SELECT contact_id FROM anniversary_contacts WHERE anniversary_id = anniversaries.id LIMIT 1) AS contact_id
        FROM anniversaries ORDER BY created_at, id`);
      const tags = new Map<unknown, string[]>();
      for (const { anniversary_id: id, name } of db.all('SELECT anniversary_id, name FROM anniversary_tags')) {
        tags.set(id, [...(tags.get(id) ?? []), String(name)]);
      }
      const events = rows.map((row) => toAnniversary(row, normalizeTags(tags.get(row['id']) ?? []))).filter((e) => e !== undefined);
      return { events, unreadableCount: rows.length - events.length };
    },
    photos: () => db.all("SELECT photo FROM anniversaries WHERE photo <> ''").map((row) => String(row['photo'])),
    save(content, id = newId(db)) {
      const time = now();
      transaction(db, () => write(id, content, time));
      return id;
    },
    remove(ids) {
      transaction(db, () => {
        for (const id of typeof ids === 'string' ? [ids] : ids) {
          db.run('DELETE FROM anniversary_contacts WHERE anniversary_id = ?', [id]);
          db.run('DELETE FROM anniversary_tags WHERE anniversary_id = ?', [id]);
          db.run('DELETE FROM anniversaries WHERE id = ?', [id]);
        }
      });
    },
    restore(events, replaceAll) {
      const time = now();
      transaction(db, () => {
        if (replaceAll) for (const table of ['anniversary_contacts', 'anniversary_tags', 'anniversaries']) db.run(`DELETE FROM ${table}`, []);
        events.forEach(({ id, ...content }, i) => write(id, content, time + i)); // 作成順に並べるので、順番が残るようにずらす
      });
    },
  };
}

function migrate(db: Database): void {
  const version = Number(db.all('PRAGMA user_version')[0]?.['user_version']);
  if (version > MIGRATIONS.length) throw new Error(`Database version ${version} is newer than this app supports`);
  MIGRATIONS.slice(version).forEach((sql, i) => {
    transaction(db, () => {
      db.exec(sql);
      db.exec(`PRAGMA user_version = ${version + i + 1}`);
    });
  });
}

/** 途中で失敗したら、すべて元に戻す。 */
function transaction(db: Database, action: () => void): void {
  db.exec('BEGIN');
  try {
    action();
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function newId(db: Database): string {
  return String(db.all('SELECT lower(hex(randomblob(16))) AS id')[0]?.['id']);
}

export function formatDate({ year, month, day }: CivilDate): string {
  const pad = (value: number, length: number) => String(value).padStart(length, '0');
  return `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`;
}

export function parseDate(text: unknown): CivilDate | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text));
  if (!match) return undefined;
  const date = { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
  return isValidCivilDate(date) ? date : undefined;
}

function toAnniversary(row: Record<string, unknown>, tags: readonly string[]): Anniversary | undefined {
  const { id, title, note, photo } = row;
  const date = parseDate(row['date']);
  const countStartMode = COUNT_START_MODES.find((v) => v === row['count_start_mode']);
  const recurrenceRules = parseRules(row['recurrence_rules'], isRecurrenceRule);
  const milestoneRules = parseRules(row['milestone_rules'], isMilestoneRule);
  if (
    typeof id !== 'string' || typeof title !== 'string' || typeof note !== 'string' || typeof photo !== 'string'
    || !date || !countStartMode || !recurrenceRules || !milestoneRules
  ) return undefined;
  return {
    id, title, note, date, countStartMode, recurrenceRules, milestoneRules, photo,
    units: { years: row['show_years'] !== 0, months: row['show_months'] !== 0, weeks: row['show_weeks'] !== 0 },
    photoFraming: parseFraming(row['photo_framing']),
    background: parseBackground(row['background']),
    notify: row['notify'] !== 0,
    personId: typeof row['contact_id'] === 'string' ? row['contact_id'] : '',
    favorite: row['favorite'] !== 0,
    tags,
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

export function isMilestoneRule(value: unknown): value is MilestoneRule {
  if (typeof value !== 'object' || value === null) return false;
  const rule = value as Record<string, unknown>;
  return typeof rule['ruleId'] === 'string' && (rule['kind'] === 'interval' || rule['kind'] === 'exact')
    && Number.isSafeInteger(rule['value']) && Number(rule['value']) > 0 && typeof rule['enabled'] === 'boolean';
}

export function isRecurrenceRule(value: unknown): value is RecurrenceRule {
  return isMilestoneRule(value) && ['month', 'year'].includes((value as Partial<RecurrenceRule>).unit ?? '');
}
