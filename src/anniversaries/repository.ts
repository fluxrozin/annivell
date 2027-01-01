import {
  COUNT_START_MODES, normalizeTags, RECORD_KINDS, type Anniversary, type AnniversaryContent, type RecordOwner, type YearRecord,
} from '../domain/anniversaries/index.ts';
import { isValidBirthDate, isValidCivilDate, type BirthDate, type CivilDate, type MilestoneRule, type RecurrenceRule } from '../domain/date/index.ts';
import { LOCAL_PERSON_PREFIX, type LocalPerson, type LocalPersonContent } from '../domain/people/index.ts';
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
  // 記念日と人物の関連付け。連絡先の名前などは写さず、ID だけを持つ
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
  // 連絡先にない人（birth_year は、生年不明なら0）と、記念日や人物の1年ごとの記録
  `ALTER TABLE anniversaries ADD COLUMN end_date TEXT NOT NULL DEFAULT '';
   ALTER TABLE anniversaries ADD COLUMN count_label TEXT NOT NULL DEFAULT '';
   ALTER TABLE anniversaries ADD COLUMN memorial INTEGER NOT NULL DEFAULT 0;
   CREATE TABLE people (
     id TEXT PRIMARY KEY NOT NULL,
     family_name TEXT NOT NULL,
     given_name TEXT NOT NULL,
     phonetic_family_name TEXT NOT NULL,
     phonetic_given_name TEXT NOT NULL,
     nickname TEXT NOT NULL,
     birth_year INTEGER NOT NULL,
     birth_month INTEGER NOT NULL,
     birth_day INTEGER NOT NULL
   );
   CREATE TABLE yearly_records (
     owner_kind TEXT NOT NULL,
     owner_id TEXT NOT NULL,
     year INTEGER NOT NULL,
     note TEXT NOT NULL,
     photo TEXT NOT NULL,
     photo_framing TEXT NOT NULL,
     taken_on TEXT NOT NULL,
     PRIMARY KEY (owner_kind, owner_id, year)
   )`,
];

/** データベースに入れる内容のすべて */
export type Stored = Readonly<{
  events: readonly Anniversary[];
  /** 連絡先にない人 */
  people: readonly LocalPerson[];
  records: readonly YearRecord[];
}>;

export type Loaded = Stored & Readonly<{
  /** 内容を読み取れなかった記念日の id。消さずに残し、件数だけを知らせる。 */
  unreadable: readonly string[];
  /** 誕生日を読み取れなかった、連絡先にない人の id。同じように残す。 */
  unreadablePeople: readonly string[];
}>;

export type AnniversaryRepository = Readonly<{
  load: () => Loaded;
  /** 使っている写真。内容を読み取れない行の分も含む。 */
  photos: () => readonly string[];
  /** id がなければ新しく作る。保存後の id を返す。 */
  save: (content: AnniversaryContent, id?: string) => string;
  /** 複数なら、1件でも失敗したらすべて元のまま */
  remove: (ids: string | readonly string[]) => void;
  /** id がなければ新しく作る。保存後の id を返す。 */
  savePerson: (content: LocalPersonContent, id?: string) => string;
  /** 記念日との関連付けと記録も消す。記念日は残す */
  removePerson: (id: string) => void;
  /** from の関連付けと記録を to に移す。同じ年の記録が両方にあれば、メモをつなぐ。from が手入力の人物なら消す */
  relinkPerson: (from: string, to: string) => void;
  /** 同じ年の記録があれば置き換える。年を変えたときは、前の年を previousYear で渡す */
  saveRecord: (record: YearRecord, previousYear?: number) => void;
  removeRecord: (owner: RecordOwner, year: number) => void;
  /** まとめて書き込む。1件でも失敗したら、すべて元のまま。replaceAll なら、今ある内容をすべて消してから入れる。 */
  restore: (content: Stored, replaceAll: boolean) => void;
}>;

