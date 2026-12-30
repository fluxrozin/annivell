import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import { rulesFrom, type AnniversaryContent } from '../domain/anniversaries/index.ts';
import { civilDate } from '../domain/date/index.ts';
import { createRepository, type Database } from './repository.ts';

const content: AnniversaryContent = {
  title: "架空の'記念日'", note: 'メモ\n2行目', date: civilDate(2015, 11, 20),
  countStartMode: 'oneBased', units: { years: true, months: true, weeks: false }, notify: false, photo: 'a.jpg',
  photoFraming: { aspect: 1.5, x: 0.4, y: 0.5, zoom: 2, rotation: -12.5 }, background: 'sky', ...rulesFrom({ yearly: true, dayInterval: 100, exactDays: [777] }),
};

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
  assert.deepEqual(createRepository(db).load(), { events: [{ ...content, id }], unreadableCount: 0 });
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
});

test('読み取れない行は消さずに残し、件数で知らせる', () => {
  const db = memory();
  const repository = createRepository(db);
  repository.save(content);
  const breakRow = (column: string, value: string) => {
    const id = repository.save(content);
    db.raw.prepare(`UPDATE anniversaries SET ${column} = ? WHERE id = ?`).run(value, id);
  };
  breakRow('date', '2026-02-30');
  breakRow('count_start_mode', 'unknown');
  breakRow('milestone_rules', '{');
  breakRow('milestone_rules', '[{"ruleId":"x","kind":"interval","value":0,"enabled":true}]');
  breakRow('recurrence_rules', '[{"ruleId":"x","kind":"interval","value":1,"enabled":true}]');
  const { events, unreadableCount } = repository.load();
  assert.deepEqual([events.length, unreadableCount], [1, 5]);
  assert.equal(db.all('SELECT id FROM anniversaries').length, 6);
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
  assert.deepEqual(createRepository(db).load(), { events: [{ ...content, id: 'old', notify: true, photo: '', photoFraming: null, background: null }], unreadableCount: 0 });
});

test('前の版の表示形式を、同じ見え方の単位に置き換える', () => {
  const db = memory();
  createRepository(db); // 今の表を作ってから、表示形式の列がある版に戻す
  for (const column of ['show_years', 'show_months', 'show_weeks', 'photo', 'photo_framing', 'background']) db.exec(`ALTER TABLE anniversaries DROP COLUMN ${column}`);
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
