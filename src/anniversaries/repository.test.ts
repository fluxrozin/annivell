import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import { rulesFrom, type AnniversaryContent, type YearRecord } from '../domain/anniversaries/index.ts';
import { civilDate } from '../domain/date/index.ts';
import { createRepository, type Database, type Loaded } from './repository.ts';

const content: AnniversaryContent = {
  title: "架空の'記念日'", note: 'メモ\n2行目', date: civilDate(2015, 11, 20), endDate: civilDate(2020, 1, 1), countLabel: '続いた日', memorial: true,
  countStartMode: 'oneBased', units: { years: true, months: true, weeks: false }, notify: false, photo: 'a.jpg',
  photoFraming: { aspect: 1.5, x: 0.4, y: 0.5, zoom: 2, rotation: -12.5 }, background: 'sky', personIds: ['Z:ABPerson', 'A:ABPerson'], favorite: true, tags: ['家族', '旅行'], ...rulesFrom({ yearly: true, dayInterval: 100, exactDays: [777] }),
};

const EMPTY: Loaded = { events: [], unreadable: [], unreadablePeople: [], people: [], records: [] };

/** 表を、連絡先にない人と記録を加える前の版に戻す */
function undoLatest(db: Database): void {
  for (const column of ['end_date', 'count_label', 'memorial']) db.exec(`ALTER TABLE anniversaries DROP COLUMN ${column}`);
  db.exec('DROP TABLE people');
  db.exec('DROP TABLE yearly_records');
}

function memory(): Database & { raw: DatabaseSync } {
  const raw = new DatabaseSync(':memory:');
  return {
    raw,
    exec: (sql) => raw.exec(sql),
    run: (sql, params) => void raw.prepare(sql).run(...params),
    all: (sql) => raw.prepare(sql).all(),
  };
}

test('保存した内容を、開き直しても同じ形で読める', () => {
  const db = memory();
  const id = createRepository(db).save(content);
  assert.match(id, /^[0-9a-f]{32}$/);
  assert.deepEqual(createRepository(db).load(), { ...EMPTY, events: [{ ...content, id }] });
});

test('編集は同じ記念日を書き換え、作成日時は残す。削除はその1件だけ', () => {
  const db = memory();
  let time = 1;
  const repository = createRepository(db, () => time);
  const id = repository.save(content);
  const other = repository.save({ ...content, title: '別の日' });
  time = 2;
  assert.equal(repository.save({ ...content, title: '変更後' }, id), id);
  assert.deepEqual(repository.load().events.map((e) => e.title).sort(), ['別の日', '変更後'].sort());
  assert.deepEqual({ ...db.raw.prepare('SELECT created_at, updated_at FROM anniversaries WHERE id = ?').get(id) }, { created_at: 1, updated_at: 2 });
  repository.remove(id);
  assert.deepEqual(repository.load().events.map((e) => e.id), [other]);
  const more = [repository.save(content), repository.save(content)];
  repository.remove(more);
  assert.deepEqual(repository.load().events.map((e) => e.id), [other], 'まとめて削除できる');
});

test('まとめて戻すと順番が残り、失敗したら元のまま。入れ替えでは今の記念日が消える', () => {
  const db = memory();
  const repository = createRepository(db, () => 1);
  const kept = repository.save({ ...content, title: '今ある日' });
  const events = ['c', 'a', 'b'].map((c) => ({ ...content, id: c.repeat(32), title: c }));
  assert.throws(() => repository.restore({ events: [...events, { ...content, id: 'd', title: null as unknown as string }], people: [], records: [] }, true));
  assert.deepEqual(repository.load().events.map((e) => e.id), [kept]);
  repository.restore({ events, people: [], records: [] }, false);
  assert.equal(repository.load().events.length, 4);
  repository.restore({ events, people: [], records: [] }, true);
  assert.deepEqual(repository.load(), { ...EMPTY, events });
  assert.equal(db.all('SELECT * FROM anniversary_tags').length, 6);
});

