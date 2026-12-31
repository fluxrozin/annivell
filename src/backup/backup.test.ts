import assert from 'node:assert/strict';
import { test } from 'node:test';

import { rulesFrom, type Anniversary } from '../domain/anniversaries/index.ts';
import { civilDate } from '../domain/date/index.ts';
import { parseSettings } from '../settings/settings.ts';
import { BackupError, formatBackup, parseBackup, type Backup } from './format.ts';
import { crc32, readEntry, readZip, writeZip, type ZipReader } from './zip.ts';

const text = (value: string) => new TextEncoder().encode(value);

async function zip(files: Record<string, Uint8Array>): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  const sources = Object.entries(files).map(([name, data]) => ({ name, read: async () => data }));
  await writeZip(sources, new Date(2026, 11, 31, 9, 30), async (bytes) => void chunks.push(bytes.slice()));
  return new Uint8Array(Buffer.concat(chunks));
}

const reader = (bytes: Uint8Array): ZipReader => ({
  size: bytes.length, read: async (offset, length) => bytes.slice(offset, offset + length),
});

test('検査値は、長さや位置によらず ZIP の規格どおりになる', () => {
  assert.equal(crc32(text('123456789')), 0xcbf43926);
  assert.equal(crc32(text('x123456789').subarray(1)), 0xcbf43926);
  assert.equal(crc32(new Uint8Array()), 0);
});

test('ZIP に入れたファイルを、そのまま取り出せる', async () => {
  const files = { 'annivell.json': text('{"題名":"架空"}'), 'photos/a.jpg': Uint8Array.from({ length: 1001 }, (_, i) => i), empty: new Uint8Array() };
  const file = reader(await zip(files));
  const entries = await readZip(file);
  assert.deepEqual([...entries.keys()], Object.keys(files));
  for (const [name, data] of Object.entries(files)) assert.deepEqual(await readEntry(file, entries.get(name)!), data);
});

test('途中で切れた ZIP、1バイトでも変わった中身、ZIP でないファイルは受け付けない', async () => {
  const bytes = await zip({ a: text('hello world') });
  await assert.rejects(readZip(reader(bytes.slice(0, -5))));
  await assert.rejects(readZip(reader(bytes.slice(10))));
  await assert.rejects(readZip(reader(text('short'))));
  await assert.rejects(readZip(reader(new Uint8Array())));
  const changed = bytes.slice();
  changed[33]! ^= 1;
  const entries = await readZip(reader(changed));
  await assert.rejects(readEntry(reader(changed), entries.get('a')!));
});

const event: Anniversary = {
  id: '0123456789abcdef0123456789abcdef', title: '架空の記念日', note: 'メモ\n2行目', date: civilDate(2015, 11, 20),
  countStartMode: 'oneBased', units: { years: true, months: false, weeks: true }, notify: false, photo: '1700000000000-abc123.jpg',
  photoFraming: { aspect: 1.5, x: 0.4, y: 0.5, zoom: 2, rotation: -12.5 }, background: 'sky', personId: 'ABC:ABPerson',
  favorite: true, tags: ['家族', '旅行'], ...rulesFrom({ yearly: true, dayInterval: 100, exactDays: [777] }),
};
const backup: Backup = {
  createdAt: new Date('2026-12-31T00:00:00Z'),
  anniversaries: [event, { ...event, id: 'f'.repeat(32), photo: '', photoFraming: null, background: null, personId: '', tags: [] }],
  settings: { ...parseSettings(null), accentColor: 'blue', notifyMinutes: 450 },
  people: { favorite: ['A'], hidden: ['B'], muted: [] },
};

test('バックアップの内容を、同じ形で読み戻せる', () => {
  assert.deepEqual(parseBackup(formatBackup(backup)), backup);
});

test('読めないバックアップは、理由を分けて断る', () => {
  const saved = JSON.parse(formatBackup(backup)) as Record<string, unknown>;
  const problem = (json: string) => {
    try {
      parseBackup(json);
    } catch (error) {
      if (error instanceof BackupError) return error.problem;
      throw error;
    }
    return undefined;
  };
  const changed = (change: object) => problem(JSON.stringify({ ...saved, ...change }));
  const withEvent = (change: object) => changed({ anniversaries: [{ ...event, date: '2015-11-20', ...change }] });
  assert.equal(problem('{"app":"other"}'), 'notBackup');
  assert.equal(problem('{'), 'broken');
  assert.equal(changed({ version: 2 }), 'newer');
  assert.equal(changed({ anniversaries: undefined }), 'broken');
  assert.equal(withEvent({}), undefined);
  for (const broken of [
    { date: '2026-02-30' }, { id: '../x' }, { photo: '../annivell.db' }, { photo: 'small-a.jpg' }, { milestoneRules: [{}] }, { title: 1 },
  ]) assert.equal(withEvent(broken), 'broken', JSON.stringify(broken));
  assert.equal(changed({ anniversaries: [saved['anniversaries'], saved['anniversaries']].flatMap((a) => a as object[]) }), 'broken');
});