export function createRepository(db: Database, now: () => number = Date.now): AnniversaryRepository {
  migrate(db);
  const write = (id: string, content: AnniversaryContent, time: number) => {
    db.run(
      `INSERT INTO anniversaries (id, title, note, date, count_start_mode, show_years, show_months, show_weeks,
         recurrence_rules, milestone_rules, notify, photo, photo_framing, background, favorite,
         end_date, count_label, memorial, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET
         title = excluded.title, note = excluded.note, date = excluded.date,
         count_start_mode = excluded.count_start_mode,
         show_years = excluded.show_years, show_months = excluded.show_months, show_weeks = excluded.show_weeks,
         recurrence_rules = excluded.recurrence_rules, milestone_rules = excluded.milestone_rules,
         notify = excluded.notify, photo = excluded.photo, photo_framing = excluded.photo_framing,
         background = excluded.background, favorite = excluded.favorite,
         end_date = excluded.end_date, count_label = excluded.count_label, memorial = excluded.memorial,
         updated_at = excluded.updated_at`,
      [
        id, content.title, content.note, formatDate(content.date), content.countStartMode,
        Number(content.units.years), Number(content.units.months), Number(content.units.weeks),
        JSON.stringify(content.recurrenceRules), JSON.stringify(content.milestoneRules),
        Number(content.notify), content.photo, content.photoFraming ? JSON.stringify(content.photoFraming) : '',
        content.background ?? '', Number(content.favorite),
        content.endDate ? formatDate(content.endDate) : '', content.countLabel, Number(content.memorial), time, time,
      ],
    );
    db.run('DELETE FROM anniversary_contacts WHERE anniversary_id = ?', [id]);
    for (const person of new Set(content.personIds)) db.run('INSERT INTO anniversary_contacts (anniversary_id, contact_id) VALUES (?, ?)', [id, person]);
    db.run('DELETE FROM anniversary_tags WHERE anniversary_id = ?', [id]);
    for (const tag of content.tags) db.run('INSERT INTO anniversary_tags (anniversary_id, name) VALUES (?, ?)', [id, tag]);
  };
  const writePerson = ({ id, familyName, givenName, phoneticFamilyName, phoneticGivenName, nickname, birth }: LocalPerson) => db.run(
    `INSERT INTO people (id, family_name, given_name, phonetic_family_name, phonetic_given_name, nickname, birth_year, birth_month, birth_day)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (id) DO UPDATE SET family_name = excluded.family_name, given_name = excluded.given_name,
       phonetic_family_name = excluded.phonetic_family_name, phonetic_given_name = excluded.phonetic_given_name, nickname = excluded.nickname,
       birth_year = excluded.birth_year, birth_month = excluded.birth_month, birth_day = excluded.birth_day`,
    [id, familyName, givenName, phoneticFamilyName, phoneticGivenName, nickname, birth.year ?? 0, birth.month, birth.day],
  );
  const writeRecord = ({ owner, year, note, photo, photoFraming, takenOn }: YearRecord) => db.run(
    `INSERT OR REPLACE INTO yearly_records (owner_kind, owner_id, year, note, photo, photo_framing, taken_on) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [owner.kind, owner.id, year, note, photo, photoFraming ? JSON.stringify(photoFraming) : '', takenOn ? formatDate(takenOn) : ''],
  );
  const deleteRecord = (owner: RecordOwner, year: number) =>
    db.run('DELETE FROM yearly_records WHERE owner_kind = ? AND owner_id = ? AND year = ?', [owner.kind, owner.id, year]);
  const deleteRecords = (owner: RecordOwner) => db.run('DELETE FROM yearly_records WHERE owner_kind = ? AND owner_id = ?', [owner.kind, owner.id]);
  return {
    load() {
      const rows = db.all('SELECT * FROM anniversaries ORDER BY created_at, id');
      const tags = valuesById(db.all('SELECT anniversary_id AS id, name AS value FROM anniversary_tags'));
      const linked = valuesById(db.all('SELECT anniversary_id AS id, contact_id AS value FROM anniversary_contacts ORDER BY rowid'));
      const events: Anniversary[] = [];
      const unreadable: string[] = [];
      for (const row of rows) {
        const event = toAnniversary(row, normalizeTags(tags.get(row['id']) ?? []), linked.get(row['id']) ?? []);
        if (event) events.push(event);
        else unreadable.push(String(row['id']));
      }
      const people: LocalPerson[] = [];
      const unreadablePeople: string[] = [];
      for (const row of db.all('SELECT * FROM people ORDER BY rowid')) {
        const person = toLocalPerson(row);
        if (person) people.push(person);
        else unreadablePeople.push(String(row['id']));
      }
      return {
        events, unreadable, people, unreadablePeople,
        records: db.all('SELECT * FROM yearly_records ORDER BY owner_kind, owner_id, year').map(toRecord).filter((r) => r !== undefined),
      };
    },
    photos: () => db.all("SELECT photo FROM anniversaries WHERE photo <> '' UNION SELECT photo FROM yearly_records WHERE photo <> ''").map((row) => String(row['photo'])),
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
          deleteRecords({ kind: 'anniversary', id });
          db.run('DELETE FROM anniversaries WHERE id = ?', [id]);
        }
      });
    },
    savePerson(content, id = LOCAL_PERSON_PREFIX + newId(db)) {
      transaction(db, () => writePerson({ ...content, id }));
      return id;
    },
    removePerson(id) {
      transaction(db, () => {
        db.run('DELETE FROM anniversary_contacts WHERE contact_id = ?', [id]);
        deleteRecords({ kind: 'person', id });
        db.run('DELETE FROM people WHERE id = ?', [id]);
      });
    },
    relinkPerson(from, to) {
      if (from === to) return;
      transaction(db, () => {
        db.run('INSERT OR IGNORE INTO anniversary_contacts (anniversary_id, contact_id) SELECT anniversary_id, ? FROM anniversary_contacts WHERE contact_id = ?', [to, from]);
        db.run('DELETE FROM anniversary_contacts WHERE contact_id = ?', [from]);
        db.run(`UPDATE yearly_records AS kept SET note = kept.note || ' / ' || moved.note FROM yearly_records AS moved
          WHERE kept.owner_kind = 'person' AND kept.owner_id = ? AND moved.owner_kind = 'person' AND moved.owner_id = ? AND moved.year = kept.year`, [to, from]);
        db.run("UPDATE OR IGNORE yearly_records SET owner_id = ? WHERE owner_kind = 'person' AND owner_id = ?", [to, from]);
        deleteRecords({ kind: 'person', id: from });
        db.run('DELETE FROM people WHERE id = ?', [from]);
      });
    },
    saveRecord(record, previousYear = record.year) {
      transaction(db, () => {
        if (previousYear !== record.year) deleteRecord(record.owner, previousYear);
        writeRecord(record);
      });
    },
    removeRecord: (owner, year) => transaction(db, () => deleteRecord(owner, year)),
    restore({ events, people, records }, replaceAll) {
      const time = now();
      transaction(db, () => {
        if (replaceAll) for (const table of TABLES) db.run(`DELETE FROM ${table}`, []);
        events.forEach(({ id, ...content }, i) => write(id, content, time + i)); // 作成順に並べるので、順番が残るようにずらす
        people.forEach(writePerson);
        records.forEach(writeRecord);
      });
    },
  };
}

const TABLES = ['anniversary_contacts', 'anniversary_tags', 'yearly_records', 'people', 'anniversaries'];

function valuesById(rows: readonly Record<string, unknown>[]): ReadonlyMap<unknown, readonly string[]> {
  const values = new Map<unknown, string[]>();
  for (const { id, value } of rows) values.set(id, [...(values.get(id) ?? []), String(value)]);
  return values;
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

/** ない日付のまま渡すと、計算するすべての画面で例外になるので、ここで外す。 */
function toLocalPerson(row: Record<string, unknown>): LocalPerson | undefined {
  const year = Number(row['birth_year']);
  const birth: BirthDate = { ...(year === 0 ? {} : { year }), month: Number(row['birth_month']), day: Number(row['birth_day']) };
  return isValidBirthDate(birth) ? {
    id: String(row['id']), familyName: String(row['family_name']), givenName: String(row['given_name']),
    phoneticFamilyName: String(row['phonetic_family_name']), phoneticGivenName: String(row['phonetic_given_name']), nickname: String(row['nickname']), birth,
  } : undefined;
}

function toRecord(row: Record<string, unknown>): YearRecord | undefined {
  const kind = RECORD_KINDS.find((k) => k === row['owner_kind']);
  const year = Number(row['year']);
  if (!kind || !Number.isInteger(year) || year < 1 || year > 9999) return undefined;
  return {
    owner: { kind, id: String(row['owner_id']) }, year, note: String(row['note']), photo: String(row['photo']),
    photoFraming: parseFraming(row['photo_framing']), takenOn: parseDate(row['taken_on']) ?? null,
  };
}

function toAnniversary(row: Record<string, unknown>, tags: readonly string[], personIds: readonly string[]): Anniversary | undefined {
  const { id, title, note, photo } = row;
  const date = parseDate(row['date']);
  const endDate = row['end_date'] === '' ? null : parseDate(row['end_date']);
  const countStartMode = COUNT_START_MODES.find((v) => v === row['count_start_mode']);
  const recurrenceRules = parseRules(row['recurrence_rules'], isRecurrenceRule);
  const milestoneRules = parseRules(row['milestone_rules'], isMilestoneRule);
  if (
    typeof id !== 'string' || typeof title !== 'string' || typeof note !== 'string' || typeof photo !== 'string'
    || !date || endDate === undefined || !countStartMode || !recurrenceRules || !milestoneRules
  ) return undefined;
  return {
    id, title, note, date, endDate, countStartMode, recurrenceRules, milestoneRules, photo, personIds,
    countLabel: String(row['count_label']),
    memorial: row['memorial'] !== 0,
    units: { years: row['show_years'] !== 0, months: row['show_months'] !== 0, weeks: row['show_weeks'] !== 0 },
    photoFraming: parseFraming(row['photo_framing']),
    background: parseBackground(row['background']),
    notify: row['notify'] !== 0,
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