test('読み取れない行は消さずに残し、件数で知らせる', () => {
  const db = memory();
  const repository = createRepository(db);
  repository.save(content);
  const broken: string[] = [];
  const breakRow = (column: string, value: string) => {
    const id = repository.save(content);
    db.raw.prepare(`UPDATE anniversaries SET ${column} = ? WHERE id = ?`).run(value, id);
    broken.push(id);
  };
  breakRow('date', '2026-02-30');
  breakRow('count_start_mode', 'unknown');
  breakRow('milestone_rules', '{');
  breakRow('milestone_rules', '[{"ruleId":"x","kind":"interval","value":0,"enabled":true}]');
  breakRow('recurrence_rules', '[{"ruleId":"x","kind":"interval","value":1,"enabled":true}]');
  // 作成日時が同じ行は id の順に並ぶ
  db.exec('UPDATE anniversaries SET created_at = 1');
  broken.sort();
  const { events, unreadable } = repository.load();
  assert.deepEqual([events.length, unreadable], [1, broken]);
  assert.equal(db.all('SELECT id FROM anniversaries').length, 6);
});

test('ない日付の人とない年の記録は、消さずに残して一覧から外す', () => {
  const db = memory();
  const repository = createRepository(db);
  const person = { familyName: '架空', givenName: '', phoneticFamilyName: '', phoneticGivenName: '', nickname: '', birth: { month: 2, day: 29 } };
  const kept = repository.savePerson(person);
  const broken = repository.savePerson(person);
  db.raw.prepare('UPDATE people SET birth_month = 13 WHERE id = ?').run(broken);
  for (const year of [2020, 2021]) repository.saveRecord({ owner: { kind: 'person', id: kept }, year, note: 'メモ', photo: '', photoFraming: null, takenOn: null });
  db.exec('UPDATE yearly_records SET year = 0 WHERE year = 2021');
  const { people, unreadablePeople, records } = repository.load();
  assert.deepEqual([people.map(({ id }) => id), unreadablePeople, records.map(({ year }) => year)], [[kept], [broken], [2020]]);
  assert.equal(db.all('SELECT id FROM people').length, 2);
});

test('新しい版のアプリが作ったデータは、書き換えずに開くのをやめる', () => {
  const db = memory();
  createRepository(db).save(content);
  db.exec('PRAGMA user_version = 99');
  assert.throws(() => createRepository(db), /newer/);
  assert.equal(db.all('SELECT id FROM anniversaries').length, 1);
});

test('前の版（0.3.0）のデータを、内容を保ったまま引き継ぐ', () => {
  const db = memory();
  db.exec(`CREATE TABLE anniversaries (id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, note TEXT NOT NULL, date TEXT NOT NULL,
    count_kind TEXT NOT NULL, count_start_mode TEXT NOT NULL, display_format TEXT NOT NULL, recurrence_rules TEXT NOT NULL,
    milestone_rules TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`);
  db.run('INSERT INTO anniversaries VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [
    'old', content.title, content.note, '2015-11-20', 'scheduled', content.countStartMode, 'yearsMonthsDays',
    JSON.stringify(content.recurrenceRules), JSON.stringify(content.milestoneRules), 1, 1,
  ]);
  db.exec('PRAGMA user_version = 1');
  assert.deepEqual(createRepository(db).load(), { ...EMPTY, events: [{ ...content, id: 'old', notify: true, photo: '', photoFraming: null, background: null, personIds: [], favorite: false, tags: [], endDate: null, countLabel: '', memorial: false }] });
});

