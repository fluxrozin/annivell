// スクリーンショット用の架空のデータ。撮影日から逆算するので、いつ撮っても残り日数や年齢がほぼ同じになる。
//   node demo.ts contacts                    連絡先を JSON で出す（DemoContacts.swift が読む）
//   node demo.ts anniversaries <ids> <db>    記念日を、アプリと同じ保存処理でデータベースに入れる
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

import { createRepository } from '../../src/anniversaries/repository.ts';
import { rulesFrom, type AnniversaryContent } from '../../src/domain/anniversaries/index.ts';
import { addDays, dateInYear, localToday } from '../../src/domain/date/index.ts';

const today = localToday();

/** [姓, 名, 姓のふりがな, 名のふりがな, 誕生日まで, 次に何歳になるか, リスト, 写真] 写真は people/ の模擬写真。ない人も混ぜる。 */
const PEOPLE: readonly (readonly [string, string, string, string, number, number, string, string?])[] = [
  ['佐藤', '花', 'さとう', 'はな', 3, 28, '家族', 'hana'],
  ['田中', '陽太', 'たなか', 'ようた', 0, 31, '友人', 'yota'],
  ['鈴木', '美咲', 'すずき', 'みさき', 12, 34, '友人', 'misaki'],
  ['高橋', '健一', 'たかはし', 'けんいち', 21, 60, '家族', 'kenichi'],
  ['伊藤', 'さくら', 'いとう', 'さくら', 38, 7, '家族', 'sakura'],
  ['渡辺', '大輔', 'わたなべ', 'だいすけ', 52, 45, '仕事'],
  ['山本', '結衣', 'やまもと', 'ゆい', 67, 26, '友人'],
  ['中村', '蓮', 'なかむら', 'れん', 90, 19, '友人'],
  ['小林', '和子', 'こばやし', 'かずこ', 121, 77, '家族'],
  ['加藤', '直樹', 'かとう', 'なおき', 158, 52, '仕事'],
];

const contacts = PEOPLE.map(([familyName, givenName, phoneticFamilyName, phoneticGivenName, daysUntil, turning, list, photo], i) => {
  const next = addDays(today, daysUntil);
  const birth = dateInYear(next.year - turning, next.month, next.day, 'feb28');
  // 0000 で始まる番号は使われていない。example.com は見本用のドメイン
  return { familyName, givenName, phoneticFamilyName, phoneticGivenName, ...birth, list, photo, phone: `090-0000-00${10 + i}`, email: `demo${i + 1}@example.com` };
});

type Demo = Pick<AnniversaryContent, 'title' | 'background' | 'tags'> & Partial<AnniversaryContent> & { daysAgo: number; person?: string };

/** photo は photos/ の模擬写真とイラスト。写真のない記念日も混ぜる。 */
const ANNIVERSARIES: readonly Demo[] = [
  { title: '出会った日', daysAgo: 1234, background: 'sky', photo: 'sunset.jpg', photoFraming: { aspect: 852 / 1846, x: 0.5, y: 0.63, zoom: 1, rotation: 0 }, tags: ['家族'], person: '佐藤 花', favorite: true },
  { title: '結婚した日', daysAgo: 800, background: 'coral', tags: ['家族'], person: '佐藤 花', units: { years: true, months: true, weeks: false } },
  { title: '猫を迎えた日', daysAgo: 462, background: 'mint', photo: 'cat.jpg', tags: ['家族'] },
  { title: '今の会社に入った日', daysAgo: 2010, background: 'periwinkle', tags: ['仕事'], units: { years: true, months: false, weeks: false } },
  { title: 'ランニングを始めた日', daysAgo: 95, background: 'lime', tags: ['趣味'] },
  { title: '北海道旅行', daysAgo: -24, background: 'aqua', photo: 'lavender.jpg', tags: ['旅行'] },
  { title: 'ピアノの発表会', daysAgo: -45, background: 'lilac', tags: ['趣味'] },
];

function addAnniversaries(idsPath: string, dbPath: string): void {
  const ids = JSON.parse(readFileSync(idsPath, 'utf8')) as Record<string, string>;
  const raw = new DatabaseSync(dbPath);
  const repository = createRepository({
    exec: (sql) => raw.exec(sql),
    run: (sql, params) => void raw.prepare(sql).run(...params),
    all: (sql) => raw.prepare(sql).all(),
  });
  for (const { daysAgo, person, ...content } of ANNIVERSARIES) {
    const personId = person === undefined ? undefined : ids[person];
    if (person !== undefined && personId === undefined) throw new Error(`連絡先がありません: ${person}`);
    repository.save({
      note: '', units: { years: false, months: false, weeks: false }, notify: false, photo: '', photoFraming: null, favorite: false,
      date: addDays(today, -daysAgo), countStartMode: 'zeroBased',
      endDate: null, countLabel: '', memorial: false, personIds: personId === undefined ? [] : [personId],
      ...rulesFrom(daysAgo > 0 ? { yearly: true, dayInterval: 100, exactDays: [] } : { yearly: false, dayInterval: undefined, exactDays: [] }),
      ...content,
    });
  }
  const { events, unreadable } = repository.load();
  if (events.length !== ANNIVERSARIES.length || unreadable.length > 0) throw new Error('記念日を読み戻せません');
  raw.close();
}

const [command, ...args] = process.argv.slice(2);
if (command === 'contacts') console.log(JSON.stringify(contacts));
else if (command === 'anniversaries' && args[0] && args[1]) addAnniversaries(args[0], args[1]);
else throw new Error('使い方: node demo.ts contacts | anniversaries <ids> <db>');