test('前の版の表示形式を、同じ見え方の単位に置き換える', () => {
  const db = memory();
  createRepository(db); // 今の表を作ってから、表示形式の列がある版に戻す
  undoLatest(db);
  for (const column of ['show_years', 'show_months', 'show_weeks', 'photo', 'photo_framing', 'background', 'favorite']) db.exec(`ALTER TABLE anniversaries DROP COLUMN ${column}`);
  db.exec('DROP TABLE anniversary_contacts');
  db.exec('DROP TABLE anniversary_tags');
  db.exec("ALTER TABLE anniversaries ADD COLUMN display_format TEXT NOT NULL DEFAULT 'days'");
  db.exec('PRAGMA user_version = 3');
  for (const format of ['days', 'weeksDays', 'monthsDays', 'yearsMonthsDays', 'years']) {
    db.run(`INSERT INTO anniversaries (id, title, note, date, count_start_mode, recurrence_rules, milestone_rules, created_at, updated_at, display_format)
      VALUES (?, 'x', '', '2020-01-01', 'zeroBased', '[]', '[]', 1, 1, ?)`, [format, format]);
  }
  const shown = createRepository(db).load().events.map(({ id, units: u }) => [id, Number(u.years), Number(u.months), Number(u.weeks)].join());
  assert.deepEqual(shown.sort(), ['days,0,0,0', 'monthsDays,0,1,0', 'weeksDays,0,0,1', 'years,1,0,0', 'yearsMonthsDays,1,1,0']);
});

test('使っている写真に、読み取れない行の分も含める', () => {
  const db = memory();
  const repository = createRepository(db);
  repository.save({ ...content, photo: '' });
  repository.save(content);
  const broken = repository.save({ ...content, photo: 'b.jpg' });
  db.raw.prepare("UPDATE anniversaries SET date = '' WHERE id = ?").run(broken);
  assert.deepEqual([...repository.photos()].sort(), ['a.jpg', 'b.jpg']);
});

test('人物との関連付けは、付け替え・取り外しができ、記念日を消すと残らない', () => {
  const db = memory();
  const repository = createRepository(db);
  const id = repository.save(content);
  const other = repository.save({ ...content, personIds: ['other'] });
  const links = () => db.all('SELECT * FROM anniversary_contacts ORDER BY contact_id').map((row) => ({ ...row }));
  repository.save({ ...content, personIds: ['new'] }, id);
  assert.deepEqual(links(), [{ anniversary_id: id, contact_id: 'new' }, { anniversary_id: other, contact_id: 'other' }]);
  repository.save({ ...content, personIds: [] }, id);
  assert.equal(repository.load().events.find((e) => e.id === id)?.personIds.length, 0);
  repository.remove(other);
  assert.deepEqual(links(), []);
});

test('関連付けを保存できなければ、記念日の変更も元に戻す', () => {
  const db = memory();
  const repository = createRepository(db);
  const id = repository.save(content);
  db.exec("CREATE TRIGGER fail BEFORE INSERT ON anniversary_contacts BEGIN SELECT RAISE(ABORT, 'fail'); END");
  assert.throws(() => repository.save({ ...content, title: '変更後', personIds: ['new'] }, id));
  assert.deepEqual(repository.load().events, [{ ...content, id }]);
});

test('人物との関連付けまでの版から、関連付けを保って引き継ぐ', () => {
  const db = memory();
  const id = createRepository(db).save(content);
  undoLatest(db);
  db.exec('DROP TABLE anniversary_tags');
  db.exec('ALTER TABLE anniversaries DROP COLUMN favorite');
  db.exec('PRAGMA user_version = 7');
  assert.deepEqual(createRepository(db).load().events, [{ ...content, id, favorite: false, tags: [], endDate: null, countLabel: '', memorial: false }]);
});

test('タグは付け替えができ、記念日を消すと残らない', () => {
  const db = memory();
  const repository = createRepository(db);
  const id = repository.save(content);
  repository.save({ ...content, tags: ['旅行', '仕事'] }, id);
  assert.deepEqual([...repository.load().events[0]!.tags].sort(), ['仕事', '旅行'].sort());
  repository.remove(id);
  assert.deepEqual(db.all('SELECT * FROM anniversary_tags'), []);
});

const person = { familyName: '架空', givenName: '花', phoneticFamilyName: 'かくう', phoneticGivenName: 'はな', nickname: 'はなちゃん', birth: { month: 2, day: 29 } };
const record = (kind: 'person' | 'anniversary', id: string, year: number, note: string, photo = ''): YearRecord =>
  ({ owner: { kind, id }, year, note, photo, photoFraming: null, takenOn: photo === '' ? null : civilDate(year, 5, 1) });

test('8番目の版から、記念日と関連付けを保って引き継ぐ', () => {
  const db = memory();
  const id = createRepository(db).save(content);
  undoLatest(db);
  db.exec('PRAGMA user_version = 8');
  assert.deepEqual(createRepository(db).load(), { ...EMPTY, events: [{ ...content, id, endDate: null, countLabel: '', memorial: false }] });
});

test('連絡先にない人を保存し、編集できる。消すと関連付けと記録も消え、記念日は残る', () => {
  const db = memory();
  const repository = createRepository(db);
  const id = repository.savePerson(person);
  assert.match(id, /^local:[0-9a-f]{32}$/);
  repository.savePerson({ ...person, birth: { ...person.birth, year: 2000 } }, id);
  assert.deepEqual(createRepository(db).load().people, [{ ...person, birth: { year: 2000, month: 2, day: 29 }, id }]);
  repository.save({ ...content, personIds: [id, 'other'] });
  repository.saveRecord(record('person', id, 2025, '花束'));
  repository.removePerson(id);
  const { events, people, records } = repository.load();
  assert.deepEqual([events.map((e) => e.personIds), people, records], [[['other']], [], []]);
});

test('人物を付け替えると、関連付けと記録がまとめて移る。重なった年はメモをつなぐ', () => {
  const db = memory();
  const repository = createRepository(db);
  const from = repository.savePerson(person);
  repository.save({ ...content, title: '1', personIds: [from] });
  repository.save({ ...content, title: '2', personIds: [from, 'to'] });
  repository.save({ ...content, title: '3', personIds: ['other'] });
  for (const r of [record('person', from, 2024, '本'), record('person', from, 2025, '花'), record('person', 'to', 2025, '菓子'), record('anniversary', from, 2025, '別')]) repository.saveRecord(r);
  repository.relinkPerson('to', 'to');
  repository.relinkPerson(from, 'to');
  const { events, people, records } = repository.load();
  assert.deepEqual(Object.fromEntries(events.map((e) => [e.title, e.personIds])), { 1: ['to'], 2: ['to'], 3: ['other'] });
  assert.deepEqual(people, []);
  assert.deepEqual(records.map((r) => [r.owner.kind, r.owner.id, r.year, r.note]),
    [['anniversary', from, 2025, '別'], ['person', 'to', 2024, '本'], ['person', 'to', 2025, '菓子 / 花']]);
});

test('記録は1年に1件。年を変えられ、写真は使用中に数え、記念日と一緒に消える', () => {
  const db = memory();
  const repository = createRepository(db);
  const id = repository.save({ ...content, photo: '' });
  repository.saveRecord(record('anniversary', id, 2024, '前'));
  repository.saveRecord(record('anniversary', id, 2024, '後', 'year.jpg'));
  assert.deepEqual(repository.load().records, [record('anniversary', id, 2024, '後', 'year.jpg')]);
  assert.deepEqual(repository.photos(), ['year.jpg']);
  repository.saveRecord(record('anniversary', id, 2023, '移動'), 2024);
  assert.deepEqual(repository.load().records.map((r) => r.year), [2023]);
  repository.saveRecord(record('person', id, 2023, '人物'));
  repository.remove(id);
  assert.deepEqual(repository.load().records.map((r) => r.owner.kind), ['person']);
  repository.removeRecord({ kind: 'person', id }, 2023);
  assert.deepEqual(repository.load().records, []);
});

test('人物と記録も、まとめて戻せる。入れ替えでは前の分が消える', () => {
  const db = memory();
  const repository = createRepository(db);
  repository.savePerson(person);
  repository.saveRecord(record('person', 'x', 2020, '前'));
  const stored = { events: [], people: [{ ...person, id: 'local:a' }], records: [record('person', 'local:a', 2025, '花')] };
  repository.restore(stored, true);
  assert.deepEqual(repository.load(), { ...EMPTY, ...stored });
});
